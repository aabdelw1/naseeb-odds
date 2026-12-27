import {
  CLUSTER_CORRELATION,
  GROUP_CORRELATION,
  PRACTISING_LIFT,
  RARITY_TRAITS,
  TABLE_STAKES_RATE,
  traitRate,
  VERDICTS,
  type RarityTrait,
  type TraitGroup,
} from '../data/rarity'
import { ADULT_AGE, AGE_MAX, AGE_MIN, HEIGHT_MAX, HEIGHT_MIN, type MaritalStatus } from '../data/population'
import { DEFAULT_ESTIMATE, type EstimateLevel } from '../data/estimates'
import { EDUCATION_LEVELS } from '../data/background'
import { countMatching, DEFAULT_FILTERS, type Filters, type MinEducation } from './filters'
import { countUsMen } from './usMenModel'

// "How rare am I": the same population model, pointed at the man filling in the form instead of
// at the people he's looking for.
//
// Two rules keep the answer meaningful rather than merely unusual.
//
// Everything that narrows the pool points the same way: taller, richer, more educated, and
// traits he either has or doesn't. Tick nothing and he is every man his age, which is the joke
// working. There are no negative traits, because "lives with his parents, doesn't train" would
// also leave few men standing, and announcing that as rare would read as a compliment.
//
// Things that merely differ set who he is compared against instead of counting towards rarity.
// Age does, and so does marital status: a divorced brother is measured against other divorced
// brothers, so the divorce neither helps him nor hurts him.
//
// What comes out is the share of his peers who clear every bar he set. That is honest but
// directionless, since three median claims already leave about one man in eight. The verdict
// line carries the meaning, so a perfectly ordinary brother is told so.

/** Half-width of the age band he is compared against, in years. */
export const PEER_AGE_SPAN = 3

/** Who he is measured against: every adult man, or only men his own age. */
export type CompareWith = 'all' | 'age'

/** Which population he is one of. */
export type Audience = 'muslim' | 'everyone'

export interface RarityProfile {
  age: number
  /** Muslim men, or every man in America. Deen plays no part in the second. */
  audience: Audience
  compareWith: CompareWith
  /** How hopeful the population figures are, as on the calculator. */
  estimate: EstimateLevel
  /** Inches; null to leave height out. */
  height: number | null
  minEducation: MinEducation
  /** Annual earnings; 0 leaves income out. */
  income: number
  /** Part of the comparison group, never of the rarity itself. Null compares with everyone. */
  marital: MaritalStatus | null
  praysFiveDaily: boolean
  mosqueWeekly: boolean
  /** Ids from RARITY_TRAITS. */
  traits: string[]
}

export interface RarityStep {
  label: string
  /** Men left after this step and every step before it. */
  count: number
}

export interface RarityResult {
  /** Men among his peers who clear every bar he set. Can be below 1. */
  count: number
  /** His comparison group: men his age, and his marital status if he gave one. */
  peers: number
  /** The share of peers who clear every bar, 0 to 1. */
  share: number
  /** The complement, for "rarer than 99.9% of brothers your age". */
  rarerThan: number
  /** True when he claimed nothing, so the answer is "you and everyone else". */
  claimedNothing: boolean
  /** True when the model runs out of men entirely. */
  aloneInTheCountry: boolean
  /** What this amounts to, so an ordinary result doesn't read as a compliment. */
  verdict: string
  /** How the pool narrowed, in order, for showing the working. */
  steps: RarityStep[]
}

export const EMPTY_PROFILE: RarityProfile = {
  age: 27,
  audience: 'muslim',
  compareWith: 'all',
  estimate: DEFAULT_ESTIMATE,
  height: null,
  minEducation: 'any',
  income: 0,
  marital: null,
  praysFiveDaily: false,
  mosqueWeekly: false,
  traits: [],
}

const TRAITS_BY_ID = new Map(RARITY_TRAITS.map((trait) => [trait.id, trait]))

