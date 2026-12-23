import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { DEBUG_ENABLED, DebugButton } from './components/DebugButton'
import { EstimateSwitch } from './components/EstimateSwitch'
import { FilterPanel } from './components/FilterPanel'
import { ViewSwitch, type ViewMode } from './components/ViewSwitch'
import { layoutMap } from './lib/mapLayout'
import { Crowd, layoutCrowd, PersonIcon, PersonSymbol } from './components/Crowd'
import { SearcherPrompt, useSearcher } from './components/SearcherPrompt'
import { ShareButton } from './components/ShareButton'
import type { EstimateLevel } from './data/estimates'
import { ABOUT_HASH } from './lib/aboutPage'
import { resultBucket, track, trackSettled } from './lib/analytics'
import {
  countActive,
  countMatching,
  DEFAULT_FILTERS,
  impliesAdults,
  totalPopulation,
  type Filters,
  type SexFilter,
} from './lib/filters'
import { ADULT_AGE, AGE_MAX, AGE_MIN } from './data/population'
import { agedLabel, formatCount } from './lib/format'
import { logSearch, SEARCH_SETTLE_MS } from './lib/searchLogClient'
import { searchUrl, URL_UPDATE_DELAY_MS, writeSearchUrl } from './lib/urlSync'
import { changedSettings, fromSearchParams, toSearchParams, type SearchState } from './lib/urlState'
import { useIsVisible } from './lib/useIsVisible'
import { useScaleShift } from './lib/useScaleShift'
import { isGlassIn, isLit, isMounted, isWide, useZoomPhase } from './lib/zoomPhase'
import { funnelFor } from './lib/funnel'
import { useTweenedNumber } from './lib/useTweenedNumber'

/** What to call the people a search is drawn from. `short` is for the phone count bar. */
// ~80KB of generated geography. The page opens on it, but it stays its own chunk so the count
// and the filters are usable before it arrives.
const MapView = lazy(() => import('./components/MapView').then((m) => ({ default: m.MapView })))
const ZoomGlass = lazy(() => import('./components/ZoomGlass').then((m) => ({ default: m.ZoomGlass })))
const FunnelView = lazy(() => import('./components/FunnelView').then((m) => ({ default: m.FunnelView })))

const GROUP: Record<SexFilter, { full: string; short: string }> = {
  any: { full: 'Muslims', short: 'Muslims' },
  male: { full: 'Muslim men', short: 'men' },
  female: { full: 'Muslim women', short: 'women' },
}


