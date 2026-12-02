// Every adult man in America, for the "all men" setting on the rarity page.
//
// This is deliberately coarser than the Muslim model in src/data/population.ts. That one is
// calibrated cell by cell against a dozen published figures; this one carries a handful of
// national distributions and leans on the same BLS earnings and CDC height data the rest of the
// project already uses. Good enough to answer "how many American men are like me", and not
// meant for anything finer.
//
// Sources, and how firm each is:
//   Population   About 131 million men aged 18 and over (Census, 2025 estimates). Firm.
//   Education    37.1% of men 25 and over hold a bachelor's degree or higher (Census, 2024).
//                Firm. The split below that, and the graduate share, are estimated.
//   Marital      Shaped from Census-derived figures: 29% of men 35-44 have never married, 14%
//                at 55-64, 7% at 65+, with divorced or separated around 13-14% later in life.
//                The rest is interpolated.
//   Age          Approximate shares of adult men by decade.
//   Height       Mean 69.1 inches with a spread of 3.0 (CDC NHANES, men 20+). Firm.

import type { EducationLevel } from './background'
import type { MaritalStatus } from './population'

/** Men aged 18 and over in the United States. */
export const US_ADULT_MEN = 131_000_000

/** Mean height of adult American men, in inches, and how widely it varies. */
export const US_MALE_HEIGHT = { mean: 69.1, sd: 3.0 }

/**
 * Men out-earn the all-worker medians in src/data/earnings.ts, which cover both sexes: BLS has
 * men's usual weekly earnings about a tenth above the combined median. They also work more, so
 * the employment ratios there are lifted a little.
 */
export const US_MALE_EARNINGS_PREMIUM = 1.1
export const US_MALE_EMPLOYMENT_LIFT = 1.15

/** How much of the usual earning rate is left once men are mostly retired. */
export const US_RETIRED_EARNERS = 0.35

/** Share of adult men in each band, which must add to 1. */
export const US_MALE_AGE_BANDS: { min: number; max: number; share: number }[] = [
  { min: 18, max: 25, share: 0.12 },
  { min: 25, max: 35, share: 0.185 },
  { min: 35, max: 45, share: 0.175 },
  { min: 45, max: 55, share: 0.155 },
  { min: 55, max: 65, share: 0.15 },
  { min: 65, max: 75, share: 0.125 },
  { min: 75, max: 95, share: 0.09 },
]

/** Education of men 25 and over. Younger men are stepped down from this in the model. */
export const US_MALE_EDUCATION: Record<EducationLevel, number> = {
  lessThanHighSchool: 0.11,
  highSchool: 0.27,
  someCollege: 0.248,
  bachelors: 0.232,
  graduate: 0.14,
}

/** Marital status by age bracket; each row adds to 1. The last bracket he reaches wins. */
export const US_MALE_MARITAL: { from: number; shares: Record<MaritalStatus, number> }[] = [
  {
    from: 18,
    shares: { neverMarried: 0.93, married: 0.06, divorcedNoKids: 0.008, divorcedWithKids: 0.002, widowed: 0 },
  },
  {
    from: 25,
    shares: { neverMarried: 0.55, married: 0.4, divorcedNoKids: 0.03, divorcedWithKids: 0.019, widowed: 0.001 },
  },
  {
    from: 35,
    shares: { neverMarried: 0.29, married: 0.6, divorcedNoKids: 0.036, divorcedWithKids: 0.071, widowed: 0.003 },
  },
  {
    from: 45,
    shares: { neverMarried: 0.2, married: 0.65, divorcedNoKids: 0.045, divorcedWithKids: 0.097, widowed: 0.008 },
  },
  {
    from: 55,
    shares: { neverMarried: 0.14, married: 0.66, divorcedNoKids: 0.06, divorcedWithKids: 0.12, widowed: 0.02 },
  },
  {
    from: 65,
    shares: { neverMarried: 0.07, married: 0.7, divorcedNoKids: 0.07, divorcedWithKids: 0.06, widowed: 0.1 },
  },
]

/**
 * How much less likely a young man is to have finished a degree, since the headline figure
 * covers everyone 25 and over. Estimated, as in the Muslim model.
 */
export const US_MALE_DEGREE_BY_AGE: { below: number; factor: number }[] = [
  { below: 22, factor: 0.06 },
  { below: 25, factor: 0.55 },
  { below: 30, factor: 0.95 },
  { below: 40, factor: 1.08 },
  { below: 55, factor: 1.05 },
]
