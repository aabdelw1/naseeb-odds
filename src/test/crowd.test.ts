import { describe, expect, it } from 'vitest'
import { MAX_FIGURES, layoutCrowd } from '../components/Crowd'
import { scaleFor } from '../lib/crowdScale'
import { DEFAULT_FILTERS, countMatching, totalPopulation } from '../lib/filters'
import { ESTIMATE_LEVELS } from '../data/estimates'

const total = totalPopulation()

describe('the crowd', () => {
  it('is the whole pool, all lit, before anything is filtered', () => {
    for (const estimate of ESTIMATE_LEVELS) {
      const pool = totalPopulation(estimate)
      const { lit, total: drawn, zoom } = layoutCrowd(pool, pool)
      expect(lit, estimate).toBe(drawn)
      expect(zoom, estimate).toBeNull()
    }
  })

  it('fills the frame rather than sitting small inside it', () => {
    const pool = totalPopulation('generous')
    expect(layoutCrowd(pool, pool).total).toBeGreaterThan(MAX_FIGURES * 0.7)
  })

  it('thins as a search narrows', () => {
    const lit = [total, 1_000_000, 200_000, 60_000].map((count) => layoutCrowd(count, total).lit)
    for (let i = 1; i < lit.length; i++) expect(lit[i]).toBeLessThan(lit[i - 1])
  })

  it('lights nothing for nobody', () => {
    expect(layoutCrowd(0, total).lit).toBe(0)
    expect(layoutCrowd(0, total).zoom).toBeNull()
  })

  it('never asks for more figures than there are spots', () => {
    for (const count of [0, 1, 999, 100_000, total, total * 2]) {
      const { lit, total: drawn } = layoutCrowd(count, total)
      expect(drawn, String(count)).toBeLessThanOrEqual(MAX_FIGURES)
      expect(lit, String(count)).toBeLessThanOrEqual(drawn)
    }
  })
})

/*
 * The property the whole scale exists for, and the one that has now been broken twice.
 *
 * First by reading the unit from the result, which lit 2,584 of 5,500 dots for 2,584 people.
 * Then by stepping the unit down while the drawn crowd stayed capped at the frame's capacity,
 * so with a pool of 300,000 and 19 matches the picture lit 19 of 760 - 2.5% of itself for
 * 0.006% of the people, overstating by 395 times.
 *
 * Both times the picture looked fine and nothing failed. This is the test that would have
 * caught either one.
 */
describe('what the picture claims', () => {
  const POOLS = [4_499_999, 2_418_260, 2_035_648, 340_000, 61_000, 9_000, 800]
  const COUNTS = [0, 1, 3, 19, 44, 240, 2_584, 12_000, 35_308, 119_000, 525_581, 2_081_739]

  it('never shows a larger share than the search really is', () => {
    for (const pool of POOLS) {
      for (const count of COUNTS) {
        if (count > pool) continue
        const { lit, total: drawn, zoom } = layoutCrowd(count, pool)
        if (zoom) {
          // The crowd is not claiming a share at all in this case; the glass carries it.
          expect(lit, `${count} of ${pool}`).toBe(0)
          continue
        }
        if (drawn === 0) continue
        const shown = lit / drawn
        const real = count / pool
        // Rounding to whole figures can only ever move it by less than one figure's worth.
        expect(shown, `${count} of ${pool}`).toBeLessThanOrEqual(real + 1 / drawn)
      }
    }
  })

  it('draws the pool itself, never a truncated stand-in for it', () => {
    // The 395x bug in one line: total * unit must still be the population.
    for (const pool of POOLS) {
      for (const count of COUNTS) {
        if (count > pool) continue
        const { total: drawn, unit } = layoutCrowd(count, pool)
        expect(drawn * unit, `${count} of ${pool}`).toBeGreaterThanOrEqual(pool * 0.9)
      }
    }
  })
})

describe('the zoom', () => {
  it('opens exactly when the result is smaller than one figure', () => {
    const { unit } = layoutCrowd(total, total)
    expect(layoutCrowd(unit * 3, total).zoom).toBeNull()
    expect(layoutCrowd(unit + 1, total).zoom).toBeNull()
    expect(layoutCrowd(unit - 1, total).zoom).not.toBeNull()
    expect(layoutCrowd(19, total).zoom).not.toBeNull()
  })

  it('only ever claims what is true: every match fits inside one figure', () => {
    for (const count of [1, 19, 240, 3_200, 9_999]) {
      const { zoom, unit } = layoutCrowd(count, total)
      expect(zoom, String(count)).not.toBeNull()
      expect(zoom!.lit).toBe(count)
      expect(zoom!.lit).toBeLessThanOrEqual(zoom!.inside)
      expect(zoom!.inside).toBe(unit)
    }
  })

  it('keeps responding all the way down, which the single crowd could not', () => {
    // $100k and $500k drew the same lone figure before this existed.
    const lit = [9_000, 3_200, 240, 19, 3].map((count) => layoutCrowd(count, total).zoom!.lit)
    for (let i = 1; i < lit.length; i++) expect(lit[i]).toBeLessThan(lit[i - 1])
  })

  it('stays shut for a search the crowd can show on its own', () => {
    for (const count of [total, 1_000_000, 200_000, 60_000, 11_000]) {
      expect(layoutCrowd(count, total).zoom, String(count)).toBeNull()
    }
  })
})

describe('real searches', () => {
  it('narrow monotonically, and each is shown by exactly one of the two devices', () => {
    const counts = [
      countMatching(DEFAULT_FILTERS),
      countMatching({ ...DEFAULT_FILTERS, sex: 'male' }),
      countMatching({ ...DEFAULT_FILTERS, sex: 'male', minIncome: 100_000 }),
      countMatching({ ...DEFAULT_FILTERS, sex: 'male', minIncome: 100_000, praysFiveDaily: true }),
    ]
    for (let i = 1; i < counts.length; i++) expect(counts[i]).toBeLessThanOrEqual(counts[i - 1])
    for (const count of counts) {
      const { lit, zoom } = layoutCrowd(count, total)
      expect(Boolean(zoom) !== lit > 0, String(count)).toBe(true)
    }
  })

  it('shares one rule with the map, at whatever capacity it has', () => {
    for (const capacity of [760, 5_500]) {
      const { unit, total: drawn } = scaleFor(total, total, capacity)
      expect(drawn).toBeLessThanOrEqual(capacity)
      expect(drawn * unit).toBeGreaterThanOrEqual(total * 0.9)
    }
  })
})