export function computeRarity(profile: RarityProfile): RarityResult {
  const age = clamp(Math.round(profile.age), AGE_MIN, AGE_MAX)
  // The comparison group. Neither age nor marital status makes him rare; they only decide who
  // "men like you" means. Comparing with every adult man answers "how many are out there",
  // which is what the page promises; comparing with his own age is the fairer ranking, since a
  // man of 24 hasn't had the years to earn or buy anything yet. Either way his own age still
  // sets his trait rates, so owning a home young counts for more.
  const ageBand =
    profile.compareWith === 'age'
      ? { ageMin: Math.max(AGE_MIN, age - PEER_AGE_SPAN), ageMax: Math.min(AGE_MAX, age + PEER_AGE_SPAN) }
      : { ageMin: ADULT_AGE, ageMax: AGE_MAX }
  const peerFilters: Filters = {
    ...DEFAULT_FILTERS,
    sex: 'male',
    ...ageBand,
    ...(profile.marital ? { marital: [profile.marital] } : {}),
  }
  const count = counterFor(profile)
  const peers = count(peerFilters)

  const steps: RarityStep[] = []
  let filters = peerFilters
  const narrow = (label: string, change: Partial<Filters>) => {
    filters = { ...filters, ...change }
    steps.push({ label, count: count(filters) })
  }

  // Only ever upward: each of these means "at least this", so a modest answer barely narrows.
  if (profile.height !== null && profile.height > HEIGHT_MIN) {
    narrow(`${formatFeet(profile.height)} or taller`, { heightMin: clamp(profile.height, HEIGHT_MIN, HEIGHT_MAX) })
  }
  if (profile.minEducation !== 'any') {
    narrow(educationLabel(profile.minEducation), { minEducation: profile.minEducation })
  }
  if (profile.income > 0) narrow(`Earns $${Math.round(profile.income / 1000)}k+`, { minIncome: profile.income })
  if (profile.audience === 'muslim') {
    if (profile.praysFiveDaily) narrow('Prays all five daily', { praysFiveDaily: true })
    if (profile.mosqueWeekly) narrow('At the masjid weekly', { mosqueWeekly: true })
  }

  let standing = steps.length > 0 ? steps[steps.length - 1].count : peers
  for (const { label, factor } of traitFactors(profile, age)) {
    standing *= factor
    steps.push({ label, count: standing })
  }

  const share = peers === 0 ? 0 : standing / peers
  const claimedNothing = steps.length === 0
  return {
    count: standing,
    peers,
    share,
    rarerThan: Math.max(0, 1 - share),
    claimedNothing,
    aloneInTheCountry: standing < 1,
    verdict: verdictFor(share, claimedNothing),
    steps,
  }
}

/** Counts the population he belongs to, with the page's "or taller, or more" meaning. */
function counterFor(profile: RarityProfile): (filters: Filters) => number {
  if (profile.audience === 'muslim') return (filters) => countMatching(filters, profile.estimate)
  return (filters) =>
    countUsMen({
      ageMin: filters.ageMin,
      ageMax: filters.ageMax,
      heightMin: filters.heightMin > HEIGHT_MIN ? filters.heightMin : null,
      minEducationRank: EDUCATION_LEVELS.indexOf(filters.minEducation as never),
      minIncome: filters.minIncome,
      marital: filters.marital.length === 1 ? filters.marital[0] : null,
    })
}

/**
 * What each chosen trait costs him, in order, so the page can show the pool shrinking trait by
 * trait. Traits that are nearly the same fact barely cost anything the second time: a man who
 * squats 315 almost certainly benches 225. Traits sharing a group overlap mildly, and traits
 * marked independent, like keeping his hair, multiply in flat.
 */
