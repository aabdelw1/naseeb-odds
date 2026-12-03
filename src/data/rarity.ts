// Traits for "How rare am I", beyond the ones the population model already carries.
//
// THESE RATES ARE ESTIMATES. A few have real anchors, named below; the rest are reasoned
// guesses about American Muslim men, because nobody surveys how many brothers can bench 225 or
// have finished a hifz. They are good enough for a joke calculator and nothing else. The page
// keeps a straight face about it; the FAQ and README say so plainly.
//
// Every rate is the share of ADULT MUSLIM MEN in the US with the trait. Three things stop the
// numbers going silly when traits are stacked:
//
//   clusters      Traits that are nearly the same thing. Squatting 315 and benching 225 are one
//                 fact about a man, not two, so the second costs him almost nothing.
//   byAge         Owning a home at 24 is rare; at 50 it is ordinary. Same trait, different odds.
//   givenIncome   A man already earning $250k owning a home is expected, not impressive.
//   givenEducation  Likewise for school: most men earning a doctor's wage are the doctors.

import { EDUCATION_STEPS, type MinEducation } from '../lib/filterOptions'

export type TraitGroup = 'deen' | 'body' | 'money' | 'life'

export interface RarityTrait {
  id: string
  label: string
  group: TraitGroup
  /** Share of adult Muslim men, 0 to 1, before any condition below applies. */
  rate: number
  /** Traits that are nearly the same fact; the last matching entry wins. */
  cluster?: string
  /** Rate by age: the last entry whose `from` he has reached wins. */
  byAge?: { from: number; rate: number }[]
  /** Rate once he already earns this much; the highest threshold he clears wins. */
  givenIncome?: { atLeast: number; rate: number }[]
  /** Rate once he already has this much education; the highest he clears wins. */
  givenEducation?: { atLeast: MinEducation; rate: number }[]
  /** Rate among all American men, when it differs sharply from the Muslim one. */
  generalRate?: number
  /** Traits this one makes redundant, so they aren't counted twice. */
  implies?: string[]
  /** True when nothing else here predicts it, so it multiplies in flat. */
  independent?: boolean
  /** Where the number comes from, and how much of a guess it is. */
  basis: string
}

/**
 * A trait this common doesn't make anyone rare: it is what the typical man already has, so it
 * costs nothing. Without this, ticking "speaks 2+ languages" (70% of Muslim men) still cut the
 * pool by a third, and five ordinary traits added up to "rarer than 91%", which is nonsense.
 * Rarity is meant to measure the distance above a typical man, not the size of an intersection.
 */
export const TABLE_STAKES_RATE = 0.5

/** How strongly the traits inside one cluster overlap, from 0 (unrelated) to 1. */
export const CLUSTER_CORRELATION: Record<string, number> = {
  lifting: 0.88, // benching, squatting and deadlifting are one fact about a man
  physique: 0.7, // training often and being lean
  athletic: 0.5, // running and having played a sport
  hifz: 0.75, // memorisation and the Arabic behind it
  scholarship: 0.6, // seminary, teaching, volunteering at the masjid
  wealth: 0.6, // owning a home, no debt, owning the car
  reading: 0.65, // reading books and reading daily
  languages: 0.6,
}

/**
 * Overlap between traits in the same group that aren't in the same cluster. Fitness is one
 * habit, so a man who trains four days a week is far likelier to bench 225 than a man off the
 * street; deen and money travel together nearly as much. Reading, languages and an instrument
 * have much less to do with each other.
 */
export const GROUP_CORRELATION: Record<TraitGroup, number> = {
  body: 0.65,
  deen: 0.55,
  money: 0.5,
  life: 0.25,
}

/**
 * How much likelier a deen trait is for a man who already prays all five. Assumed: Pew shows
 * practice travels together, but not by how much for things like hifz.
 */
export const PRACTISING_LIFT = 1.8

