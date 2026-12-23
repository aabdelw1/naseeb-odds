import { describe, expect, it } from 'vitest'
import { DEFAULT_FILTERS, type Filters } from '../lib/filterOptions'
import { countMatching } from '../lib/filters'

// Willingness to relocate is the one trait in this model with no published figure behind it
// (src/data/relocation.ts says so at length). That makes these tests more load-bearing than
// usual: they are not checking a source, they are holding the shape the trait was built to
// have, so nobody can quietly tune it into something else.

const base: Filters = { ...DEFAULT_FILTERS, ageMin: 18 }

/** Share of a slice willing to move, which is what the trait actually claims. */
function share(patch: Partial<Filters>): number {
  const willing = countMatching({ ...base, ...patch, willingToRelocate: true })
  const all = countMatching({ ...base, ...patch, willingToRelocate: false })
  expect(all, JSON.stringify(patch)).toBeGreaterThan(0)
  return willing / all
}

describe('willingness to relocate', () => {
  it('puts the sisters near 85% and the brothers near 10%', () => {
    expect(share({ sex: 'female' })).toBeGreaterThan(0.8)
    expect(share({ sex: 'female' })).toBeLessThan(0.9)
    expect(share({ sex: 'male' })).toBeGreaterThan(0.08)
    expect(share({ sex: 'male' })).toBeLessThan(0.13)
  })

  it('keeps the sisters inside 80-90% at every level of schooling', () => {
    for (const minEducation of ['any', 'highSchool', 'someCollege', 'bachelors', 'graduate'] as const) {
      const s = share({ sex: 'female', minEducation })
      expect(s, minEducation).toBeGreaterThan(0.78)
      expect(s, minEducation).toBeLessThan(0.9)
    }
  })

  it('falls as the search asks for more income, for both', () => {
    for (const sex of ['male', 'female'] as const) {
      let previous = share({ sex })
      for (const minIncome of [50_000, 100_000, 150_000, 250_000, 500_000]) {
        const next = share({ sex, minIncome })
        expect(next, sex + ' at ' + minIncome).toBeLessThan(previous)
        previous = next
      }
    }
  })

  it('leaves a man on $500k barely willing at all', () => {
    const plain = share({ sex: 'male' })
    const rich = share({ sex: 'male', minIncome: 500_000 })
    expect(rich).toBeLessThan(0.04)
    // Not a rounding difference: the top of the slider cuts willingness by more than half.
    expect(rich).toBeLessThan(plain / 2)
  })

  it('makes business owners the least willing of all, at every income', () => {
    for (const minIncome of [0, 100_000, 250_000, 500_000]) {
      const owners = share({ sex: 'male', minIncome, ownsBusiness: true })
      const anyone = share({ sex: 'male', minIncome })
      expect(owners, 'at ' + minIncome).toBeLessThan(anyone)
    }
  })

  it('never closes the gap between the sisters and the brothers', () => {
    // However the rest of the search is set, she is the one expected to move.
    for (const patch of [{}, { minIncome: 150_000 }, { ownsBusiness: true }, { minEducation: 'graduate' as const }]) {
      const women = share({ ...patch, sex: 'female' })
      const men = share({ ...patch, sex: 'male' })
      expect(women, JSON.stringify(patch)).toBeGreaterThan(men * 3)
    }
  })

  it('counts only adults, like the other work filters', () => {
    // Children are seeded with no schooling and no earnings; asking the question of them is
    // meaningless, so turning the filter on must drop them the way height and prayer do.
    const everyone = countMatching({ ...DEFAULT_FILTERS })
    const adults = countMatching({ ...DEFAULT_FILTERS, minEducation: 'highSchool' })
    const moving = countMatching({ ...DEFAULT_FILTERS, willingToRelocate: true })
    expect(moving).toBeLessThan(everyone)
    expect(adults).toBeLessThan(everyone)
  })
})
