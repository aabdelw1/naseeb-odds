import { describe, expect, it } from 'vitest'
import { scaleFor } from '../lib/crowdScale'
import { layoutCrowd, MAX_FIGURES } from '../components/Crowd'
import { ESTIMATE_LEVELS } from '../data/estimates'
import { countMatching, totalPopulation } from '../lib/filters'
import { DEFAULT_FILTERS } from '../lib/filterOptions'

// The crowd replaced a disc that drew only the matching people. These hold the property that
// made the change worth making: the unit comes from the pool, so the lit share is readable as
// a share. Nothing else in the suite would notice if it started following the result again.

describe('the shared scale', () => {
  it('does not move the unit while a search narrows', () => {
    const pool = 4_500_000
    const units = [pool, 500_000, 2_584, 1].map((count) => scaleFor(count, pool, 760).unit)
    expect(new Set(units).size).toBe(1)
  })

  it('fits the whole pool into the picture', () => {
    for (const pool of [1_000, 250_000, 4_500_000, 5_500_000, 90_000_000]) {
      const { total } = scaleFor(pool, pool, 760)
      expect(total, String(pool)).toBeLessThanOrEqual(760)
      expect(total, String(pool)).toBeGreaterThan(0)
    }
  })

  it('lights the share of the picture that the people are a share of the pool', () => {
    const pool = 4_500_000
    const { lit, total } = scaleFor(450_000, pool, 760)
    // A tenth of the people, so about a tenth of the figures.
    expect(Math.abs(lit / total - 0.1)).toBeLessThan(0.01)
  })

  it('lights nothing for nobody, and something for anybody', () => {
    const pool = 4_500_000
    expect(scaleFor(0, pool, 760).lit).toBe(0)
    expect(scaleFor(1, pool, 760).lit).toBe(1)
    // Rounds to nothing at this unit, but "nobody" is a different answer from "not many".
    expect(scaleFor(4_000, pool, 760).lit).toBe(1)
  })

  it('never lights more of the picture than the picture has', () => {
    const pool = 4_500_000
    const { lit, total } = scaleFor(pool * 2, pool, 760)
    expect(lit).toBeLessThanOrEqual(total)
  })
})

describe('the crowd', () => {
  it('holds one unit across all three estimates, so the legend never jumps', () => {
    const units = ESTIMATE_LEVELS.map((estimate) => {
      const pool = totalPopulation(estimate)
      return layoutCrowd(pool, pool).unit
    })
    expect(new Set(units).size).toBe(1)
  })

  it('fills the field at every estimate without overflowing it', () => {
    for (const estimate of ESTIMATE_LEVELS) {
      const pool = totalPopulation(estimate)
      const { total } = layoutCrowd(pool, pool)
      expect(total, estimate).toBeLessThanOrEqual(MAX_FIGURES)
      expect(total, estimate).toBeGreaterThan(300)
    }
  })

  it('thins as a real search narrows, and never the other way', () => {
    const pool = totalPopulation()
    const counts = [
      countMatching(DEFAULT_FILTERS),
      countMatching({ ...DEFAULT_FILTERS, sex: 'male' }),
      countMatching({ ...DEFAULT_FILTERS, sex: 'male', minIncome: 100_000 }),
      countMatching({ ...DEFAULT_FILTERS, sex: 'male', minIncome: 100_000, praysFiveDaily: true }),
    ]
    const lit = counts.map((c) => layoutCrowd(c, pool).lit)
    for (let i = 1; i < counts.length; i++) {
      expect(counts[i]).toBeLessThanOrEqual(counts[i - 1])
      expect(lit[i]).toBeLessThanOrEqual(lit[i - 1])
    }
  })

  it('shows a demanding search as the handful of people it is', () => {
    // The disc could not do this: 2,584 people filled it exactly as 2.5M did.
    const pool = totalPopulation()
    const narrow = countMatching({
      ...DEFAULT_FILTERS,
      sex: 'male',
      ageMin: 26,
      ageMax: 30,
      marital: ['neverMarried'],
      minIncome: 100_000,
      praysFiveDaily: true,
    })
    const { lit, total } = layoutCrowd(narrow, pool)
    expect(narrow).toBeGreaterThan(0)
    expect(lit).toBeLessThan(total * 0.02)
  })
})