export const RARITY_TRAITS: RarityTrait[] = [
  // ----- Deen. Anchored on Pew 2017: 39% of Muslim men pray all five daily, 48% attend weekly.
  {
    id: 'praysFajr',
    label: 'Prays Fajr',
    group: 'deen',
    rate: 0.55,
    basis: 'Estimated. Wider than praying all five (39% of men, Pew 2017): many who miss a prayer still make Fajr.',
  },
  {
    id: 'readsQuranDaily',
    label: 'Reads Quran daily',
    group: 'deen',
    rate: 0.2,
    cluster: 'scholarship',
    basis: 'Estimated. Pew finds a minority read scripture daily.',
  },
  {
    id: 'volunteers',
    label: 'Volunteers regularly',
    group: 'deen',
    rate: 0.22,
    cluster: 'scholarship',
    basis: 'Estimated. ISPU finds American Muslims volunteer at about the national rate; this counts the regulars.',
  },
  {
    id: 'arabicFluent',
    label: 'Fluent in Arabic',
    group: 'deen',
    rate: 0.18,
    cluster: 'hifz',
    basis: 'Estimated. Arabs are about 23% of US Muslims, not all fluent, plus non-Arabs who learned it properly.',
  },
  {
    id: 'hajj',
    label: 'Been for Hajj',
    group: 'deen',
    rate: 0.15,
    byAge: [
      { from: 18, rate: 0.05 },
      { from: 30, rate: 0.12 },
      { from: 45, rate: 0.26 },
      { from: 60, rate: 0.4 },
    ],
    basis: 'Estimated from the US Hajj quota (roughly 20,000 places a year) over a lifetime; older men have had more chances.',
  },
  {
    id: 'islamicCourse',
    label: 'Finished a seminary or Islamic course',
    group: 'deen',
    rate: 0.12,
    cluster: 'scholarship',
    basis: 'Estimated from the reach of weekend institutes and full-time seminaries.',
  },
  {
    id: 'tenJuz',
    label: 'Memorized 10+ juz',
    group: 'deen',
    rate: 0.06,
    cluster: 'hifz',
    basis: 'Estimated. No survey counts partial hifz.',
  },
  {
    id: 'hafiz',
    label: 'Hafiz: the whole Quran',
    group: 'deen',
    rate: 0.02,
    cluster: 'hifz',
    implies: ['tenJuz'],
    basis: 'Estimated. Hifz programs have grown, but completion stays rare.',
  },

  // ----- Body. CDC NHIS: about 35% of US men do muscle-strengthening twice a week or more.
  // Published figures for single lifts are hopeless, from 1% of all men to 39% of app users, so
  // these chain the CDC rate with a guess at the share of trainers who hit each number.
  {
    id: 'playedSport',
    label: 'Played a sport',
    group: 'body',
    rate: 0.45,
    cluster: 'athletic',
    basis: 'Estimated. School or club level, at some point.',
  },
  {
    id: 'trains4x',
    label: 'Trains 4+ days a week',
    group: 'body',
    rate: 0.15,
    cluster: 'physique',
    basis: 'Estimated from CDC: 35% of men train twice a week, far fewer at four.',
  },
  {
    id: 'sub7Mile',
    label: 'Runs a sub-7-minute mile',
    group: 'body',
    rate: 0.15,
    cluster: 'athletic',
    byAge: [
      { from: 18, rate: 0.2 },
      { from: 35, rate: 0.12 },
      { from: 50, rate: 0.06 },
    ],
    basis: 'Estimated, and harder with age.',
  },
  {
    id: 'lean',
    label: 'Visibly lean (abs)',
    group: 'body',
    rate: 0.12,
    cluster: 'physique',
    byAge: [
      { from: 18, rate: 0.16 },
      { from: 35, rate: 0.09 },
      { from: 50, rate: 0.05 },
    ],
    basis: 'Estimated, and harder with age.',
  },
  {
    id: 'bench225',
    label: 'Benches 225',
    group: 'body',
    rate: 0.05,
    cluster: 'lifting',
    basis: 'Estimated: the CDC training rate times a guess at the share who get there. Published figures run from 1% to 39%, all self-selected.',
  },
  {
    id: 'squat315',
    label: 'Squats 315',
    group: 'body',
    rate: 0.035,
    cluster: 'lifting',
    basis: 'Estimated, as for the bench.',
  },
  {
    id: 'deadlift405',
    label: 'Deadlifts 405',
    group: 'body',
    rate: 0.03,
    cluster: 'lifting',
    basis: 'Estimated, as for the bench.',
  },
  {
    id: 'fullHair',
    label: 'Still has all his hair',
    group: 'body',
    rate: 0.55,
    independent: true,
    byAge: [
      { from: 18, rate: 0.88 },
      { from: 30, rate: 0.62 },
      { from: 40, rate: 0.42 },
      { from: 50, rate: 0.28 },
    ],
    basis: 'Estimated from the usual pattern of male hair loss by decade. Nothing else here predicts it.',
  },

  // ----- Money and career.
  {
    id: 'ownPlace',
    label: 'Has his own place',
    group: 'money',
    rate: 0.55,
    cluster: 'wealth',
    byAge: [
      { from: 18, rate: 0.15 },
      { from: 25, rate: 0.52 },
      { from: 30, rate: 0.78 },
      { from: 40, rate: 0.88 },
    ],
    basis: 'Estimated. Not living with parents, which is mostly a question of age.',
  },
  {
    id: 'ownsCar',
    label: 'Owns his car outright',
    group: 'money',
    rate: 0.35,
    cluster: 'wealth',
    byAge: [
      { from: 18, rate: 0.2 },
      { from: 30, rate: 0.38 },
      { from: 45, rate: 0.5 },
    ],
    basis: 'Estimated.',
  },
  {
    id: 'debtFree',
    label: 'No debt at all',
    group: 'money',
    rate: 0.35,
    cluster: 'wealth',
    byAge: [
      { from: 18, rate: 0.24 },
      { from: 30, rate: 0.33 },
      { from: 45, rate: 0.48 },
    ],
    givenIncome: [{ atLeast: 150_000, rate: 0.5 }],
    basis: 'Estimated. No student loans, no car note, nothing on a card.',
  },
  {
    id: 'ownsHome',
    label: 'Owns his home',
    group: 'money',
    rate: 0.4,
    cluster: 'wealth',
    implies: ['ownPlace'],
    byAge: [
      { from: 18, rate: 0.04 },
      { from: 25, rate: 0.16 },
      { from: 30, rate: 0.37 },
      { from: 40, rate: 0.58 },
      { from: 55, rate: 0.7 },
    ],
    givenIncome: [
      { atLeast: 150_000, rate: 0.66 },
      { atLeast: 250_000, rate: 0.78 },
    ],
    basis: 'Estimated from US homeownership (about 65% of households, far lower under 35) for a young population. A high earner owning a home is expected, not remarkable.',
  },
  {
    id: 'ownsBusiness',
    label: 'Runs his own business',
    group: 'money',
    rate: 0.14,
    generalRate: 0.11,
    byAge: [
      { from: 18, rate: 0.05 },
      { from: 30, rate: 0.15 },
      { from: 45, rate: 0.21 },
    ],
    givenIncome: [
      { atLeast: 150_000, rate: 0.22 },
      { atLeast: 250_000, rate: 0.35 },
    ],
    basis:
      'BLS Spotlight on Statistics (2015 data, ages 25+): 7.0% of workers are unincorporated ' +
      'self-employed and 4.2% own an incorporated business, about 11% together, and the rate ' +
      'climbs with age. The Muslim rate is set above that because the population is ' +
      'immigrant-heavy: immigrants are 18% of US business owners but 28% of "Main Street" ' +
      'retail and food businesses (Fiscal Policy Institute), and in Nashville they are 29% of ' +
      'Main Street owners and about 30% likelier than the US-born to run a business at all. ' +
      'Deliberately no givenEducation step: the unincorporated rate is U-shaped in schooling ' +
      '(10.0% below high school, 6.2% bachelor\'s, 5.2% master\'s, 9.1% professional degree), ' +
      'so a minimum-education input cannot predict it in one direction. Income can, because ' +
      'most men earning this much from a business are the ones who own it.',
  },
  {
    id: 'prestigeJob',
    label: 'Doctor, lawyer or big-tech engineer',
    group: 'money',
    rate: 0.1,
    givenIncome: [
      { atLeast: 100_000, rate: 0.4 },
      { atLeast: 150_000, rate: 0.55 },
      { atLeast: 250_000, rate: 0.72 },
    ],
    givenEducation: [
      { atLeast: 'bachelors', rate: 0.2 },
      { atLeast: 'graduate', rate: 0.42 },
    ],
    basis: 'Estimated. American Muslims are over-represented in medicine and engineering. Most men earning this much are in one of these jobs, and a doctor or lawyer has the degree by definition, so saying both is one fact, not two.',
  },

  // ----- Life. The immigrant-heavy population makes a second language ordinary, not rare.
  {
    id: 'twoLanguages',
    label: 'Speaks 2+ languages',
    group: 'life',
    rate: 0.7,
    generalRate: 0.22,
    cluster: 'languages',
    basis: 'Estimated. Most US Muslim adults are immigrants or their children, so it is ordinary among them and uncommon among Americans at large.',
  },
  {
    id: 'threeLanguages',
    label: 'Speaks 3+ languages',
    group: 'life',
    rate: 0.25,
    generalRate: 0.06,
    cluster: 'languages',
    implies: ['twoLanguages'],
    basis: 'Estimated, and much rarer outside the Muslim population.',
  },
  {
    id: 'readsBooks',
    label: 'Reads 12+ books a year',
    group: 'life',
    rate: 0.25,
    cluster: 'reading',
    givenEducation: [{ atLeast: 'bachelors', rate: 0.33 }, { atLeast: 'graduate', rate: 0.4 }],
    basis: 'Estimated. Gallup has the American average falling to about a dozen books a year, with a median of five, so a dozen puts him in the upper quarter.',
  },
  {
    id: 'readsDaily',
    label: 'Reads every day',
    group: 'life',
    rate: 0.15,
    cluster: 'reading',
    givenEducation: [{ atLeast: 'bachelors', rate: 0.2 }, { atLeast: 'graduate', rate: 0.26 }],
    basis: 'Estimated, and falling: reading time has dropped steadily in the American Time Use Survey.',
  },
  {
    id: 'cooks',
    label: 'Actually cooks',
    group: 'life',
    rate: 0.35,
    basis: 'Estimated. Real meals, not eggs.',
  },
  {
    id: 'instrument',
    label: 'Plays an instrument',
    group: 'life',
    rate: 0.15,
    basis: 'Estimated.',
  },
  {
    id: 'tenCountries',
    label: 'Been to 10+ countries',
    group: 'life',
    rate: 0.15,
    byAge: [
      { from: 18, rate: 0.08 },
      { from: 30, rate: 0.16 },
      { from: 45, rate: 0.22 },
    ],
    givenIncome: [{ atLeast: 150_000, rate: 0.35 }],
    basis: 'Estimated. Travel takes money and years.',
  },
]

