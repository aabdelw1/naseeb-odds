import { describe, expect, it } from 'vitest'
import { MIN_LIT, scaleFor } from '../lib/crowdScale'
import { layoutCrowd, MAX_FIGURES } from '../components/Crowd'
import { ESTIMATE_LEVELS } from '../data/estimates'
import { countMatching, totalPopulation } from '../lib/filters'
import { DEFAULT_FILTERS } from '../lib/filterOptions'

// The crowd replaced a disc that drew only the matching people. These hold the property that
// made the change worth making: the unit comes from the pool, so the lit share is readable as
// a share. Nothing else in the suite would notice if it started following the result again.

describe('the shared scale', () => {
  const POOL = 4_500_000
  const CAP = 760
  const scale = (count: number) => scaleFor(count, POOL, CAP)

  it('shows the whole pool, all lit, before anything is filtered', () => {
    const { lit, total, unit, poolUnit } = scale(POOL)
    expect(lit).toBe(total)
    expect(unit).toBe(poolUnit)
  })

  it('holds the unit still while the picture still has something to show', () => {
    // Inside one step, narrowing only dims marks. This is what makes the lit share readable
    // as a share rather than as an arbitrary amount of ink.
    const units = [POOL, 2_000_000, 500_000, 130_000].map((count) => scale(count).unit)
    expect(new Set(units).size).toBe(1)
  })

  it('thins the picture as a search narrows inside one step', () => {
    const lit = [POOL, 2_000_000, 500_000, 130_000].map((count) => scale(count).lit)
    for (let i = 1; i < lit.length; i++) expect(lit[i]).toBeLessThan(lit[i - 1])
  })

  it('steps a power of ten finer rather than letting the picture go blank', () => {
    // The flaw this fixes: at a fixed unit every result under 10,000 drew the same lone
    // figure, so $100k and $500k were indistinguishable.
    const coarse = scale(130_000)
    const stepped = scale(110_000)
    expect(stepped.unit).toBe(coarse.unit / 10)
    expect(stepped.lit).toBeGreaterThan(coarse.lit)
  })

  it('never lets the picture stop responding, however narrow the search', () => {
    // Every one of these is a decade apart, and none collapses to a single mark.
    for (const count of [900_000, 90_000, 9_000, 900, 90]) {
      const { lit } = scale(count)
      expect(lit, String(count)).toBeGreaterThanOrEqual(MIN_LIT)
    }
  })

  it('keeps a rare search looking rare even after stepping', () => {
    // Stepping buys detail, and it must not buy it by making a rare search fill the frame.
    for (const count of [2_584, 35_308, 300]) {
      const { lit, total } = scale(count)
      expect(lit / total, String(count)).toBeLessThan(0.2)
    }
  })

  it('never goes finer than one person, or coarser than the pool', () => {
    expect(scale(3).unit).toBe(1)
    expect(scale(POOL).unit).toBe(scale(POOL).poolUnit)
  })

  it('lights nothing for nobody, and something for anybody', () => {
    expect(scale(0).lit).toBe(0)
    expect(scale(1).lit).toBe(1)
  })

  it('never lights more of the picture than the picture has', () => {
    for (const count of [0, 1, 900, POOL, POOL * 2]) {
      const { lit, total } = scale(count)
      expect(lit, String(count)).toBeLessThanOrEqual(total)
    }
  })

  it('fits the whole pool into the frame at the pool unit', () => {
    for (const pool of [1_000, 250_000, 4_500_000, 90_000_000]) {
      const { total } = scaleFor(pool, pool, CAP)
      expect(total, String(pool)).toBeLessThanOrEqual(CAP)
      expect(total, String(pool)).toBeGreaterThan(0)
    }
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

  it('never leaves a real search with a picture that says nothing', () => {
    const pool = totalPopulation()
    const counts = [
      countMatching(DEFAULT_FILTERS),
      countMatching({ ...DEFAULT_FILTERS, sex: 'male' }),
      countMatching({ ...DEFAULT_FILTERS, sex: 'male', minIncome: 100_000 }),
      countMatching({ ...DEFAULT_FILTERS, sex: 'male', minIncome: 100_000, praysFiveDaily: true }),
    ]
    for (let i = 1; i < counts.length; i++) expect(counts[i]).toBeLessThanOrEqual(counts[i - 1])
    // Counts fall by orders of magnitude here. The lit marks must not, because a picture that
    // is one figure at every step has stopped answering the question.
    for (const count of counts) {
      const { lit } = layoutCrowd(count, pool)
      expect(lit, String(count)).toBeGreaterThanOrEqual(MIN_LIT)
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
    // Visible enough to count, small enough to read as rare.
    expect(lit).toBeGreaterThanOrEqual(MIN_LIT)
    expect(lit / total).toBeLessThan(0.1)
  })
})
