import { useEffect, useRef } from 'react'
import type { SexFilter } from '../lib/filters'
import type { Zoom } from '../lib/crowdScale'

/**
 * One figure of the crowd, opened up: every person inside it as a dot, with the matches lit.
 *
 * This is the half of the zoom that carries the answer. The crowd beside it says how big the
 * pool is and marks one figure; this says what is inside that one figure, at one dot per
 * person. The pair is honest because the caption's claim is literally the condition for
 * showing it: all the matches fit inside a single mark, so drawing them all in here overstates
 * nothing. See src/lib/crowdScale.ts for why the previous approach did.
 *
 * WHY CANVAS. A unit is usually 10,000 people, so this is 10,000 marks. The map view was
 * 5,500 SVG circles with a CSS transition on each and it dropped the page to 26 frames in
 * 1.8s; nearly twice as many nodes would be worse. One canvas draws the lot in a few fills.
 */

/** Dots per row. The grid is square-ish, and a row is filled before the next is started. */
function columnsFor(dots: number): number {
  return Math.ceil(Math.sqrt(dots))
}

const POOL_ALPHA = 0.3
const DOT_RADIUS = 0.3
const LIT_RADIUS = 0.46
const FADE_MS = 520
const STAGGER_MS = 340
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3)

/** Which dots light, scattered rather than filled in from a corner, and stable per render. */
function litSet(dots: number, lit: number): Set<number> {
  const order = Array.from({ length: dots }, (_, i) => i)
  let state = 7717
  for (let i = dots - 1; i > 0; i--) {
    state = (state * 1664525 + 1013904223) >>> 0
    const j = Math.floor((state / 4294967296) * (i + 1))
    ;[order[i], order[j]] = [order[j], order[i]]
  }
  return new Set(order.slice(0, lit))
}

/**
 * A stable rank per dot, on its own seed, so "is this one a brother" is independent of where
 * the dot sits and of which dots light. Taking it from the index would band the glass into
 * stripes of one sex.
 */
function sexRanks(dots: number): Float32Array {
  const ranks = new Float32Array(dots)
  let state = 20260214
  for (let i = 0; i < dots; i++) {
    state = (state * 1664525 + 1013904223) >>> 0
    ranks[i] = state / 4294967296
  }
  return ranks
}

interface Props {
  zoom: Zoom
  sex: SexFilter
  maleShare: number
}

export function ZoomGlass({ zoom, sex, maleShare }: Props) {
  const { dots, lit } = zoom
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const frame = useRef(0)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const context = canvas.getContext('2d')
    if (!context) return

    const columns = columnsFor(dots)
    const rows = Math.ceil(dots / columns)
    const on = litSet(dots, lit)
    const ranks = sexRanks(dots)
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    let cell = 1
    let ratio = 1
    const resize = () => {
      ratio = window.devicePixelRatio || 1
      const width = canvas.clientWidth
      if (width === 0) return false
      canvas.width = Math.round(width * ratio)
      canvas.height = Math.round(((width * rows) / columns) * ratio)
      cell = canvas.width / columns
      return true
    }

    const draw = (progress: number) => {
      context.clearRect(0, 0, canvas.width, canvas.height)
      const styles = getComputedStyle(canvas)
      const colour = (name: string, fallback: string) =>
        styles.getPropertyValue(name).trim() || fallback

      // Everyone inside this one mark, first, as the ground the matches sit on.
      const pool = new Path2D()
      const male = new Path2D()
      const female = new Path2D()
      for (let i = 0; i < dots; i++) {
        const x = (i % columns) * cell + cell / 2
        const y = Math.floor(i / columns) * cell + cell / 2
        if (!on.has(i)) {
          pool.moveTo(x + DOT_RADIUS * cell, y)
          pool.arc(x, y, DOT_RADIUS * cell, 0, Math.PI * 2)
          continue
        }
        // Lit dots grow in rather than appearing, staggered by position so the matches
        // scatter across the glass instead of arriving all at once.
        const delay = ((i % 97) / 97) * STAGGER_MS
        const t = reduced ? 1 : Math.min(1, Math.max(0, (progress - delay) / FADE_MS))
        if (t <= 0) continue
        const radius = LIT_RADIUS * cell * easeOut(t)
        // The count already has the sex filter in it, so a search for brothers lights only
        // brothers; with "Anyone" the glass carries the pool's own mix.
        const isMale = sex === 'any' ? ranks[i] < maleShare : sex === 'male'
        const path = isMale ? male : female
        path.moveTo(x + radius, y)
        path.arc(x, y, radius, 0, Math.PI * 2)
      }

      context.globalAlpha = POOL_ALPHA
      context.fillStyle = colour('--zoom-pool', '#3b475c')
      context.fill(pool)
      context.globalAlpha = 1
      context.fillStyle = colour('--brother', '#7cc6a9')
      context.fill(male)
      context.fillStyle = colour('--sister', '#e5a3c0')
      context.fill(female)
    }

    // The panel opens from zero width, so at mount there is nothing to measure yet. Bailing
    // out here is what left the glass blank: it returned before installing the observer, so
    // the one notification that would have said "you have a width now" never arrived.
    const start = performance.now()
    const step = (now: number) => {
      const progress = now - start
      if (resize()) draw(progress)
      if (progress < FADE_MS + STAGGER_MS) frame.current = requestAnimationFrame(step)
    }
    frame.current = requestAnimationFrame(step)

    const observer = new ResizeObserver(() => {
      if (resize()) draw(performance.now() - start)
    })
    observer.observe(canvas)
    return () => {
      cancelAnimationFrame(frame.current)
      observer.disconnect()
    }
  }, [dots, lit, sex, maleShare])

  return (
    <canvas
      ref={canvasRef}
      className="zoom-glass"
      role="img"
      aria-label={`One of those figures opened up: ${dots.toLocaleString('en-US')} people, one dot each, with ${lit.toLocaleString('en-US')} lit for everyone who matches`}
    />
  )
}
