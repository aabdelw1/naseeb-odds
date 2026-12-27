import { ADULT_AGE, AGE_MAX, AGE_MIN, HEIGHT_MAX, HEIGHT_MIN, type MaritalStatus } from '../data/population'
import { ETHNICITY_LABELS, NATIVITY_LABELS, SECT_LABELS } from './filterLabels'
import {
  ALL_ETHNICITIES,
  ALL_MARITAL_STATUSES,
  ALL_NATIVITIES,
  ALL_SECTS,
  type Filters,
  type MinEducation,
  type SexFilter,
} from './filterOptions'
import { impliesAdults } from './filters'
import { agedLabel, formatHeight, formatIncome } from './format'

/**
 * The search in words that stand on their own.
 *
 * On the page a filter's value sits beside its control, so "5'10"+" is plainly a height and
 * "Other" is plainly an ethnicity. On a shared picture there is no control beside it, and the
 * person reading may never have seen the site, so each phrase has to carry its own meaning.
 */

/** What to call the people a search is drawn from. `short` is for the phone count bar. */
export const GROUP: Record<SexFilter, { full: string; short: string }> = {
  any: { full: 'Muslims', short: 'Muslims' },
  male: { full: 'Muslim men', short: 'men' },
  female: { full: 'Muslim women', short: 'women' },
}

export function placeName(filters: Filters): string {
  return filters.region === 'bayArea' ? 'the Bay Area' : 'the US'
}

/** The line under the number, naming who was counted: "Muslim women in the US, aged 22–30". */
export function whoWasCounted(filters: Filters): string {
  const from = impliesAdults(filters) ? Math.max(filters.ageMin, ADULT_AGE) : filters.ageMin
  return `${GROUP[filters.sex].full} in ${placeName(filters)}${agedLabel(from, filters.ageMax, AGE_MIN, AGE_MAX)}`
}

/** No commas inside a phrase: they are joined into lists, where "Divorced, no kids" reads as two. */
const MARITAL_WORDS: Record<MaritalStatus, string> = {
  neverMarried: 'Never married',
  divorcedNoKids: 'Divorced without kids',
  divorcedWithKids: 'Divorced with kids',
  widowed: 'Widowed',
  married: 'Married',
}

const EDUCATION_WORDS: Record<Exclude<MinEducation, 'any'>, string> = {
  highSchool: 'Finished high school',
  someCollege: 'At least some college',
  bachelors: "Bachelor's or higher",
  graduate: 'Grad degree',
}

/**
 * Every filter that is on, one phrase each, in the panel's order. Sex, place and age are left
 * out because whoWasCounted already says them.
 */
export function filterWords(filters: Filters): string[] {
  const words: string[] = []
  if (filters.ethnicities.length !== ALL_ETHNICITIES.length) {
    words.push(either(filters.ethnicities.map((e) => ETHNICITY_LABELS[e]), 'ethnicity'))
  }
  if (filters.nativity.length !== ALL_NATIVITIES.length) {
    words.push(either(filters.nativity.map((n) => NATIVITY_LABELS[n]), 'generation'))
  }
  if (filters.marital.length !== ALL_MARITAL_STATUSES.length) {
    words.push(either(filters.marital.map((m) => MARITAL_WORDS[m]), 'marital status'))
  }
  if (filters.heightMin !== HEIGHT_MIN || filters.heightMax !== HEIGHT_MAX) {
    words.push(heightWords(filters.heightMin, filters.heightMax))
  }
  if (filters.minEducation !== 'any') words.push(EDUCATION_WORDS[filters.minEducation])
  if (filters.minIncome > 0) words.push(`Earns ${formatIncome(filters.minIncome)}`)
  if (filters.ownsBusiness) words.push('Runs their own business')
  if (filters.willingToRelocate) words.push('Willing to relocate')
  if (filters.inShape) words.push('In shape')
  if (filters.praysFiveDaily) words.push('Prays all five daily')
  if (filters.mosqueWeekly) words.push('At the masjid weekly')
  // The filter leaves brothers alone, so with both in the search the card can't say it of everyone.
  if (filters.wearsHijab && filters.sex !== 'male') {
    words.push(filters.sex === 'any' ? 'Sisters wear hijab' : 'Wears hijab')
  }
  if (filters.sects.length !== ALL_SECTS.length) {
    words.push(either(filters.sects.map((s) => SECT_LABELS[s]), 'sect'))
  }
  if (filters.convert !== 'any') words.push(filters.convert === 'convert' ? 'Convert' : 'Born Muslim')
  return words
}

/** "Arab", "Arab or Desi", "Arab, Black or Desi". `what` names the list when a value can't. */
function either(labels: string[], what: string): string {
  if (labels.length === 0) return `No ${what} picked`
  const named = labels.map((label, i) => {
    // "Other" means nothing without its control beside it.
    if (label === 'Other') return labels.length === 1 ? `Other ${what}` : `other ${what}`
    // Only ordinary words drop their capital mid-list; "Desi" and "2nd gen" keep theirs.
    return i > 0 && LOWERED.has(label) ? label.toLowerCase() : label
  })
  if (named.length === 1) return named[0]
  return `${named.slice(0, -1).join(', ')} or ${named[named.length - 1]}`
}

const LOWERED = new Set<string>(Object.values(MARITAL_WORDS))

function heightWords(min: number, max: number): string {
  if (min <= HEIGHT_MIN) return `${formatHeight(max)} or shorter`
  if (max >= HEIGHT_MAX) return `${formatHeight(min)} or taller`
  if (min === max) return `${formatHeight(min)} tall`
  return `${formatHeight(min)} to ${formatHeight(max)}`
}
