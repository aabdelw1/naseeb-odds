/**
 * Kept apart from src/data/usMap.ts on purpose: App.tsx needs the legend's unit on first
 * paint, and importing it from the map component would pull 80KB of geography into the
 * opening bundle for the sake of one number.
 */

/** The most dots each screen draws: every position in usMap.ts, and usMapDesktop.ts besides. */
export const PHONE_DOTS = 12_500
export const DESKTOP_DOTS = 25_000

/** The width the page itself goes to two columns at; see styles.css. */
const DESKTOP_QUERY = '(min-width: 861px)'

/**
 * Read once when the page opens rather than followed, so turning a phone or resizing a window
 * does not redraw the country at a different scale.
 */
export function maxDotsForScreen(): number {
  return window.matchMedia(DESKTOP_QUERY).matches ? DESKTOP_DOTS : PHONE_DOTS
}

export interface MapScale {
  /** People per dot, to two figures: exactly 1 once everyone has a dot of their own. */
  unit: number
  /** Dots drawn, all of them matches. */
  lit: number
}

/**
 * The map stays full while there are more matches than dots, and from there down it is one dot
 * per person, so it empties exactly as the search does.
 *
 * Any scale in round steps has to refill the map each time the step changes, which reads as
 * more people after a filter that left fewer. This one never adds a dot for a narrower search.
 * The cost is that every search above the maximum draws the same picture, so there it is the
 * people per dot in the legend that carries the change.
 */
export function layoutMap(count: number, maxDots: number): MapScale {
  if (count <= maxDots) return { unit: 1, lit: Math.max(0, count) }
  return { unit: Number((count / maxDots).toPrecision(2)), lit: maxDots }
}
