/** The arithmetic of the share card, apart from the drawing so it can be tested without a canvas. */

/** Wraps items of these widths into rows, in order, and returns each row's indices. */
export function flowRows(widths: number[], available: number, gap: number): number[][] {
  const rows: number[][] = []
  let used = Infinity
  widths.forEach((width, index) => {
    if (used + gap + width > available) {
      rows.push([])
      used = -gap
    }
    rows[rows.length - 1].push(index)
    used += gap + width
  })
  return rows
}

/**
 * How big a dot on the card's map is, in the map's own units, sliding from fine when the map is
 * full to large when a few dots have the country to themselves. The page's map does the same,
 * but a story is looked at a third of its size, so the few are drawn larger here.
 */
export function mapDotRadius(lit: number, most: number): number {
  const FINE = 1.2
  const LARGE = 6.6
  const FEW = 50
  const t = Math.log(Math.max(lit, 1) / FEW) / Math.log(most / FEW)
  return LARGE + (FINE - LARGE) * Math.min(1, Math.max(0, t))
}
