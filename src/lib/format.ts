const numberFormat = new Intl.NumberFormat('en-US')

export function formatCount(n: number): string {
  return numberFormat.format(n)
}

export function formatHeight(inches: number): string {
  return `${Math.floor(inches / 12)}'${inches % 12}"`
}

export function formatHeightRange(min: number, max: number, lowest: number, highest: number): string {
  if (min <= lowest && max >= highest) return 'Any'
  if (min <= lowest) return `Up to ${formatHeight(max)}`
  if (max >= highest) return `${formatHeight(min)}+`
  return `${formatHeight(min)} – ${formatHeight(max)}`
}

export function formatIncome(minIncome: number): string {
  return minIncome === 0 ? 'Any' : `$${minIncome / 1000}k+`
}

const percentFormat = new Intl.NumberFormat('en-US', { maximumSignificantDigits: 3 })

/** A share as a percentage to three significant figures, so tiny shares still show their size. */
export function formatPercent(fraction: number): string {
  return `${percentFormat.format(fraction * 100)}%`
}

/**
 * Where a percentage stops being readable: a hundredth of a percent. "0.00005%" is a row of
 * zeros nobody can hold in their head, while "1 in 2 million" lands straight away. Percentages
 * keep everything above, down to "0.0104%", because they stay easier to compare with each other
 * than rates are, and "1 in 8" is harder work than "12%".
 */
export const ONE_IN_BELOW = 0.0001

const oneInFormat = new Intl.NumberFormat('en-US', { maximumSignificantDigits: 2 })

/** A share as "1 in 20,000", rounded to two figures: "1 in 19,743" claims precision nobody has. */
export function formatOneIn(fraction: number): string {
  return `1 in ${oneInFormat.format(Math.round(1 / fraction))}`
}

/**
 * The rarity readout: a percentage while that reads well, and "1 in N" once it doesn't. A share
 * of zero has no rate, so it stays a percentage rather than becoming "1 in Infinity".
 */
export function formatRate(fraction: number): string {
  return fraction > 0 && fraction < ONE_IN_BELOW ? formatOneIn(fraction) : formatPercent(fraction)
}

/** True when `formatRate` returned a "1 in N", so the words around it have to change too. */
export function isOneIn(fraction: number): boolean {
  return fraction > 0 && fraction < ONE_IN_BELOW
}
