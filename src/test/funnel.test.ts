import { describe, expect, it } from 'vitest'
import { biggestCut, funnelFor } from '../lib/funnel'
import { DEFAULT_FILTERS, countMatching, totalPopulation } from '../lib/filters'

const sisters = {
  ...DEFAULT_FILTERS,
  sex: 'female' as const,
  ageMin: 22,
  ageMax: 34,
  ethnicities: ['arab' as const],
  marital: ['neverMarried' as const],
  heightMin: 68,
  ownsBusiness: true,
}

describe('the funnel', () => {
  it('starts at the whole population and ends at the result', () => {
    const steps = funnelFor(sisters, 'realistic')
    expect(steps[0].count).toBe(totalPopulation('realistic'))
    expect(steps[steps.length - 1].count).toBe(countMatching(sisters, 'realistic'))
  })

  it('has a row for each filter that is switched on, and no others', () => {
    expect(funnelFor(DEFAULT_FILTERS, 'realistic')).toHaveLength(1)
    // sex, age, ethnicity, marital, height, business - plus the population it starts from.
    expect(funnelFor(sisters, 'realistic')).toHaveLength(7)
  })

  it('only ever narrows', () => {
    const steps = funnelFor(sisters, 'realistic')
    for (let i = 1; i < steps.length; i++) {
      expect(steps[i].count, steps[i].label).toBeLessThanOrEqual(steps[i - 1].count)
    }
  })

  it('states the share kept from the row above, not from the population', () => {
    // The distinction the whole view rests on. Against the population, every row after the
    // first two is a stub and the filter that did the damage is invisible.
    const steps = funnelFor(sisters, 'realistic')
    for (let i = 1; i < steps.length; i++) {
      expect(steps[i].kept, steps[i].label).toBeCloseTo(steps[i].count / steps[i - 1].count, 6)
      expect(steps[i].kept).toBeLessThanOrEqual(1)
      expect(steps[i].kept).toBeGreaterThanOrEqual(0)
    }
    // And at least one row keeps far more than its share of the population would suggest.
    const married = steps.find((s) => s.label === 'Never married')!
    expect(married.kept).toBeGreaterThan(0.3)
    expect(married.count / steps[0].count).toBeLessThan(0.02)
  })

  it('multiplies back to the result, so the rows account for all of it', () => {
    const steps = funnelFor(sisters, 'realistic')
    const product = steps.reduce((carried, step) => carried * step.kept, steps[0].count)
    expect(product).toBeCloseTo(steps[steps.length - 1].count, 0)
  })

  it('names the filter that cut hardest, which is rarely the obvious one', () => {
    const steps = funnelFor(sisters, 'realistic')
    const worst = biggestCut(steps)!
    expect(worst).not.toBeNull()
    for (const step of steps.slice(1)) {
      if (step.kept < 1) expect(step.kept).toBeGreaterThanOrEqual(worst.kept)
    }
    // Never the first row, which cut nothing by definition.
    expect(worst.key).not.toBe('all')
  })

  it('has nothing to call out when nothing is filtered', () => {
    expect(biggestCut(funnelFor(DEFAULT_FILTERS, 'realistic'))).toBeNull()
  })

  it('follows the estimate it is given', () => {
    const low = funnelFor(sisters, 'conservative')
    const high = funnelFor(sisters, 'generous')
    expect(low[0].count).toBeLessThan(high[0].count)
    expect(low[low.length - 1].count).toBeLessThan(high[high.length - 1].count)
  })

  it('labels every row with something a person would recognise', () => {
    for (const step of funnelFor(sisters, 'realistic')) {
      expect(step.label.length, step.key).toBeGreaterThan(2)
      expect(step.label, step.key).not.toMatch(/undefined|NaN|\[object/)
    }
  })
})
