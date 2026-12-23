/**
 * Kept apart from src/data/usMap.ts on purpose: App.tsx needs the legend's unit on first
 * paint, and importing it from the map component would pull 80KB of geography into the
 * opening bundle for the sake of one number.
 */

/** Positions in the generated cloud, laid out from the 2020 US Religion Census. */
export const MAP_DOTS = 12500

/** Up to this many matches, every dot is one person. */
export const EXACT_BELOW = 100

/**
 * How quickly the map empties above that. At 1 the dots would fall as fast as the people do and
 * a search for thousands would be a handful of dots; at 0 they would not fall at all. Here a
 * search ten times narrower keeps a bit over a third of its dots, and the largest estimate of
 * the whole country still fits the cloud.
 */
const THINNING = 0.435

export interface MapScale {
  /** People per dot, rounded to two figures for the legend. */
  unit: number
  /** Dots drawn, all of them matches. */
  lit: number
}

/**
 * How many dots a search gets.
 *
 * The one rule is that a narrower search never draws more dots than a wider one. A ladder of
 * round units (500, 200, 100, ... 1) broke it: every step down refilled the map, so the
 * picture looked the same from two million people to a few thousand while only the legend
 * moved. A single fixed unit keeps the rule but gives 9,599 people nineteen dots, which says
 * nothing about where anybody lives.
 *
 * So the dots follow a curve instead, and the people per dot slide along with it down to one.
 * The cost is that the map is not a share: half the people is not half the dots. That is why it
 * draws the matches alone, with no pool behind them to read a proportion from. "Out of how
 * many" is the crowd's question; see src/lib/crowdScale.ts.
 */
export function layoutMap(count: number): MapScale {
  if (count <= EXACT_BELOW) return { unit: 1, lit: Math.max(0, count) }
  const lit = Math.min(MAP_DOTS, Math.round(EXACT_BELOW * Math.pow(count / EXACT_BELOW, THINNING)))
  return { unit: Number((count / lit).toPrecision(count / lit < 10 ? 1 : 2)), lit }
}
