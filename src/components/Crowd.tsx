import { useMemo } from 'react'
import type { SexFilter } from '../lib/filters'
import { scaleFor, type Scale } from '../lib/crowdScale'

/**
 * The pool as a crowd, with the people who match lit up.
 *
 * This replaced a disc that drew only the matching people and shrank as they thinned. The disc
 * could not show rarity: 276 people and 276,000 people both filled it, and only the legend
 * underneath said which you were looking at. Here the field is the whole pool at a fixed
 * figures-per-person, so a narrow search is a handful of lit figures in a crowd of hundreds and
 * you can see the answer before you read it. See src/lib/crowdScale.ts for the scale itself.
 *
 * The field is a superellipse rather than a disc or a rectangle: spots are generated on a
 * hex-offset grid and sorted by how far they sit from the middle, so taking the first N always
 * gives a filled, soft-cornered block whatever N is. Rows are offset by half a column, which is
 * what stops it reading as a spreadsheet.
 */

const COLUMNS = 17
const ROWS = 11
const COLUMN_GAP = 27
const ROW_GAP = 25
/** Half-axes of the superellipse the field fills out to, and how square its corners are. */
const WIDTH_AXIS = 430
const HEIGHT_AXIS = 280
const CORNER = 2.6
const FIGURE_SIZE = 19
/** Comfortably past the 550 the generous estimate asks for, inside the 805 spots that exist. */
export const MAX_FIGURES = 760

/** Every spot on the grid, nearest the middle first. */
const SPOTS: [number, number][] = (() => {
  const spots: [number, number, number][] = []
  for (let row = -ROWS; row <= ROWS; row++) {
    for (let column = -COLUMNS; column <= COLUMNS; column++) {
      const x = (column + (row % 2 ? 0.5 : 0)) * COLUMN_GAP
      const y = row * ROW_GAP
      const distance = Math.abs(x / WIDTH_AXIS) ** CORNER + Math.abs(y / HEIGHT_AXIS) ** CORNER
      spots.push([x, y, distance])
    }
  }
  return spots.sort((a, b) => a[2] - b[2]).map(([x, y]) => [x, y] as [number, number])
})()

/** Seeded, so the crowd is the same crowd on every render and every visit. */
function shuffled(length: number, seed: number): number[] {
  const order = Array.from({ length }, (_, i) => i)
  let state = seed
  const next = () => {
    state = (state * 1664525 + 1013904223) >>> 0
    return state / 4294967296
  }
  for (let i = length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1))
    ;[order[i], order[j]] = [order[j], order[i]]
  }
  return order
}

export function layoutCrowd(count: number, population: number): Scale {
  return scaleFor(count, population, MAX_FIGURES)
}

export function PersonIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="-0.5 -0.5 1 1" className={className} aria-hidden="true">
      <use href="#person" x={-0.5} y={-0.5} width={1} height={1} />
    </svg>
  )
}

/** Shared symbol; render once near the root so every <use href="#person"> resolves. */
export function PersonSymbol() {
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
      <symbol id="person" viewBox="-0.5 -0.5 1 1">
        <circle cx="0" cy="-0.24" r="0.17" fill="currentColor" />
        <path d="M-0.33 0.47 C-0.33 0.08 -0.2 -0.01 0 -0.01 C0.2 -0.01 0.33 0.08 0.33 0.47 Z" fill="currentColor" />
      </symbol>
    </svg>
  )
}

interface Props {
  layout: Scale
  sex: SexFilter
  /** Share of the pool that is men, so the crowd's mix is the real one. */
  maleShare: number
  /**
   * Calls out the single figure being opened up beside it. SPOTS is sorted outwards from the
   * middle, so index 0 is dead centre: the beam to the glass can then be drawn from half way
   * down the panel without measuring anything.
   */
  marked?: boolean
}

export function Crowd({ layout, sex, maleShare, marked = false }: Props) {
  const { total, lit, unit } = layout

  const figures = useMemo(() => {
    // Two independent shuffles. One decides who is a man, so the sexes are mixed through the
    // field instead of banded. The other decides who lights up, so a narrow search scatters
    // across the crowd rather than filling in from the middle, which would read as a rank.
    const sexOrder = shuffled(total, 20260214)
    const lightOrder = shuffled(total, 99173)
    const men = new Set(sexOrder.slice(0, Math.round(total * maleShare)))

    const state: ('dim' | 'male' | 'female')[] = new Array(total).fill('dim')
    let left = lit
    for (const index of lightOrder) {
      if (left === 0) break
      const male = men.has(index)
      // The count already has the sex filter in it, so only figures of that sex may light;
      // otherwise a search for brothers would light sisters to make up the number.
      if (sex !== 'any' && (sex === 'male') !== male) continue
      state[index] = male ? 'male' : 'female'
      left--
    }
    return state
  }, [total, lit, sex, maleShare])

  // Fitted to the spots actually in use, so the crowd fills its box at every estimate rather
  // than sitting small inside a frame sized for the largest one.
  const used = SPOTS.slice(0, total)
  const pad = FIGURE_SIZE * 0.75
  const xs = used.map(([x]) => x)
  const ys = used.map(([, y]) => y)
  const minX = Math.min(...xs) - pad
  const minY = Math.min(...ys) - pad
  const width = Math.max(...xs) + pad - minX
  const height = Math.max(...ys) + pad - minY

  return (
    <svg
      viewBox={`${minX} ${minY} ${width} ${height}`}
      className={lit > 0 && lit / total < 0.04 ? 'crowd crowd--sparse' : 'crowd'}
      role="img"
      aria-label={`A crowd of ${total} figures, each ${unit} people, with ${lit} lit for the people who match`}
    >
      {used.map(([x, y], index) => {
        const who = figures[index]
        const className =
          marked && index === 0
            ? 'person person--marked'
            : who === 'dim'
              ? 'person'
              : `person person--${who} is-on`
        return (
          <use
            key={index}
            href="#person"
            x={-0.5}
            y={-0.5}
            width={1}
            height={1}
            className={className}
            style={{ transform: `translate(${x}px, ${y}px) scale(${FIGURE_SIZE})` }}
          />
        )
      })}
    </svg>
  )
}
