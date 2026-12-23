import { useEffect, useMemo, useRef } from 'react'
import { DOTS, MAP_HEIGHT, MAP_WIDTH, STATE_PATHS } from '../data/usMap'
import type { MapScale } from '../lib/mapLayout'
import { MapDust } from './MapDust'

/**
 * The same result as the people circle, put where the people actually are.
 *
 * DOTS is a fixed cloud laid out from the 2020 US Religion Census, state by state and pulled
 * towards each state's metro areas, then shuffled (see scripts/build-map.mjs). Shuffling is
 * what makes a slice of it honest: lighting the first N dots is an unbiased sample of the
 * whole country, so 44 people scatter the way 44 people would and 4.5M fill it in.
 *
 * Nothing here reshapes with the search. Filtering to Arab or to $250k thins every city by the
 * same proportion, because the model behind this site has no geography in it beyond a US / Bay
 * Area switch. Making Dearborn light up for Arab and Minneapolis for Somali would mean
 * ethnicity-by-metro numbers that are mostly not published, which would be inventing the most
 * eye-catching part of the picture. The caption says so rather than letting the map imply it.
 *
 * WHY CANVAS, not SVG. This was once 5,500 <circle> elements with a CSS transition on each, and it
 * was measurably awful: changing a filter dropped the page to 26 frames in 1.8s with stalls of
 * 375ms, against a steady 8.3ms per frame in the people view. Animating a class change across
 * thousands of SVG nodes means style recalculation and paint on all of them at once; taking
 * the transition off made it smooth again, which was the proof. Canvas draws the same picture
 * in one element, and the fade below is hand-rolled so it can still be staggered.
 */

/**
 * Dot radii in viewBox units, and a floor in CSS pixels so they survive a phone. The floor is
 * in CSS pixels, not device pixels: expressing it in the backing store's own pixels just halves
 * it again on any retina screen.
 */
const RADIUS = 1.1
const MIN_RADIUS_CSS_PX = 0.6
/**
 * Dots are drawn slightly larger when there are few of them.
 * Thousands of dots have to be fine or the cities clot into blobs, but a narrow search is three
 * dots on an empty country, and at that size they would read as a rendering fault rather than
 * as the answer. Between the two counts the size slides, so no filter makes it jump.
 */
const LIT_SCALE_MANY = 1
const LIT_SCALE_FEW = 2
const FEW_DOTS = 50
const MANY_DOTS = 12500

function litScaleFor(lit: number): number {
  const t = Math.log(Math.max(lit, 1) / FEW_DOTS) / Math.log(MANY_DOTS / FEW_DOTS)
  return LIT_SCALE_FEW + (LIT_SCALE_MANY - LIT_SCALE_FEW) * Math.min(1, Math.max(0, t))
}

const DOT_ALPHA = 0.9
const FADE_MS = 420
/** Dots are shuffled, so spreading the start times by index scatters the fade. */
const STAGGER_MS = 260
const STAGGER_GROUPS = 90
/** Alphas are rounded into this many buckets so a frame is a handful of fills, not 25,000. */
const BUCKETS = 16

/**
 * Brothers and sisters are painted in alternating layers. One colour after the other buried
 * whichever went first wherever dots overlap, so an evenly mixed New York came out all sisters.
 */
const LAYERS = 8

const easeOut = (t: number) => 1 - Math.pow(1 - t, 3)

/**
 * A stable pseudo-random rank per dot, so "is this one a brother" is decided once and never
 * moves. DOTS is already shuffled geographically and this is independent of that order, which
 * is what keeps the sexes scattered through the country rather than banded by region.
 */
function sexRanks(count: number): Float32Array {
  const ranks = new Float32Array(count)
  let state = 20260214
  for (let i = 0; i < count; i++) {
    state = (state * 1664525 + 1013904223) >>> 0
    ranks[i] = state / 4294967296
  }
  return ranks
}

interface Props {
  layout: MapScale
  /** Share of the pool that is men, so the map's mix is the real one. */
  maleShare: number
  /** More of the same shuffled cloud, for screens with room for it. */
  extraDots?: [number, number][]
}

