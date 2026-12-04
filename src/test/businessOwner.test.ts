import { describe, expect, it } from 'vitest'
import { countActive, DEFAULT_FILTERS, INCOME_STEPS, type Filters } from '../lib/filterOptions'
import { countMatching } from '../lib/filters'
import { toSearchParams, fromSearchParams } from '../lib/urlState'

// "Runs their own business" is the one filter whose answer cannot be reached by multiplying.
// Owners have their own earnings curves, so asking for an owner ON a wage is a joint question.

const search = (patch: Partial<Filters>) => countMatching({ ...DEFAULT_FILTERS, ...patch })

describe('the business-owner filter', () => {
  it('narrows the pool to roughly the published share of earners', () => {
    const everyone = search({})
    const owners = search({ ownsBusiness: true })
    expect(owners).toBeGreaterThan(0)
    expect(owners).toBeLessThan(everyone)
    // About 11% of earners, and most adults have earnings, against a population including kids.
    const share = owners / everyone
    expect(share).toBeGreaterThan(0.03)
    expect(share).toBeLessThan(0.12)
  })

  it('only ever shrinks the pool, whatever else is set', () => {
    const alongside: Partial<Filters>[] = [
      {},
      { sex: 'male' },
      { minIncome: 100_000 },
      { minEducation: 'bachelors' },
      { marital: ['neverMarried'] },
      { ageMin: 25, ageMax: 35 },
      { praysFiveDaily: true },
    ]
    for (const patch of alongside) {
      expect(search({ ...patch, ownsBusiness: true }), JSON.stringify(patch)).toBeLessThanOrEqual(search(patch))
    }
  })

  it('keeps shrinking as the wage bar rises', () => {
    let previous = Infinity
    for (const minIncome of INCOME_STEPS) {
      const count = search({ ownsBusiness: true, minIncome })
      expect(count, `$${minIncome}`).toBeLessThanOrEqual(previous)
      previous = count
    }
  })

  it('is not the product of the two filters taken separately', () => {
    // The whole reason the model splits owners out. At a high bar the joint answer must beat
    // the naive product, because owners are over-represented at the top.
    const everyone = search({})
    const owners = search({ ownsBusiness: true })
    for (const minIncome of [150_000, 250_000]) {
      const joint = search({ ownsBusiness: true, minIncome })
      const naive = (search({ minIncome }) * owners) / everyone
      expect(joint, `$${minIncome}`).toBeGreaterThan(naive)
    }
  })

  it('finds owners over-represented among high earners', () => {
    const shareAt = (minIncome: number) => search({ ownsBusiness: true, minIncome }) / search({ minIncome })
    expect(shareAt(250_000)).toBeGreaterThan(shareAt(0))
  })

  it('counts as an active filter on the life tab', () => {
    expect(countActive({ ...DEFAULT_FILTERS, ownsBusiness: true }).life).toBe(1)
    expect(countActive(DEFAULT_FILTERS).life).toBe(0)
  })

  it('survives a round trip through the URL', () => {
    const filters: Filters = { ...DEFAULT_FILTERS, ownsBusiness: true }
    const params = toSearchParams({ filters, estimate: 'realistic' })
    expect(params.get('biz')).toBe('1')
    expect(fromSearchParams(params).filters.ownsBusiness).toBe(true)
    expect(toSearchParams({ filters: DEFAULT_FILTERS, estimate: 'realistic' }).has('biz')).toBe(false)
  })
})
