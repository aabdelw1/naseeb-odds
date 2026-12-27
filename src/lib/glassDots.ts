/**
 * Which dots of the opened-up figure light, and how big they are drawn, for the glass
 * (src/components/ZoomGlass.tsx). The map and the share card take their mix of brothers and
 * sisters from here too.
 */

export const POOL_ALPHA = 0.3
/** Radii as a share of a grid cell. */
export const DOT_RADIUS = 0.3
export const LIT_RADIUS = 0.46

/**
 * Each dot's place in the queue to be lit, scattered rather than filled in from a corner.
 *
 * A rank rather than a set of lit indices, because the rank is what makes a change legible:
 * it does not depend on how many are lit, so the dots that stay lit through a change are
 * exactly the ones whose rank is below both counts, and they can be left untouched.
 */
export function litRanks(dots: number): Int32Array {
  const order = Array.from({ length: dots }, (_, i) => i)
  let state = 7717
  for (let i = dots - 1; i > 0; i--) {
    state = (state * 1664525 + 1013904223) >>> 0
    const j = Math.floor((state / 4294967296) * (i + 1))
    ;[order[i], order[j]] = [order[j], order[i]]
  }
  const ranks = new Int32Array(dots)
  for (let place = 0; place < dots; place++) ranks[order[place]] = place
  return ranks
}

/**
 * A stable rank per dot, on its own seed, so "is this one a brother" is independent of where
 * the dot sits and of which dots light. Taking it from the index would band the glass into
 * stripes of one sex, and the map into regions of one.
 */
export function sexRanks(dots: number): Float32Array {
  const ranks = new Float32Array(dots)
  let state = 20260214
  for (let i = 0; i < dots; i++) {
    state = (state * 1664525 + 1013904223) >>> 0
    ranks[i] = state / 4294967296
  }
  return ranks
}
