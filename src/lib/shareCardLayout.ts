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
 * The grid that draws this many dots about as large as the space allows. Among the grids close
 * to the largest, it takes the one with the fullest last row, because the glass is one figure
 * opened up and a missing corner reads as missing people.
 */
export function glassGrid(
  dots: number,
  width: number,
  height: number,
): { columns: number; rows: number; cell: number } {
  const grids = Array.from({ length: dots }, (_, i) => {
    const columns = i + 1
    const rows = Math.ceil(dots / columns)
    return { columns, rows, cell: Math.min(width / columns, height / rows) }
  })
  const largest = grids.reduce((most, { cell }) => Math.max(most, cell), 0)
  const empty = ({ columns, rows }: { columns: number; rows: number }) => (columns * rows - dots) / columns
  return grids
    .filter(({ cell }) => cell >= largest * 0.94)
    .reduce((best, next) => (empty(next) < empty(best) ? next : best))
}
