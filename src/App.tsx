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
import { agedLabel, agedShort, formatCount, formatOneIn } from './lib/format'
import { logSearch, SEARCH_SETTLE_MS } from './lib/searchLogClient'
import { searchUrl, URL_UPDATE_DELAY_MS, writeSearchUrl } from './lib/urlSync'
import { changedSettings, fromSearchParams, toSearchParams, type SearchState } from './lib/urlState'
import { useIsVisible } from './lib/useIsVisible'
import { useScaleShift } from './lib/useScaleShift'
import { useTweenedNumber } from './lib/useTweenedNumber'

/** What to call the people a search is drawn from. `short` is for the phone count bar. */
// ~70KB of generated geography. Nobody pays for it until they press Map.
const MapView = lazy(() => import('./components/MapView').then((m) => ({ default: m.MapView })))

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
  const layout = useMemo(() => layoutCrowd(count, total), [count, total])
  const mapLayout = useMemo(() => layoutMap(count, total), [count, total])
  // The crowd's mix of brothers and sisters is the model's, not a guess, so the field reads
  // true before any filter is touched.
  const maleShare = useMemo(() => {
    const men = countMatching({ ...DEFAULT_FILTERS, region: filters.region, sex: 'male' }, estimate)
    return total === 0 ? 0.5 : men / total
  }, [filters.region, estimate, total])
  // Which picture of the result is showing. The circle answers "how many"; the map answers
  // "where", which is the question people ask next and could not ask before.
  const [view, setView] = useState<ViewMode>('people')
  // The dot cloud is the whole country, so a Bay Area search has nowhere honest to put itself:
  // it would scatter nine counties' worth of people from Seattle to Miami. That option is
  // hidden today (SHOW_REGION_FILTER in FilterPanel), and this keeps the map right if it
  // comes back rather than leaving a trap for whoever flips it.
  const showMap = !bayArea
  const activeView: ViewMode = showMap ? view : 'people'
  const activeScale = activeView === 'people' ? layout : mapLayout
  const mark = activeView === 'people' ? 'figure' : 'dot'
  // Announced rather than left to be noticed: see src/lib/useScaleShift.ts.
  const scaleShift = useScaleShift(activeScale.unit, activeView)
  const tweenedCount = useTweenedNumber(count)
  const displayedCount = formatCount(Math.round(tweenedCount))
  const countRef = useRef<HTMLDivElement>(null)
  const countVisible = useIsVisible(countRef)
  const activeFilters = Object.values(countActive(filters)).reduce((sum, active) => sum + active, 0)

  // Two lines, not three: one naming the people the search is drawn from, one saying how rare
  // it is among them. The age range belongs in the first, so the second never has to repeat it.
  //
  // A share of every Muslim man alive says little when the search is for men 25 to 35, because
  // most of that denominator was never in the running. The pool is therefore the same sex and
  // the same age range — "one in how many of the people I'd actually meet". Children come out of
  // it whenever they are out of the count, or the rate would be measured against people who
  // could not have matched.
  const group = GROUP[filters.sex]
  const peerFrom = impliesAdults(filters) ? Math.max(filters.ageMin, ADULT_AGE) : filters.ageMin
  const aged = agedLabel(peerFrom, filters.ageMax, AGE_MIN, AGE_MAX)
  const peers = useMemo(
    () =>
      countMatching(
        { ...DEFAULT_FILTERS, region: filters.region, sex: filters.sex, ageMin: peerFrom, ageMax: filters.ageMax },
        estimate,
      ),
    [filters.region, filters.sex, peerFrom, filters.ageMax, estimate],
  )
  // "1 in 1" is no insight, and an empty search has no rate at all.
  const showRate = count > 0 && peers > 0 && peers / count >= 1.5
  // Count the rate up and down the way the headline number does. A rate is a ratio, so it is
  // tweened through its logarithm: every frame multiplies by the same factor instead of adding
  // the same amount. Counting 1 in 230,000 down to 1 in 37 the straight way would spend almost
  // the whole animation in the thousands and then drop the last three digits in one frame.
  const rate = Math.exp(useTweenedNumber(Math.log(showRate ? peers / count : 1)))
  const oneIn = showRate ? formatOneIn(1 / rate) : null
  // The pool counts up and down like the headline number. It is a count of people rather
  // than a ratio, so it is tweened straight instead of through a logarithm.
  const displayedPeers = formatCount(Math.round(useTweenedNumber(peers)))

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
          {/* Naming the pool is what gives the headline its weight: 276 means nothing until you
              know it was drawn from 353,807 people. The "of" only appears alongside a rate, since
              without one there is no ratio for the pool to be the denominator of. */}
          <div className="count-caption">
            {oneIn && <>of {displayedPeers} </>}
            {group.full} in {place}
            {aged}
          </div>
          {/* Reads on from the line above: "of 353,807 Muslim men in the US, aged 24-31 — 1 in
              1,300 match the rest of your search." */}
          {oneIn && (
            <div className="count-rate">
              {oneIn} match <span>the rest of your search</span>
            </div>
          )}
          </div>
          {showMap && <ViewSwitch value={view} onChange={setView} />}
        </div>

        {count === 0 ? (
          <p className="empty">Nobody left. Maybe lower those standards a little 😅</p>
        ) : activeView === 'people' ? (
          <Crowd layout={layout} sex={filters.sex} maleShare={maleShare} />
        ) : (
          <Suspense fallback={<div className="map-loading" />}>
            <MapView layout={mapLayout} />
          </Suspense>
        )}

        {/* Under the picture, where someone looks once they have seen it rather than before.
            The key only names what is actually on screen: there are no sisters to explain in a
            search for brothers. */}
        {count > 0 && (
          <div className="legend">
            <span
              className={`legend-item legend-unit${scaleShift ? ' legend-unit--changed' : ''}`}
              aria-live="polite"
            >
              {/* Coloured for who is being counted, so the unit marker is not green while every
                  lit figure in the crowd is pink. */}
              {activeView === 'people' ? (
                <PersonIcon className={`legend-icon${filters.sex === 'female' ? ' legend-icon--sister' : ''}`} />
              ) : (
                <span className="legend-dot" />
              )}
              = {formatCount(activeScale.unit)} {activeScale.unit === 1 ? 'person' : 'people'}
            </span>
            {/* Only while it is news. The crowd just got fuller off the back of a narrower
                search, and this is the sentence that stops that reading as good news. */}
            {scaleShift && (
              <span className="legend-shift">
                {scaleShift === 'in' ? (
                  <>Zoomed in &middot; more {mark}s, not more people</>
                ) : (
                  <>Zoomed out &middot; fewer {mark}s, not fewer people</>
                )}
              </span>
            )}
            {activeView === 'people' && filters.sex !== 'female' && (
              <span className="legend-item">
                <span className="legend-dot legend-dot--brother" />
                Brothers
              </span>
            )}
            {activeView === 'people' && filters.sex !== 'male' && (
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
              <span className="legend-item">Placed by the 2020 US Religion Census</span>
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
        <span aria-hidden="true">
          {oneIn ? `${oneIn} ${group.short}${agedShort(peerFrom, filters.ageMax, AGE_MIN, AGE_MAX)}` : `${group.full} in ${place}`}
        </span>
        <ShareButton text={shareText} placement="count bar" />
      </div>
    </div>
  )
}
