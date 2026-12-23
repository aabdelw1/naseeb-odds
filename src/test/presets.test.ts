import { describe, expect, it } from 'vitest'
import { countMatching, DEFAULT_FILTERS } from '../lib/filters'
import { applyPreset, isPresetActive, PRESETS, togglePreset } from '../lib/presets'
import { fromSearchParams, toSearchParams } from '../lib/urlState'

const active = (filters = DEFAULT_FILTERS) => PRESETS.filter((p) => isPresetActive(p, filters)).map((p) => p.id)
const byId = (id: string) => PRESETS.find((p) => p.id === id)!

describe('presets', () => {
  it('have distinct ids and labels', () => {
    expect(new Set(PRESETS.map((p) => p.id)).size).toBe(PRESETS.length)
    expect(new Set(PRESETS.map((p) => p.label)).size).toBe(PRESETS.length)
  })

  for (const preset of PRESETS) {
    describe(preset.label, () => {
      const applied = applyPreset(preset, DEFAULT_FILTERS)

      it('leaves somebody to find, for anyone it can be looking for', () => {
        const sexes = preset.filters.sex === 'any' ? (['any', 'male', 'female'] as const) : [preset.filters.sex]
        for (const sex of sexes) {
          const count = countMatching({ ...applied, sex })
          expect(count).toBeGreaterThan(0)
          expect(count).toBeLessThan(countMatching({ ...DEFAULT_FILTERS, sex }))
        }
      })

      it('survives a shared link, and lights up when the link opens', () => {
        const link = toSearchParams({ filters: applied, estimate: 'realistic' }).toString()
        const { filters } = fromSearchParams(new URLSearchParams(link))
        expect(filters).toEqual(applied)
        expect(active(filters)).toEqual([preset.id])
      })

      it('goes out on Reset, on a manual change, and when tapped again', () => {
        expect(active(DEFAULT_FILTERS)).toEqual([])
        expect(active({ ...applied, ageMin: applied.ageMin + 1 })).toEqual([])
        expect(togglePreset(preset, applied)).toEqual(DEFAULT_FILTERS)
      })
    })
  }

  it('replace the filters already on instead of adding to them', () => {
    const msa = togglePreset(byId('msa'), { ...DEFAULT_FILTERS, minIncome: 500_000, ethnicities: ['arab'] })
    expect(msa).toEqual(byId('msa').filters)
  })

  it('keep who you are looking for unless the preset says otherwise', () => {
    const brothers = { ...DEFAULT_FILTERS, sex: 'male' as const }
    const on = togglePreset(byId('aunty'), brothers)
    expect(on.sex).toBe('male')
    expect(active(on)).toEqual(['aunty'])
    expect(togglePreset(byId('aunty'), on)).toEqual(brothers)
    expect(togglePreset(byId('founder'), brothers).sex).toBe('female')
  })
})
