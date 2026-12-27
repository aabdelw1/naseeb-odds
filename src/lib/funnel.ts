import type { EstimateLevel } from '../data/estimates'
import { AGE_MAX, AGE_MIN, HEIGHT_MAX, HEIGHT_MIN } from '../data/population'
import {
  ALL_ETHNICITIES,
  ALL_MARITAL_STATUSES,
  ALL_NATIVITIES,
  ALL_SECTS,
  DEFAULT_FILTERS,
  type Filters,
} from './filterOptions'
import { countMatching, totalPopulation } from './filters'
import { formatHeightRange, formatIncome } from './format'
import {
  CONVERT_LABELS,
  EDUCATION_LABELS,
  ETHNICITY_LABELS,
  MARITAL_LABELS,
  NATIVITY_LABELS,
  SECT_LABELS,
} from './filterLabels'

/**
 * The search as a funnel: what each filter cost, in the order it was applied.
 *
 * The crowd and the map both answer "how rare is this", and neither answers "which of my
 * filters did that". Those are different questions and the second one is often the more
 * useful: a search can lose nine tenths of its people to one unremarkable-looking toggle, and
 * nothing in the other two views says which toggle it was.
 *
 * Each bar is the share KEPT FROM THE ROW ABOVE, not the share of the whole population.
 * Drawn against the population every row after the first two would be a stub, and the thing
 * worth seeing - which single filter did the damage - would be invisible.
 */
export interface FunnelStep {
  key: string
  label: string
  /** How many remain with this filter and every filter above it applied. */
  count: number
  /** Share kept from the row above, 0 to 1. The first row is always 1. */
  kept: number
}

/** A filter that is switched on, and what it does to a set of filters. */
interface Candidate {
  key: string
  label: string
  apply: (onto: Filters) => Filters
}

function candidates(filters: Filters): Candidate[] {
  const list: Candidate[] = []
  const add = (key: string, label: string, apply: (onto: Filters) => Filters) =>
    list.push({ key, label, apply })

  // Basics, then Life, then Deen: the order the panel puts them in, which is the order
  // somebody actually built the search in.
  if (filters.sex !== 'any') {
    add('sex', filters.sex === 'male' ? 'Men' : 'Women', (onto) => ({ ...onto, sex: filters.sex }))
  }
  if (filters.ageMin !== AGE_MIN || filters.ageMax !== AGE_MAX) {
    const label =
      filters.ageMax >= AGE_MAX
        ? `Age ${filters.ageMin} and up`
        : filters.ageMin <= AGE_MIN
          ? `Age up to ${filters.ageMax}`
          : `Age ${filters.ageMin} to ${filters.ageMax}`
    add('age', label, (onto) => ({ ...onto, ageMin: filters.ageMin, ageMax: filters.ageMax }))
  }
  if (filters.ethnicities.length !== ALL_ETHNICITIES.length) {
    add('ethnicity', list2(filters.ethnicities.map((e) => ETHNICITY_LABELS[e])), (onto) => ({
      ...onto,
      ethnicities: filters.ethnicities,
    }))
  }
  if (filters.nativity.length !== ALL_NATIVITIES.length) {
    add('nativity', list2(filters.nativity.map((n) => NATIVITY_LABELS[n])), (onto) => ({
      ...onto,
      nativity: filters.nativity,
    }))
  }
  if (filters.marital.length !== ALL_MARITAL_STATUSES.length) {
    add('marital', list2(filters.marital.map((m) => MARITAL_LABELS[m])), (onto) => ({
      ...onto,
      marital: filters.marital,
    }))
  }
  if (filters.heightMin !== HEIGHT_MIN || filters.heightMax !== HEIGHT_MAX) {
    add(
      'height',
      formatHeightRange(filters.heightMin, filters.heightMax, HEIGHT_MIN, HEIGHT_MAX),
      (onto) => ({ ...onto, heightMin: filters.heightMin, heightMax: filters.heightMax }),
    )
  }
  if (filters.minEducation !== 'any') {
    add('education', EDUCATION_LABELS[filters.minEducation], (onto) => ({
      ...onto,
      minEducation: filters.minEducation,
    }))
  }
  if (filters.minIncome > 0) {
    add('income', `Earns ${formatIncome(filters.minIncome)}`, (onto) => ({
      ...onto,
      minIncome: filters.minIncome,
    }))
  }
  if (filters.ownsBusiness) {
    add('business', 'Runs their own business', (onto) => ({ ...onto, ownsBusiness: true }))
  }
  if (filters.willingToRelocate) {
    add('relocate', 'Willing to relocate', (onto) => ({ ...onto, willingToRelocate: true }))
  }
  if (filters.inShape) {
    add('fit', 'In shape', (onto) => ({ ...onto, inShape: true }))
  }
  if (filters.praysFiveDaily) {
    add('prays', 'Prays all five daily', (onto) => ({ ...onto, praysFiveDaily: true }))
  }
  if (filters.mosqueWeekly) {
    add('mosque', 'At the masjid weekly', (onto) => ({ ...onto, mosqueWeekly: true }))
  }
  if (filters.wearsHijab) {
    add('hijab', 'Wears hijab', (onto) => ({ ...onto, wearsHijab: true }))
  }
  if (filters.sects.length !== ALL_SECTS.length) {
    add('sect', list2(filters.sects.map((s) => SECT_LABELS[s])), (onto) => ({
      ...onto,
      sects: filters.sects,
    }))
  }
  if (filters.convert !== 'any') {
    add('convert', CONVERT_LABELS[filters.convert], (onto) => ({ ...onto, convert: filters.convert }))
  }
  return list
}

/** "Arab", "Arab and Desi", "Arab, Desi and 2 more" - a row label has one line to work in. */
function list2(labels: string[]): string {
  if (labels.length === 0) return 'Nobody'
  if (labels.length === 1) return labels[0]
  if (labels.length === 2) return `${labels[0]} and ${labels[1]}`
  return `${labels[0]}, ${labels[1]} and ${labels.length - 2} more`
}

export function funnelFor(filters: Filters, estimate: EstimateLevel): FunnelStep[] {
  const region = filters.region
  const start = totalPopulation(estimate, region)
  const steps: FunnelStep[] = [
    {
      key: 'all',
      label: region === 'bayArea' ? 'Muslims in the Bay Area' : 'Muslims in the US',
      count: start,
      kept: 1,
    },
  ]

  let applied: Filters = { ...DEFAULT_FILTERS, region }
  let previous = start
  for (const candidate of candidates(filters)) {
    applied = candidate.apply(applied)
    const count = countMatching(applied, estimate)
    steps.push({
      key: candidate.key,
      label: candidate.label,
      count,
      // A row that kept nobody kept nothing, and 0/0 is not a share.
      kept: previous === 0 ? 0 : Math.min(1, count / previous),
    })
    previous = count
  }
  return steps
}

/**
 * The row that cut hardest, which is the one worth saying out loud. Only ever a row that
 * actually cut something, and never the first, which cut nothing by definition.
 */
export function biggestCut(steps: FunnelStep[]): FunnelStep | null {
  let worst: FunnelStep | null = null
  for (const step of steps.slice(1)) {
    if (step.kept >= 1) continue
    if (!worst || step.kept < worst.kept) worst = step
  }
  return worst
}