export default function App() {
  // The search lives in the page address, so a shared link reopens the same search.
  const [initial] = useState(() => fromSearchParams(new URLSearchParams(window.location.search)))
  const [filters, setFilters] = useState<Filters>(initial.filters)
  const [estimate, setEstimate] = useState<EstimateLevel>(initial.estimate)
  const bayArea = filters.region === 'bayArea'
  const place = bayArea ? 'the Bay Area' : 'the US'
  const total = totalPopulation(estimate, filters.region)
  // The count animates every frame, so only recount when the inputs change.
  const count = useMemo(() => countMatching(filters, estimate), [filters, estimate])
  /*
   * The crowd the search is drawn from. Picking brothers or sisters chooses WHICH crowd you
   * are looking at rather than dimming half of the one you had, so a search for brothers is a
   * full field of brothers with nothing greyed out, and every other filter dims from there.
   * Greying out the sisters made the sex filter look like a standard that people fail.
   */
  const pool = useMemo(
    () => countMatching({ ...DEFAULT_FILTERS, region: filters.region, sex: filters.sex }, estimate),
    [filters.region, filters.sex, estimate],
  )
  const layout = useMemo(() => layoutCrowd(count, pool), [count, pool])
  const mapLayout = useMemo(() => layoutMap(count, pool), [count, pool])
  // Everyone in the field is the sex being searched for; with "Anyone" it is the model's own
  // mix rather than a guess.
  const maleShare = useMemo(() => {
    if (filters.sex === 'male') return 1
    if (filters.sex === 'female') return 0
    const men = countMatching({ ...DEFAULT_FILTERS, region: filters.region, sex: 'male' }, estimate)
    return pool === 0 ? 0.5 : men / pool
  }, [filters.sex, filters.region, estimate, pool])
  // Which picture of the result is showing. The map answers "where" and is what the page opens
  // on; the crowd answers "how many".
  const [view, setView] = useState<ViewMode>('map')
  // The dot cloud is the whole country, so a Bay Area search has nowhere honest to put itself:
  // it would scatter nine counties' worth of people from Seattle to Miami. That option is
  // hidden today (SHOW_REGION_FILTER in FilterPanel), and this keeps the map right if it
  // comes back rather than leaving a trap for whoever flips it.
  const showMap = !bayArea
  const activeView: ViewMode = showMap ? view : 'people'

  /*
   * The zoom opens and closes in stages rather than all at once; see src/lib/zoomPhase.ts.
   *
   * Because the glass outlives the answer that called for it - it has to be seen leaving - the
   * last zoom is held on to. Without it the panel would still be fading out while drawing
   * nothing, which looks like a bug rather than a goodbye.
   */
  const phase = useZoomPhase(layout.zoom !== null)
  const held = useRef(layout)
  if (layout.zoom !== null) held.current = layout
  const wide = isWide(phase)
  // While the crowd is still aside, it keeps the face it had there: one figure marked and no
  // matches lit, because the matches are in the glass. They come back as it widens.
  const crowdLayout = wide && layout.zoom === null ? held.current : layout
  const glassZoom = layout.zoom ?? held.current.zoom

  // Announced rather than left to be noticed: see src/lib/useScaleShift.ts. The two pictures
  // cut the population differently - the crowd to fit the pool, the map to fill the country -
  // so each states its own unit rather than sharing one.
  const zoomed = activeView === 'people' && wide
  const unitShown =
    activeView === 'people' ? (layout.zoom !== null ? 1 : layout.unit) : mapLayout.unit
  const scaleShift = useScaleShift(unitShown, activeView)
  // Only built when it is being looked at: it is one countMatching per active filter.
  const funnel = useMemo(
    () => (activeView === 'bars' ? funnelFor(filters, estimate) : []),
    [activeView, filters, estimate],
  )
  const tweenedCount = useTweenedNumber(count)
  const displayedCount = formatCount(Math.round(tweenedCount))
  const countRef = useRef<HTMLDivElement>(null)
  const countVisible = useIsVisible(countRef)
  const activeFilters = Object.values(countActive(filters)).reduce((sum, active) => sum + active, 0)

  // One line under the number, naming who was counted. The "1 in N of 222,361" framing that
  // used to sit here is gone: the crowd shows the same thing now, and showing it twice in
  // three stacked lines of arithmetic buried the figure people came for.
  const group = GROUP[filters.sex]
  const peerFrom = impliesAdults(filters) ? Math.max(filters.ageMin, ADULT_AGE) : filters.ageMin
  const aged = agedLabel(peerFrom, filters.ageMax, AGE_MIN, AGE_MAX)

  useEffect(() => {
    const settings = [...toSearchParams(initial).keys()].length
    if (settings > 0) track('shared-link-open', { settings })
  }, [initial])

  // The address carries the search so links are shareable, but it is only rewritten once the
  // search settles. Safari throws after about 100 history writes in 30 seconds, and dragging a
  // slider changes the search on every frame, which used to crash the app mid-drag.
  useEffect(() => {
    const timer = setTimeout(() => {
      // Built at write time, not when the timer was set: the reader may have opened Learn more
      // in between, and that hash has to survive.
      const { pathname, search, hash } = window.location
      writeSearchUrl(searchUrl({ filters, estimate }, pathname, search, hash))
    }, URL_UPDATE_DELAY_MS)
    return () => clearTimeout(timer)
  }, [filters, estimate])

  const previousSearch = useRef<SearchState>(initial)
  useEffect(() => {
    // Anonymous usage stats: which settings people change (sent once a slider settles) and
    // roughly how many people the search leaves.
    const search: SearchState = { filters, estimate }
    const changes = changedSettings(previousSearch.current, search)
    previousSearch.current = search
    if (changes.length === 0) return
    for (const { setting, value } of changes) trackSettled(`setting:${setting}`, 'filter', { setting, value })
    trackSettled('search', 'search', { result: resultBucket(count), filters: activeFilters }, 2000)
  }, [filters, estimate, count, activeFilters])

  // The anonymous search log (worker/). A search counts once it has sat still, and the one the
  // page opened with doesn't count at all: whoever shared the link chose it, not this visitor.
  const { searcher, asking, answer } = useSearcher()
  // Which of the two naseeb pages to offer. The prompt answer is the better signal; with no
  // answer, who someone is searching for usually implies who they are.
  const forBrothers = searcher === 'brother' || (searcher === null && filters.sex === 'female')
  const searcherRef = useRef(searcher)
  useEffect(() => {
    searcherRef.current = searcher
  }, [searcher])
  const initialQuery = useMemo(() => toSearchParams(initial).toString(), [initial])
  useEffect(() => {
    if (toSearchParams({ filters, estimate }).toString() === initialQuery) return
    const timer = setTimeout(() => logSearch(searcherRef.current, estimate, filters, count), SEARCH_SETTLE_MS)
    return () => clearTimeout(timer)
  }, [filters, estimate, count, initialQuery])

  const shareText =
    activeFilters > 0
      ? ` ${formatCount(count)} total for me`
      : `There are about ${formatCount(total)} Muslims in ${place}. How many match your standards?`

  return (
    <div className="app">
      <PersonSymbol />

      {/* Three flex children rather than a nested title block, so a phone can reorder them:
          the name and the share button share the top line and the tagline drops below. */}
      <header className="header">
        <h1>
          Naseeb <span>Odds</span>
        </h1>
        <p>What are the chances of finding your match in the US?</p>
        <ShareButton text={shareText} placement="results" nudgeKey={count} />
      </header>

      <main className="layout">
        <FilterPanel filters={filters} onChange={setFilters}>
          {/* The estimate is not a filter: it is how big the pool is before any filtering, so
              it sits under the filters rather than beside the result it moves. */}
          <EstimateSwitch value={estimate} onChange={setEstimate} bayArea={bayArea} />
        </FilterPanel>

        <section className="results" aria-live="polite">
          <div className="result-head">
          <div className="result-numbers">
          <div className="count" ref={countRef}>
            {displayedCount}
          </div>
          <div className="count-caption">
            {group.full} in {place}
            {aged}
          </div>
          </div>
          {showMap && <ViewSwitch value={view} onChange={setView} />}
        </div>

        {count === 0 ? (
          <p className="empty">Nobody left. Maybe lower those standards a little 😅</p>
        ) : activeView === 'people' ? (
          /*
           * One panel while the crowd can carry the answer; two once the result is smaller
           * than a single figure. The pair is a composition: the pool at pool scale with one
           * figure called out, and that figure opened up at one dot per person. Each panel is
           * true on its own, and the captions say how they fit together.
           */
          <div
            className={`picture${wide ? ' picture--wide' : ''}${
              isGlassIn(phase) ? ' picture--glass-in' : ''
            }`}
          >
            {/*
             * The two pictures share the top row and the captions share the one below, so the
             * crowd and the glass are centred against each other and not against their own
             * text. That alignment is what makes the beam true: the marked figure sits dead
             * centre of the crowd, so the row's middle is the figure the beam comes from.
             * With the captions in the same cell the crowd rode high and the beam pointed at
             * empty space about forty pixels above the figure it was meant to be about.
             */}
            <div className="picture-pool">
              <Crowd
                layout={crowdLayout}
                sex={filters.sex}
                maleShare={maleShare}
                marked={wide}
              />
            </div>
            {isMounted(phase) && glassZoom && (
              <>
                {/* From the middle of the crowd, which is the marked figure, out to the
                    corners of the glass. */}
                <svg className="picture-beam" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                  <path d="M0 50 L100 0" />
                  <path d="M0 50 L100 100" />
                </svg>
                <div className="picture-glass">
                  <Suspense fallback={<div className="zoom-loading" />}>
                    <ZoomGlass
                      zoom={glassZoom}
                      sex={filters.sex}
                      maleShare={maleShare}
                      showLit={isLit(phase)}
                    />
                  </Suspense>
                </div>
              </>
            )}
            {wide && (
              <p className="picture-caption picture-caption--pool">
                All {group.full} in {place}. 1 figure = {formatCount(crowdLayout.unit)} people.
              </p>
            )}
            {isMounted(phase) && glassZoom && (
              <p className="picture-caption picture-caption--glass">
                One of those figures, opened up. 1 dot = 1 person. All{' '}
                {formatCount(glassZoom.lit)} of your matches fit inside it.
              </p>
            )}
          </div>
        ) : activeView === 'bars' ? (
          <Suspense fallback={<div className="funnel-loading" />}>
            <FunnelView steps={funnel} sex={filters.sex} />
          </Suspense>
        ) : (
          <Suspense fallback={<div className="map-loading" />}>
            <MapView layout={mapLayout} maleShare={maleShare} />
          </Suspense>
        )}

        {/* Under the picture, where someone looks once they have seen it rather than before.
            The key only names what is actually on screen: there are no sisters to explain in a
            search for brothers. */}
        {count > 0 && activeView !== 'bars' && (
          <div className="legend">
            {/* The captions under each panel already give both units, so repeating one here
                would be a third, partial statement of the same thing. */}
            {!zoomed && (
            <span
              // Keyed on the token so every change remounts and replays the burst; a class
              // toggled without an intervening render leaves the animation mid-flight.
              key={scaleShift ?? 'steady'}
              className={`legend-item legend-unit${scaleShift ? ' legend-unit--changed' : ''}`}
              aria-live="polite"
            >
              {/* Coloured for who is being counted, so the unit marker is not green while every
                  lit figure in the crowd is pink. */}
              {activeView === 'people' ? (
                <PersonIcon className={`legend-icon${filters.sex === 'female' ? ' legend-icon--sister' : ''}`} />
              ) : (
                <span className={`legend-dot${filters.sex === 'female' ? ' legend-dot--sister' : ' legend-dot--brother'}`} />
              )}
              <span className="legend-unit-text">
                = {formatCount(unitShown)} {unitShown === 1 ? 'person' : 'people'}
              </span>
            </span>
            )}

            {filters.sex !== 'female' && (
              <span className="legend-item">
                <span className="legend-dot legend-dot--brother" />
                Brothers
              </span>
            )}
            {filters.sex !== 'male' && (
              <span className="legend-item">
                <span className="legend-dot legend-dot--sister" />
                Sisters
              </span>
            )}
            {/* Only when there is in fact a crowd behind the answer: with no filters on, every
                figure is lit and a key for the unlit ones explains something not on screen. */}
            {activeView === 'people' ? (
              layout.lit < layout.total && (
                <span className="legend-item">
                  <span className="legend-dot legend-dot--dim" />
                  Outside your filters
                </span>
              )
            ) : (
              <>
                {/* Only when the pool is actually behind them. Most searches are drawn too
                    finely for it to fit, and a key for a crowd that is not on screen explains
                    nothing - worse, it implies a denominator the picture is not claiming. */}
                {mapLayout.poolShown && mapLayout.lit < mapLayout.total && (
                  <span className="legend-item">
                    <span className="legend-dot legend-dot--dim" />
                    Outside your filters
                  </span>
                )}
                <span className="legend-item">Placed by the 2020 US Religion Census</span>
              </>
            )}
          </div>
        )}
        </section>
      </main>

      <footer className="footer">
        <nav className="footer-links">
          {/*
           * The sources, the method and the FAQ. Not a page: it is the #about view of this one,
           * so the address drives it and the browser's back button works. It leads the row
           * because it is the question a first-time reader asks before any of the rest, and it
           * is also how the other pages stay reachable: the panel's "Read more" list in
           * index.html links the brothers' calculator, which this row used to carry itself.
           */}
          <a className="learn-more" href={ABOUT_HASH}>
            What is this?
          </a>
          <a className="learn-more" href={forBrothers ? '/why-am-i-still-single/' : '/why-am-i-not-married/'}>
            {forBrothers ? 'Why am I still single?' : 'Why am I still not married?'}
          </a>
          <a className="learn-more" href="/dua-for-marriage/">
            Duas for marriage
          </a>
        </nav>
        <span>
          Estimates from Pew Research Center, ISPU American Muslim Poll (2025), US Religion Census (2020), BLS and CDC
          NHANES. Just for fun.
        </span>
        {DEBUG_ENABLED && <DebugButton filters={filters} estimate={estimate} />}
      </footer>

      {asking && <SearcherPrompt onAnswer={answer} />}

      {/* On phones the results sit below the filters, so keep the count on screen. */}
      <div className="count-bar" hidden={countVisible}>
        <strong aria-hidden="true">{displayedCount}</strong>
        {/* Kept short: the bubble is one line, and it has to fit on a 320px phone. */}
        {/* Shorter than the line above it: the longest rate ran off a 320px screen with ", aged". */}
        <span aria-hidden="true">{`${group.full} in ${place}`}</span>
        <ShareButton text={shareText} placement="count bar" />
      </div>
    </div>
  )
}
