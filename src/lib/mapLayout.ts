/**
 * Kept apart from src/data/usMap.ts on purpose: App.tsx needs the legend's unit on first
 * paint, and importing it from the map component would pull 65KB of geography into the
 * opening bundle for the sake of one number.
 */

/** Positions in the generated cloud, laid out from the 2020 US Religion Census. */
export const MAP_DOTS = 5500

/**
 * The most matches to draw when there is no pool behind them.
 *
 * With the pool on screen a full map is honest: every position lit means the search really is
 * everybody. With no pool there is nothing to read it against, so a country filled in for a
 * search of nine thousand would say "everywhere" when the caption says ten people a dot. Kept
 * under half the positions, so an unreferenced map always looks like the scattering it is.
 */
export const MAP_LIT_MAX = 2400

export interface MapScale {
  /** People per dot. */
  unit: number
  /** Dots drawn for the matches. */
  lit: number
  /** Dots drawn in all: the pool when it is being shown, otherwise just the matches. */
  total: number
  /** Whether the pool is drawn behind the matches. */
  poolShown: boolean
}

/**
 * How finely to cut the map.
 *
 * The map's question is "where", and the unit used to be picked to make the whole pool fit:
 * 2.4 million people in 5,500 positions meant a dot was a thousand people, and a search with
 * 9,599 in it got nine dots. Nine dots say nothing about where anybody lives.
 *
 * So the unit is the finest one that draws a legal picture, and a picture is legal when the
 * matches fit in the cloud and either
 *
 *   - the whole pool fits too, so the share on screen is the real share, or
 *   - the matches stay under MAP_LIT_MAX, so a map with no pool to read against never fills.
 *
 * The pool is drawn only when it fits at the same unit as the matches. That is the part that
 * has to be right: a pool a step coarser than the matches in front of it is a denominator
 * that does not match its numerator, and the picture would overstate the search by the ratio
 * between them - which is how the crowd came to say 2.5% for a search that was 0.0063% of its
 * pool (see src/lib/crowdScale.ts). When it does not fit the map draws the matches alone, and
 * no share is implied because no denominator is on screen: "here are the 9,599 and here is
 * where they live" is a question the map can answer honestly, and "out of how many" is the
 * crowd's question anyway.
 *
 * The ladder is 1, 2, 5 rather than powers of ten. Ten times between steps put a cliff in the
 * middle of the ordinary range - 55,000 filled the country and 56,000 got a tenth as many
 * dots - and the map is the one view where the unit is a detail rather than the point.
 */
const LADDER = [1, 2, 5]

function unitAt(step: number): number {
  return LADDER[step % LADDER.length] * Math.pow(10, Math.floor(step / LADDER.length))
}

export function mapScaleFor(count: number, population: number, capacity = MAP_DOTS): MapScale {
  const poolDotsAt = (unit: number) => Math.round(population / unit)

  if (count <= 0) {
    // Nothing to place, so the only thing to draw is the country it would have been placed in.
    let step = 0
    while (poolDotsAt(unitAt(step)) > capacity && step < 40) step++
    const unit = unitAt(step)
    return { unit, lit: 0, total: Math.min(capacity, poolDotsAt(unit)), poolShown: true }
  }

  for (let step = 0; step < 40; step++) {
    const unit = unitAt(step)
    const lit = Math.round(count / unit)
    if (lit > capacity) continue
    const poolDots = poolDotsAt(unit)
    const poolShown = poolDots <= capacity
    if (!poolShown && lit > MAP_LIT_MAX) continue
    return {
      unit,
      lit: Math.max(1, lit),
      total: poolShown ? Math.max(poolDots, lit, 1) : Math.max(lit, 1),
      poolShown,
    }
  }

  // Unreachable for any real population, but a picture is better than a crash.
  return { unit: 1, lit: 1, total: 1, poolShown: false }
}

export function layoutMap(count: number, population: number): MapScale {
  return mapScaleFor(count, population)
}
