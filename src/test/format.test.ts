import { describe, expect, it } from 'vitest'
import { formatOneIn, formatPercent } from '../lib/format'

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

describe('formatOneIn', () => {
  it('reads a share as one in so many', () => {
    expect(formatOneIn(0.5)).toBe('1 in 2')
    expect(formatOneIn(1 / 52)).toBe('1 in 52')
    expect(formatOneIn(1 / 240)).toBe('1 in 240')
  })

  it('rounds to two figures, claiming no precision it does not have', () => {
    // The pool it divides by is a model estimate, so "1 in 19,743" would be false precision.
    expect(formatOneIn(1 / 19_743)).toBe('1 in 20,000')
    expect(formatOneIn(1 / 1_234_567)).toBe('1 in 1,200,000')
    expect(formatOneIn(1 / 62)).toBe('1 in 62')
  })

  it('counts up as the share shrinks', () => {
    // A rarer search must print a bigger N, never a smaller one.
    const shares = [0.4, 0.02, 0.00009, 2e-7, 5e-9]
    const ns = shares.map((share) => Number(formatOneIn(share).slice(5).split(',').join('')))
    expect(ns).toEqual([...ns].sort((a, b) => a - b))
    expect(new Set(ns).size, `${ns}`).toBe(ns.length)
  })
})
