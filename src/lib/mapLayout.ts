// How many dots a count lights up on the map, kept apart from the dot positions themselves.
//
// src/data/usMap.ts is ~70KB of generated geography, and the map is a view people opt into, so
// it is loaded on demand rather than on first paint. This module is what lets that work: App
// needs the legend ("= 1,000 people") before the map has loaded, and it can have it from here
// without pulling the geography in.

/** Dots in the generated cloud. src/test/map.test.ts holds this to the real length. */
export const MAP_DOTS = 5500

export interface MapLayout {
  /** How many dots to light. */
  dots: number
  /** People per dot. */
  unit: number
}

export function layoutMap(count: number): MapLayout {
  // The smallest power of ten that fits the count into the cloud. Every estimate level lands
  // on 1,000 (3.45M, 4.5M and 5.5M are all under 5,500 dots at that unit), so switching
  // between them moves the dots without the legend jumping.
  let unit = 1
  while (count / unit > MAP_DOTS) unit *= 10
  const dots = count === 0 ? 0 : Math.max(1, Math.min(MAP_DOTS, Math.round(count / unit)))
  return { dots, unit }
}
