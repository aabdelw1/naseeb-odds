import { describe, expect, it } from 'vitest'
import { formatOneIn, formatPercent, formatRate, isOneIn, ONE_IN_BELOW } from '../lib/format'

describe('formatPercent', () => {
  it('keeps three significant figures, however small the share', () => {
    expect(formatPercent(1)).toBe('100%')
    expect(formatPercent(0.421234)).toBe('42.1%')
    expect(formatPercent(0.0803)).toBe('8.03%')
    expect(formatPercent(43 / 4_500_000)).toBe('0.000956%')
    expect(formatPercent(1 / 4_500_000)).toBe('0.0000222%')
  })

  it('shows zero as 0%', () => {
    expect(formatPercent(0)).toBe('0%')
  })
})

describe('formatRate', () => {
  it('keeps a percentage while one still reads well', () => {
    // "1 in 8" is harder work than "12%", so percentages hold everything above a hundredth
    // of a percent, where they are still easy to compare with one another.
    expect(formatRate(1)).toBe('100%')
    expect(formatRate(0.5)).toBe('50%')
    expect(formatRate(0.123)).toBe('12.3%')
    expect(formatRate(0.0106)).toBe('1.06%')
    expect(formatRate(1 / 240)).toBe('0.417%')
    expect(formatRate(0.000104)).toBe('0.0104%')
    expect(formatRate(ONE_IN_BELOW)).toBe('0.01%')
  })

  it('turns into a rate once the percentage is a row of zeros', () => {
    // The share that started this: 0.00005% says nothing, 1 in 2 million says it at once.
    expect(formatRate(0.0000005)).toBe('1 in 2,000,000')
    expect(formatRate(0.000099)).toBe('1 in 10,000')
    expect(formatRate(0.0000161)).toBe('1 in 62,000')
    expect(formatRate(1 / 1_200_000)).toBe('1 in 1,200,000')
  })

  it('rounds to two figures, claiming no precision it does not have', () => {
    expect(formatOneIn(1 / 19_743)).toBe('1 in 20,000')
    expect(formatOneIn(1 / 1_234_567)).toBe('1 in 1,200,000')
    expect(formatOneIn(1 / 62)).toBe('1 in 62')
  })

  it('leaves an empty search at 0%, not "1 in Infinity"', () => {
    expect(formatRate(0)).toBe('0%')
    expect(isOneIn(0)).toBe(false)
  })

  it('agrees with isOneIn about which side of the line it is on', () => {
    for (const share of [1, 0.5, 0.0106, 1 / 240, 0.0001, 0.00009, 1e-7, 0]) {
      expect(formatRate(share).startsWith('1 in '), `${share}`).toBe(isOneIn(share))
    }
  })

  it('crosses the line without jumping', () => {
    // The wording changes here, so the two sides have to meet: a hundredth of a percent is
    // "1 in 10,000" read either way.
    expect(formatRate(ONE_IN_BELOW)).toBe('0.01%')
    expect(formatOneIn(ONE_IN_BELOW)).toBe('1 in 10,000')
    expect(formatRate(ONE_IN_BELOW - 1e-12)).toBe('1 in 10,000')
  })

  it('counts up as the share shrinks', () => {
    // A rarer search must print a bigger N, never a smaller one.
    const shares = [0.00009, 0.00002, 2e-7, 5e-9]
    const ns = shares.map((share) => Number(formatOneIn(share).slice(5).split(',').join('')))
    expect(ns).toEqual([...ns].sort((a, b) => a - b))
    expect(new Set(ns).size, `${ns}`).toBe(ns.length)
  })
})
