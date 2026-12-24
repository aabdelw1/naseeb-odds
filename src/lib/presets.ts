import { ALL_MARITAL_STATUSES, DEFAULT_FILTERS, type Filters } from './filterOptions'
import { toSearchParams } from './urlState'

// One-tap searches behind "Need ideas?" at the foot of the filter panel. Each is an ordinary Filters object, so
// everything downstream (count, link, badges, bars) treats it as if it had been set by hand.
//
// Only traits the model has. It knows no professions, so the doctor is a graduate degree and a
// doctor's income rather than a claim to have counted doctors. The joke is always the wish list,
// never the people on it.

export interface Preset {
  /** Sent to analytics, so renaming the label does not split the stats. */
  id: string
  label: string
  /** `sex: 'any'` means the preset has no opinion, and the current "Looking for" is kept. */
  filters: Filters
}

const preset = (id: string, label: string, changes: Partial<Filters>): Preset => ({
  id,
  label,
  filters: { ...DEFAULT_FILTERS, ...changes },
})

export const PRESETS: Preset[] = [
  preset('aunty', 'The aunty’s list', {
    sex: 'male',
    ageMin: 24,
    ageMax: 32,
    marital: ['neverMarried'],
    minEducation: 'bachelors',
    minIncome: 100_000,
    praysFiveDaily: true,
    mosqueWeekly: true,
  }),
  preset('msa', 'MSA president', {
    ageMin: 20,
    ageMax: 25,
    marital: ['neverMarried'],
    minEducation: 'someCollege',
    praysFiveDaily: true,
    mosqueWeekly: true,
  }),
  preset('doctor', '6′2″ doctor', {
    sex: 'male',
    ageMin: 28,
    ageMax: 40,
    marital: ['neverMarried'],
    heightMin: 74,
    minEducation: 'graduate',
    minIncome: 200_000,
  }),
  preset('founder', 'Hijabi founder', {
    sex: 'female',
    ageMin: 24,
    ageMax: 36,
    marital: ['neverMarried'],
    ownsBusiness: true,
    wearsHijab: true,
  }),
  preset('second-chapter', 'Second chapter', {
    ageMin: 30,
    ageMax: 50,
    marital: ALL_MARITAL_STATUSES.filter((status) => status !== 'neverMarried' && status !== 'married'),
  }),
  preset('travel', 'Have deen, will travel', {
    ageMin: 22,
    ageMax: 35,
    marital: ['neverMarried'],
    willingToRelocate: true,
    praysFiveDaily: true,
  }),
]

/** The search a preset gives. It replaces the filters rather than stacking on top of them. */
export function applyPreset({ filters: wanted }: Preset, current: Filters): Filters {
  return wanted.sex === 'any' ? { ...wanted, sex: current.sex } : wanted
}

/**
 * Whether the search is exactly this preset. Read from the filters rather than remembered, so a
 * shared link lights its preset up, and touching any filter or pressing Reset puts it out.
 */
export function isPresetActive(preset: Preset, current: Filters): boolean {
  const query = (filters: Filters) => toSearchParams({ filters, estimate: 'realistic' }).toString()
  return query(applyPreset(preset, current)) === query(current)
}

/** Tapping a preset applies it; tapping the lit one takes it off, leaving a "Looking for" it never set. */
export function togglePreset(preset: Preset, current: Filters): Filters {
  if (!isPresetActive(preset, current)) return applyPreset(preset, current)
  return preset.filters.sex === 'any' ? { ...DEFAULT_FILTERS, sex: current.sex } : DEFAULT_FILTERS
}