export function MapView({ layout, maleShare, extraDots }: Props) {
  // The matches alone, with no pool behind them; see src/lib/mapLayout.ts.
  const dots = useMemo(() => (extraDots ? [...DOTS, ...extraDots] : DOTS), [extraDots])
  const sexRank = useMemo(() => sexRanks(dots.length), [dots])
  const lit = Math.min(layout.lit, dots.length)
  const unit = layout.unit
  const canvasRef = useRef<HTMLCanvasElement>(null)
  /** Current opacity of every dot, carried across renders so a fade can be interrupted. */
  const alphas = useRef<Float32Array>()
  /** Current size of a lit dot, carried and eased the same way. */
  const litScale = useRef(litScaleFor(lit))
  const frame = useRef(0)

  const outlines = useMemo(() => STATE_PATHS.map(([, d]) => new Path2D(d)), [])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const context = canvas.getContext('2d')
    if (!context) return
    if (!alphas.current) alphas.current = new Float32Array(dots.length)
    const current = alphas.current
    const from = Float32Array.from(current)
    const fromScale = litScale.current
    const toScale = litScaleFor(lit)
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    let scale = 1
    let ratio = 1
    const resize = () => {
      ratio = window.devicePixelRatio || 1
      const width = canvas.clientWidth
      if (width === 0) return false
      const height = (width * MAP_HEIGHT) / MAP_WIDTH
      canvas.width = Math.round(width * ratio)
      canvas.height = Math.round(height * ratio)
      scale = (width * ratio) / MAP_WIDTH
      return true
    }

    const draw = () => {
      const width = canvas.width
      const height = canvas.height
      context.clearRect(0, 0, width, height)

      // The country is a backdrop, not the subject: at full population the dots themselves
      // draw the United States, and borders any heavier start competing with them.
      context.save()
      context.scale(scale, scale)
      context.lineWidth = Math.max(0.7, 0.9 / scale)
      context.strokeStyle = 'rgba(255, 255, 255, 0.09)'
      context.fillStyle = 'rgba(255, 255, 255, 0.022)'
      for (const path of outlines) {
        context.fill(path)
        context.stroke(path)
      }
      context.restore()

      // One fill per alpha bucket rather than one per dot, which is what keeps a frame cheap
      // no matter how many dots are mid-fade.
      const base = Math.max(MIN_RADIUS_CSS_PX * ratio, RADIUS * scale)
      const buckets = () => Array.from({ length: BUCKETS }, () => new Path2D())
      const male: Path2D[][] = []
      const female: Path2D[][] = []
      for (let l = 0; l < LAYERS; l++) {
        male.push(buckets())
        female.push(buckets())
      }
      let anyVisible = false
      for (let i = 0; i < dots.length; i++) {
        const alpha = current[i]
        if (alpha <= 0.02) continue
        anyVisible = true
        const bucket = Math.min(BUCKETS - 1, Math.floor(alpha * BUCKETS))
        const [x, y] = dots[i]
        const path = (sexRank[i] < maleShare ? male : female)[i % LAYERS][bucket]
        // Grows with the dot's own brightness, so it swells as it lights and shrinks as it
        // fades rather than popping between two sizes mid-transition.
        const radius = base * (1 + (litScale.current - 1) * alpha)
        path.moveTo(x * scale + radius, y * scale)
        path.arc(x * scale, y * scale, radius, 0, Math.PI * 2)
      }
      if (anyVisible) {
        const styles = getComputedStyle(canvas)
        const colour = (name: string, fallback: string) =>
          styles.getPropertyValue(name).trim() || fallback
        const sets: [Path2D[], string][] = []
        const brother = colour('--brother', '#7cc6a9')
        const sister = colour('--sister', '#e5a3c0')
        for (let l = 0; l < LAYERS; l++) sets.push([male[l], brother], [female[l], sister])
        for (const [paths, fill] of sets) {
          context.fillStyle = fill
          for (let b = 0; b < BUCKETS; b++) {
            context.globalAlpha = ((b + 0.5) / BUCKETS) * DOT_ALPHA
            context.fill(paths[b])
          }
        }
        context.globalAlpha = 1
      }
    }

    if (!resize()) return

    const start = performance.now()
    const step = (now: number) => {
      const elapsed = now - start
      const grown = reduced ? 1 : Math.min(1, Math.max(0, elapsed / FADE_MS))
      litScale.current = fromScale + (toScale - fromScale) * easeOut(grown)
      let moving = grown < 1 && fromScale !== toScale
      for (let i = 0; i < dots.length; i++) {
        const target = i < lit ? 1 : 0
        // Already there, so not a reason to keep redrawing: above the maximum nothing moves.
        if (reduced || from[i] === target) {
          current[i] = target
          continue
        }
        const delay = ((i % STAGGER_GROUPS) / STAGGER_GROUPS) * STAGGER_MS
        const t = Math.min(1, Math.max(0, (elapsed - delay) / FADE_MS))
        current[i] = from[i] + (target - from[i]) * easeOut(t)
        if (t < 1) moving = true
      }
      draw()
      if (moving) frame.current = requestAnimationFrame(step)
    }
    frame.current = requestAnimationFrame(step)

    const observer = new ResizeObserver(() => {
      if (resize()) draw()
    })
    observer.observe(canvas)

    return () => {
      cancelAnimationFrame(frame.current)
      observer.disconnect()
    }
  }, [lit, maleShare, outlines, dots, sexRank])

  return (
    <div className="us-map-stack">
      <MapDust dots={dots} outlines={outlines} amount={layout.dust} maleShare={maleShare} phone={!extraDots} />
      <canvas
        ref={canvasRef}
        className="us-map"
        role="img"
        aria-label={`Map of the United States: ${lit} dots for the people who match, each ${unit === 1 ? '1 person' : `about ${unit} people`}`}
      />
    </div>
  )
}
