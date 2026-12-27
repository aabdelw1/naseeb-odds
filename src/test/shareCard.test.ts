import { describe, expect, it } from 'vitest'
import { DEFAULT_FILTERS, type Filters } from '../lib/filterOptions'
import { countActive } from '../lib/filters'
import { filterWords, whoWasCounted } from '../lib/searchWords'
import { flowRows, glassGrid } from '../lib/shareCardLayout'

const words = (changes: Partial<Filters>) => filterWords({ ...DEFAULT_FILTERS, ...changes })

/** Everything on at once. */
const EVERYTHING: Filters = {
  region: 'us',
  sex: 'female',
  ageMin: 25,
  ageMax: 32,
  ethnicities: ['arab', 'desi'],
  heightMin: 62,
  heightMax: 68,
  marital: ['neverMarried', 'divorcedNoKids'],
  minIncome: 100_000,
  ownsBusiness: true,
  willingToRelocate: true,
  inShape: true,
  praysFiveDaily: true,
  mosqueWeekly: true,
  wearsHijab: true,
  sects: ['sunni'],
  minEducation: 'bachelors',
  nativity: ['secondGen'],
  convert: 'bornMuslim',
}

describe('the filters in words', () => {
  it('says nothing when nothing is on', () => {
    expect(words({})).toEqual([])
    expect(whoWasCounted(DEFAULT_FILTERS)).toBe('Muslims in the US')
  })

  it('names every filter that is on, leaving sex and age to the line above', () => {
    const active = Object.values(countActive(EVERYTHING)).reduce((sum, n) => sum + n, 0)
    expect(filterWords(EVERYTHING)).toHaveLength(active - 2)
    expect(whoWasCounted(EVERYTHING)).toBe('Muslim women in the US, aged 25–32')
  })

  it('carries its own meaning without a control beside it', () => {
    expect(words({ heightMin: 70 })).toEqual([`5'10" or taller`])
    expect(words({ heightMax: 70 })).toEqual([`5'10" or shorter`])
    expect(words({ heightMin: 64, heightMax: 68 })).toEqual([`5'4" to 5'8"`])
    expect(words({ ethnicities: ['other'] })).toEqual(['Other ethnicity'])
    expect(words({ sects: ['sunni', 'other'] })).toEqual(['Sunni or other sect'])
    expect(words({ minIncome: 100_000 })).toEqual(['Earns $100k+'])
  })

  it('lists every choice rather than trailing off', () => {
    expect(words({ ethnicities: ['arab', 'black', 'desi'] })).toEqual(['Arab, Black or Desi'])
    expect(words({ marital: ['neverMarried', 'divorcedNoKids', 'widowed'] })).toEqual([
      'Never married, divorced without kids or widowed',
    ])
  })

  it('never says hijab of brothers', () => {
    expect(words({ wearsHijab: true })).toEqual(['Sisters wear hijab'])
    expect(words({ wearsHijab: true, sex: 'female' })).toEqual(['Wears hijab'])
    expect(words({ wearsHijab: true, sex: 'male' })).toEqual([])
  })

  it('counts from 18 when a filter only covers adults, as the count does', () => {
    expect(whoWasCounted({ ...DEFAULT_FILTERS, praysFiveDaily: true })).toBe('Muslims in the US, aged 18+')
  })
})

describe('the card layout', () => {
  it('keeps every filter, in order, inside the width', () => {
    const widths = [300, 400, 250, 900, 120, 120, 640]
    const rows = flowRows(widths, 912, 14)
    expect(rows.flat()).toEqual(widths.map((_, i) => i))
    for (const row of rows) {
      const width = row.reduce((sum, i) => sum + widths[i], 0) + (row.length - 1) * 14
      expect(width).toBeLessThanOrEqual(912)
    }
    expect(flowRows([], 912, 14)).toEqual([])
  })

  it('fits every dot of an opened figure, in a grid that fills the space', () => {
    for (const dots of [100, 1_000, 10_000]) {
      for (const height of [250, 400, 700]) {
        const { columns, rows, cell } = glassGrid(dots, 912, height)
        expect(columns * rows, `${dots} in ${height}`).toBeGreaterThanOrEqual(dots)
        expect((rows - 1) * columns).toBeLessThan(dots)
        expect(columns * cell).toBeLessThanOrEqual(912 + 1e-6)
        expect(rows * cell).toBeLessThanOrEqual(height + 1e-6)
        if (dots === 10_000) expect(columns * rows - dots, `${height}`).toBeLessThan(columns * 0.1)
      }
    }
  })
})