function traitFactors(profile: RarityProfile, age: number): { label: string; factor: number }[] {
  // One running share per group, not per cluster: a man who trains four days a week has already
  // told us a lot about his bench, even though training and lifting sit in different clusters.
  // Folding only within a cluster charged him the full standalone rate for the bench, which is
  // the whole thing this is meant to avoid.
  const running = new Map<TraitGroup, number>()
  const clustersSeen = new Map<TraitGroup, Set<string>>()

  return countedTraits(profile).map((trait) => {
    // Practice travels together, so a man who prays all five is likelier to have the rest.
    const lift = trait.group === 'deen' && profile.praysFiveDaily ? PRACTISING_LIFT : 1
    const rate = Math.min(
      0.98,
      traitRate(trait, age, profile.income, profile.minEducation, profile.audience === 'everyone') * lift,
    )
    // Something most men already have says nothing about him, so it costs nothing and is kept
    // out of the running pool as well.
    if (rate >= TABLE_STAKES_RATE) return { label: trait.label, factor: 1 }
    if (trait.independent) return { label: trait.label, factor: rate }

    const seen = clustersSeen.get(trait.group) ?? new Set<string>()
    // Nearly the same fact as something he already claimed, or merely the same walk of life?
    const sameFact = trait.cluster !== undefined && seen.has(trait.cluster)
    const correlation = sameFact
      ? (CLUSTER_CORRELATION[trait.cluster as string] ?? GROUP_CORRELATION[trait.group])
      : GROUP_CORRELATION[trait.group]

    const before = running.get(trait.group)
    const after = before === undefined ? rate : overlap(before, rate, correlation)
    running.set(trait.group, after)
    if (trait.cluster) seen.add(trait.cluster)
    clustersSeen.set(trait.group, seen)
    return { label: trait.label, factor: before === undefined ? after : after / before }
  })
}


/** The chosen traits, in listed order, dropping any a stronger pick already covers. */
function countedTraits(profile: RarityProfile): RarityTrait[] {
  const chosen = profile.traits
    .map((id) => TRAITS_BY_ID.get(id))
    .filter((trait): trait is RarityTrait => trait !== undefined)
  // A hafiz needn't also be counted for ten juz.
  const covered = new Set(chosen.flatMap((trait) => trait.implies ?? []))
  return chosen
    .filter((trait) => profile.audience === 'muslim' || trait.group !== 'deen')
    .filter((trait) => !covered.has(trait.id))
    .sort((a, b) => RARITY_TRAITS.indexOf(a) - RARITY_TRAITS.indexOf(b))
}

/** Two rates combined part way between independent and as overlapping as the rates allow. */
function overlap(a: number, b: number, correlation: number): number {
  const independent = a * b
  return independent + correlation * (Math.min(a, b) - independent)
}

function verdictFor(share: number, claimedNothing: boolean): string {
  if (claimedNothing) return VERDICTS[VERDICTS.length - 1].label
  return VERDICTS.find((verdict) => share < verdict.below)?.label ?? VERDICTS[VERDICTS.length - 1].label
}

/** A rarity as a percentage, with just enough decimals to stay short of 100%. */
export function formatRarity(share: number): string {
  const percent = share * 100
  for (let decimals = 1; decimals <= 4; decimals++) {
    const rounded = percent.toFixed(decimals)
    if (Number(rounded) < 100) return `${rounded}%`
  }
  return '99.9999%'
}

/** The share clearing every bar, as "1 in N", which reads better than a row of zeros. */
export function formatOneIn(share: number): string {
  if (share <= 0) return 'fewer than 1 in a million'
  const one = Math.round(1 / share)
  return `1 in ${one.toLocaleString('en-US')}`
}

function educationLabel(level: MinEducation): string {
  const labels: Record<MinEducation, string> = {
    any: 'Any education',
    highSchool: 'Finished high school',
    someCollege: 'Some college',
    bachelors: "Bachelor's degree",
    graduate: 'Graduate degree',
  }
  return labels[level]
}

export function formatFeet(inches: number): string {
  return `${Math.floor(inches / 12)}'${inches % 12}"`
}

function clamp(value: number, low: number, high: number): number {
  return Math.min(high, Math.max(low, value))
}
