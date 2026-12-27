// Being in shape, which here means one measurable thing: not obese, a BMI under 30.
//
// "In shape" is a matter of taste and nobody surveys it. Obesity is measured, with scales and a
// tape rather than by asking, so that is the line the filter draws. It is a low bar on purpose:
// someone overweight but not obese passes, and so does someone who never exercises.
//
// No survey measures it for American Muslims, so each cell takes the figure for Americans of its
// own background, sex, age, schooling and earnings. The rates are published; carrying them over
// to Muslims is the assumption.
//
// Sources, all NHANES (measured) unless they say otherwise:
//   Background   2017-18, https://www.cdc.gov/nchs/products/databriefs/db360.htm
//   Age          2021-23, https://www.cdc.gov/nchs/products/databriefs/db508.htm
//   School and   2011-14, by race and sex,
//   income       https://www.cdc.gov/mmwr/volumes/66/wr/mm6650a1.htm
//   Immigrants   NHIS odds against the US-born, applied to the NHANES rates because NHIS asks
//                people their weight and they shave it.
//                Middle East and Arab: https://pmc.ncbi.nlm.nih.gov/articles/PMC10703351
//                African: https://pmc.ncbi.nlm.nih.gov/articles/PMC4544602
//                Indian: https://pmc.ncbi.nlm.nih.gov/articles/PMC4045452
//
// Where the evidence goes against intuition, the evidence wins:
//   Generation   The children of immigrants are heavier than their parents, not lighter. South
//                Asian Americans go from a mean BMI of 26.1 to 27.6 between the first generation
//                and the second (https://pmc.ncbi.nlm.nih.gov/articles/PMC8642640). What the
//                second generation has going for it is being young and holding degrees.
//   Income       It helps white and Asian women a lot, and men and Black women hardly at all.
//
// Probably a little kind to Desi Muslims: among South Asian Americans, Muslims have a higher mean
// BMI than Hindus, 26.7 against 25.8 (https://escholarship.org/uc/item/3dk7p81x), but no survey
// turns that into an obesity rate.

import type { Birthplace, EducationLevel } from './background'
import type { Ethnicity, Sex } from './population'

type BySex = Record<Sex, number>

/** The groups CDC reports by. */
export type SurveyGroup = 'white' | 'black' | 'asian' | 'hispanic'

/** Whose figures each background borrows. The same pairings as height, in population.ts. */
export const SURVEY_GROUP: Record<Ethnicity, Record<Birthplace, SurveyGroup>> = {
  arab: { immigrant: 'white', usBorn: 'white' },
  black: { immigrant: 'black', usBorn: 'black' },
  desi: { immigrant: 'asian', usBorn: 'asian' },
  white: { immigrant: 'white', usBorn: 'white' },
  other: { immigrant: 'asian', usBorn: 'hispanic' },
}

/** Share of adults who are obese, by background. */
export const OBESITY_RATE: Record<Ethnicity, Record<Birthplace, BySex>> = {
  arab: {
    // Odds 0.81 times those of US-born white adults. Published for both sexes together.
    immigrant: { male: 0.396, female: 0.349 },
    // No figure of their own; NHANES counts them as white.
    usBorn: { male: 0.447, female: 0.398 },
  },
  black: {
    // African-born against US-born: odds 0.30 for men, 0.52 for women.
    immigrant: { male: 0.174, female: 0.408 },
    usBorn: { male: 0.411, female: 0.569 },
  },
  desi: {
    // Non-Hispanic Asian. US-born Indians have 1.11 times the odds of immigrants.
    immigrant: { male: 0.175, female: 0.172 },
    usBorn: { male: 0.191, female: 0.187 },
  },
  white: {
    // Mostly Iranian, Afghan and Turkish: odds 0.70 times those of US-born white adults.
    immigrant: { male: 0.361, female: 0.316 },
    usBorn: { male: 0.447, female: 0.398 },
  },
  other: {
    immigrant: { male: 0.175, female: 0.172 },
    usBorn: { male: 0.457, female: 0.437 },
  },
}

/** Obesity among all US adults, which the age rates below are read against. */
export const OBESITY_OVERALL: BySex = { male: 0.392, female: 0.413 }

/**
 * By age. The first bracket is published for 20-39 and stands in for 18 and 19 too; 18-25 on its
 * own is close to it, at 32.6% (https://pmc.ncbi.nlm.nih.gov/articles/PMC8611474).
 */
export const OBESITY_BY_AGE: ({ minAge: number } & BySex)[] = [
  { minAge: 18, male: 0.343, female: 0.368 },
  { minAge: 40, male: 0.454, female: 0.474 },
  { minAge: 60, male: 0.38, female: 0.396 },
]

export type Schooling = 'highSchoolOrLess' | 'someCollege' | 'degree'

export const SCHOOLING: Record<EducationLevel, Schooling> = {
  lessThanHighSchool: 'highSchoolOrLess',
  highSchool: 'highSchoolOrLess',
  someCollege: 'someCollege',
  bachelors: 'degree',
  graduate: 'degree',
}

/** One group's obesity in 2011-14: everyone, by schooling, and in households above 350% of poverty. */
interface Gradient extends Record<Schooling, number> {
  all: number
  highIncome: number
}

/** Only the gaps between these are used, never the levels, which have risen since. */
export const OBESITY_GRADIENT: Record<SurveyGroup, Record<Sex, Gradient>> = {
  white: {
    male: { all: 0.336, highSchoolOrLess: 0.341, someCollege: 0.399, degree: 0.281, highIncome: 0.329 },
    female: { all: 0.355, highSchoolOrLess: 0.433, someCollege: 0.389, degree: 0.27, highIncome: 0.279 },
  },
  black: {
    male: { all: 0.375, highSchoolOrLess: 0.36, someCollege: 0.382, degree: 0.404, highIncome: 0.427 },
    female: { all: 0.569, highSchoolOrLess: 0.579, someCollege: 0.588, degree: 0.521, highIncome: 0.567 },
  },
  asian: {
    male: { all: 0.112, highSchoolOrLess: 0.11, someCollege: 0.103, degree: 0.11, highIncome: 0.118 },
    female: { all: 0.119, highSchoolOrLess: 0.114, someCollege: 0.133, degree: 0.113, highIncome: 0.097 },
  },
  hispanic: {
    male: { all: 0.39, highSchoolOrLess: 0.377, someCollege: 0.429, degree: 0.385, highIncome: 0.356 },
    female: { all: 0.457, highSchoolOrLess: 0.496, someCollege: 0.43, degree: 0.361, highIncome: 0.429 },
  },
}

/**
 * Personal earnings that put someone in the high-income group whoever else is at home: 350% of the
 * poverty line for a household of three. Anyone below it keeps their group's average, because a
 * small wage of one's own says little about the household it goes into.
 */
export const HIGH_EARNINGS = 93_000

/**
 * How much of the income gap to add on top of the schooling gap. CDC reports the two separately,
 * and high earners are mostly graduates, so adding both in full would count one advantage twice.
 * Half is a guess.
 */
export const INCOME_BEYOND_SCHOOLING = 0.5
