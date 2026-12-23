import { scaleFor, type Scale } from './crowdScale'

/**
 * Kept apart from src/data/usMap.ts on purpose: App.tsx needs the legend's unit on first
 * paint, and importing it from the map component would pull 65KB of geography into the
 * opening bundle for the sake of one number.
 */

/** Dots in the generated cloud. Enough that the generous estimate fills it at 1,000 a dot. */
export const MAP_DOTS = 5500

export function layoutMap(count: number, population: number): Scale {
  return scaleFor(count, population, MAP_DOTS)
}
