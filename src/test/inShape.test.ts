import { describe, expect, it } from 'vitest'
import { OBESITY_RATE } from '../data/fitness'
import { ALL_ETHNICITIES, DEFAULT_FILTERS, type Filters } from '../lib/filterOptions'
import { countMatching } from '../lib/filters'

/** Share of a slice of adults that is not obese. */
function share(patch: Partial<Filters>): number {
  const base = { ...DEFAULT_FILTERS, ageMin: 18, ...patch }
  return countMatching({ ...base, inShape: true }) / countMatching(base)
}

describe('being in shape', () => {
  it('lands a little above the 60% of all US adults who are not obese', () => {
    // Above, because Muslims are younger and more often immigrants, but the same order of thing.
    for (const sex of ['male', 'female'] as const) {
      expect(share({ sex }), sex).toBeGreaterThan(0.6)
      expect(share({ sex }), sex).toBeLessThan(0.75)
    }
  })

  it('stays near the published rate for each background', () => {
    for (const ethnicity of ALL_ETHNICITIES) {
      for (const sex of ['male', 'female'] as const) {
        const patch = { sex, ethnicities: [ethnicity], nativity: ['immigrant' as const] }
        const published = 1 - OBESITY_RATE[ethnicity].immigrant[sex]
        expect(Math.abs(share(patch) - published), `${ethnicity} ${sex}`).toBeLessThan(0.05)
      }
    }
  })

  it('is commoner among the young and among graduates', () => {
    for (const sex of ['male', 'female'] as const) {
      expect(share({ sex, ageMax: 39 })).toBeGreaterThan(share({ sex, ageMin: 40, ageMax: 59 }))
      expect(share({ sex, minEducation: 'bachelors' })).toBeGreaterThan(share({ sex }))
    }
  })

  it('favours immigrants over the US-born of the same age, as every survey finds', () => {
    for (const ethnicity of ALL_ETHNICITIES) {
      for (const sex of ['male', 'female'] as const) {
        const slice = { sex, ethnicities: [ethnicity], ageMin: 25, ageMax: 39 }
        const usBorn = share({ ...slice, nativity: ['secondGen', 'thirdGen'] })
        expect(share({ ...slice, nativity: ['immigrant'] }), `${ethnicity} ${sex}`).toBeGreaterThan(usBorn)
      }
    }
  })

  it('rises with income for white women and barely moves for men', () => {
    const lift = (patch: Partial<Filters>) => {
      const slice = { ...patch, minEducation: 'graduate' as const }
      return share({ ...slice, minIncome: 100_000 }) - share(slice)
    }
    expect(lift({ sex: 'female', ethnicities: ['white'] })).toBeGreaterThan(0.015)
    expect(Math.abs(lift({ sex: 'male', ethnicities: ['white'] }))).toBeLessThan(0.01)
  })

  it('counts only adults', () => {
    expect(countMatching({ ...DEFAULT_FILTERS, ageMax: 17, inShape: true })).toBe(0)
  })
})
