import { describe, expect, it } from 'vitest'
import { agedLabel, agedShort, formatOneIn, formatPercent } from '../lib/format'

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

describe('agedLabel', () => {
  const label = (from: number, to: number) => agedLabel(from, to, 0, 90)
  const short = (from: number, to: number) => agedShort(from, to, 0, 90)

  it('says nothing when the pool is every age', () => {
    // The count line already reads "Muslim men in the US"; an age clause would add nothing.
    expect(label(0, 90)).toBe('')
    expect(short(0, 90)).toBe('')
  })

  it('reads the top of the slider as that age and older', () => {
    expect(label(55, 90)).toBe(', aged 55+')
    expect(label(18, 90)).toBe(', aged 18+')
  })

  it('reads a closed range as a range', () => {
    expect(label(24, 31)).toBe(', aged 24–31')
    expect(label(0, 30)).toBe(', aged 0–30')
  })

  it('drops the word for the phone bar, which has to fit 320px', () => {
    // The longest rate overhung a 320px screen with ", aged" in it.
    expect(short(24, 31)).toBe(' 24–31')
    expect(short(18, 90)).toBe(' 18+')
    for (const [from, to] of [[24, 31], [18, 90], [0, 30]] as [number, number][]) {
      expect(short(from, to).length).toBeLessThan(label(from, to).length)
    }
  })
})