export const TRAIT_GROUPS: { id: TraitGroup; label: string }[] = [
  { id: 'deen', label: 'Deen' },
  { id: 'body', label: 'Body' },
  { id: 'money', label: 'Money' },
  { id: 'life', label: 'Life' },
]

/**
 * What a result actually amounts to, since the share on its own is directionless: three
 * perfectly ordinary claims already leave about one man in eight, and calling that rare would
 * flatter him. The first band he falls under wins.
 */
export const VERDICTS: { below: number; label: string }[] = [
  { below: 0.000_02, label: 'There is nobody else, akhi' },
  { below: 0.000_5, label: 'Certified unicorn' },
  { below: 0.005, label: 'Genuinely rare' },
  { below: 0.03, label: 'Top of the pile' },
  { below: 0.12, label: 'Above average' },
  { below: 0.35, label: 'Pretty normal, akhi' },
  { below: Infinity, label: 'You and everyone else' },
]

/** The rate for a trait, given his age and what he has already told us about himself. */
export function traitRate(
  trait: RarityTrait,
  age: number,
  income: number,
  education: MinEducation = 'any',
  general = false,
): number {
  // A general rate shifts the whole age curve instead of replacing the base rate, so one trait
  // can carry both a national level and an age shape. Replacing it meant `byAge` silently
  // overrode `generalRate` on any trait that had both, leaving the national figure unused.
  const level = general && trait.generalRate !== undefined ? trait.generalRate / trait.rate : 1
  let rate = trait.rate * level
  for (const band of trait.byAge ?? []) if (age >= band.from) rate = band.rate * level
  // What he has already said only ever makes these likelier, so take whichever is higher
  // rather than replacing. A doctor on $250k is one fact about him, not two. These are not
  // scaled by `level`: conditioning on a high income washes out the difference between
  // populations, since most men earning it that way are in the same position either way.
  for (const step of trait.givenIncome ?? []) if (income >= step.atLeast) rate = Math.max(rate, step.rate)
  const reached = EDUCATION_STEPS.indexOf(education)
  for (const step of trait.givenEducation ?? []) {
    if (reached >= EDUCATION_STEPS.indexOf(step.atLeast)) rate = Math.max(rate, step.rate)
  }
  return rate
}
