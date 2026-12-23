import type { SexFilter } from './filters'
import type { Scale } from './crowdScale'

/**
 * Where each figure of the crowd stands and which of them are lit, apart from how they are
 * drawn. The page draws them as SVG and the share card as canvas, and the card has to show the
 * very crowd the person was looking at when they pressed share.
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
export const FIGURE_SIZE = 19

/** Every spot on the grid, nearest the middle first. */
export const SPOTS: [number, number][] = (() => {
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

export type Figure = 'dim' | 'male' | 'female'

/** Who each figure is, in the order of SPOTS: unlit, or lit as a brother or a sister. */
export function crowdFigures(total: number, lit: number, sex: SexFilter, maleShare: number): Figure[] {
  // Two independent shuffles. One decides who is a man, so the sexes are mixed through the
  // field instead of banded. The other decides who lights up, so a narrow search scatters
  // across the crowd rather than filling in from the middle, which would read as a rank.
  const sexOrder = shuffled(total, 20260214)
  const lightOrder = shuffled(total, 99173)
  const men = new Set(sexOrder.slice(0, Math.round(total * maleShare)))

  const state: Figure[] = new Array(total).fill('dim')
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
}

/**
 * The box around the spots actually in use, so the crowd fills its frame at every estimate
 * rather than sitting small inside one sized for the largest.
 */
export function crowdBox(total: number): { minX: number; minY: number; width: number; height: number } {
  const used = SPOTS.slice(0, total)
  const pad = FIGURE_SIZE * 0.75
  const xs = used.map(([x]) => x)
  const ys = used.map(([, y]) => y)
  const minX = Math.min(...xs) - pad
  const minY = Math.min(...ys) - pad
  return { minX, minY, width: Math.max(...xs) + pad - minX, height: Math.max(...ys) + pad - minY }
}

/** So few lit that the eye needs a glow to find them. */
export function isSparse({ lit, total }: Scale): boolean {
  return lit > 0 && lit / total < 0.04
}
