import { EDUCATION_LEVELS, type EducationLevel } from '../data/background'
import {
  EARNINGS_AGE_PROFILE,
  EARNINGS_AGE_SPREAD,
  EARNINGS_BY_EDUCATION,
  EMPLOYMENT_BY_EDUCATION,
  PART_TIME_ADJUSTMENT,
  TOP_TAIL,
} from '../data/earnings'
import type { MaritalStatus } from '../data/population'
import {
  US_ADULT_MEN,
  US_MALE_AGE_BANDS,
  US_MALE_DEGREE_BY_AGE,
  US_MALE_EARNINGS_PREMIUM,
  US_MALE_EDUCATION,
  US_MALE_EMPLOYMENT_LIFT,
  US_MALE_HEIGHT,
  US_MALE_MARITAL,
  US_RETIRED_EARNERS,
} from '../data/usMen'
import { BUSINESS_INCOME, INCORPORATED_RATE, UNINCORPORATED_RATE, ownerRate } from '../data/selfEmployment'
import { curveAbove } from './model'
import { normalCdf } from './stats'

// Every adult man in America, as a small set of cells: age band by education by marital status.
// The rarity page uses it for the "all men" setting, where the Muslim population model doesn't
// apply. It is coarser by design (see src/data/usMen.ts) but works the same way, so traits that
// go together in life go together here: degree holders earn more, and older men are married.

export interface UsManCell {
  min: number
  max: number
  education: EducationLevel
  educationRank: number
  marital: MaritalStatus
  /** Number of men. */
  weight: number
  /** Share of them with earnings at all. */
  earners: number
  medianIncome: number
  incomeSigma: number
  /** Shares of this cell's earners running their own business, by kind. */
  unincorporated: number
  incorporated: number
  ownsBusiness: number
}

export interface UsMenQuery {
  ageMin: number
  ageMax: number
  heightMin: number | null
  minEducationRank: number
  minIncome: number
  marital: MaritalStatus | null
}

export const US_MEN_CELLS: UsManCell[] = buildUsMen()

function buildUsMen(): UsManCell[] {
  const cells: UsManCell[] = []
  for (const band of US_MALE_AGE_BANDS) {
    const bandTotal = US_ADULT_MEN * band.share
    const educationMix = educationFor(band.min)
    const maritalMix = maritalFor(band.min)
    const ageFactor = EARNINGS_AGE_PROFILE.brackets.find((bracket) => band.min < bracket.belowAge)?.factor ??
      EARNINGS_AGE_PROFILE.otherwise
    const ageSpread = EARNINGS_AGE_SPREAD.brackets.find((bracket) => band.min < bracket.belowAge)?.extra ??
      EARNINGS_AGE_SPREAD.otherwise

    for (const education of EDUCATION_LEVELS) {
      const earnings = EARNINGS_BY_EDUCATION[education]
      for (const [marital, maritalShare] of Object.entries(maritalMix) as [MaritalStatus, number][]) {
        const weight = bandTotal * educationMix[education] * maritalShare
        if (weight <= 0) continue
        cells.push({
          min: band.min,
          max: band.max,
          education,
          educationRank: EDUCATION_LEVELS.indexOf(education),
          marital,
          weight,
          // Those BLS figures are already employment ratios, so they only need the lift for men.
          // Retired men mostly have no earnings, which keeps the oldest bands from looking rich.
          earners:
            Math.min(0.95, EMPLOYMENT_BY_EDUCATION[education] * US_MALE_EMPLOYMENT_LIFT) *
            (band.min >= 65 ? US_RETIRED_EARNERS : 1),
          medianIncome:
            earnings.median * PART_TIME_ADJUSTMENT.median * US_MALE_EARNINGS_PREMIUM * ageFactor,
          incomeSigma: earnings.sigma + PART_TIME_ADJUSTMENT.sigma + ageSpread,
          unincorporated: UNINCORPORATED_RATE[education],
          incorporated: INCORPORATED_RATE[education],
          ownsBusiness: ownerRate(education),
        })
      }
    }
  }
  return cells
}

/** The education mix at an age, stepped down for men too young to have finished. */
function educationFor(age: number): Record<EducationLevel, number> {
  const factor = US_MALE_DEGREE_BY_AGE.find((step) => age < step.below)?.factor ?? 1
  const degreed = (US_MALE_EDUCATION.bachelors + US_MALE_EDUCATION.graduate) * factor
  const graduateShare = US_MALE_EDUCATION.graduate / (US_MALE_EDUCATION.bachelors + US_MALE_EDUCATION.graduate)
  // Whatever the young haven't finished yet lands in the levels below, in their usual proportions.
  const below = US_MALE_EDUCATION.lessThanHighSchool + US_MALE_EDUCATION.highSchool + US_MALE_EDUCATION.someCollege
  const spare = (1 - degreed) / below
  return {
    lessThanHighSchool: US_MALE_EDUCATION.lessThanHighSchool * spare,
    highSchool: US_MALE_EDUCATION.highSchool * spare,
    someCollege: US_MALE_EDUCATION.someCollege * spare,
    bachelors: degreed * (1 - graduateShare),
    graduate: degreed * graduateShare,
  }
}

function maritalFor(age: number): Record<MaritalStatus, number> {
  let shares = US_MALE_MARITAL[0].shares
  for (const bracket of US_MALE_MARITAL) if (age >= bracket.from) shares = bracket.shares
  return shares
}

/** How many American men match, with the same "or taller, or more" meaning the page uses. */
export function countUsMen(query: UsMenQuery): number {
  const heightShare =
    query.heightMin === null
      ? 1
      : 1 - normalCdf((query.heightMin - 0.5 - US_MALE_HEIGHT.mean) / US_MALE_HEIGHT.sd)

  let count = 0
  for (const cell of US_MEN_CELLS) {
    // Men are spread evenly across the years of a band.
    const overlap = Math.min(query.ageMax + 1, cell.max) - Math.max(query.ageMin, cell.min)
    if (overlap <= 0) continue
    if (query.marital !== null && cell.marital !== query.marital) continue
    if (cell.educationRank < query.minEducationRank) continue

    let share = overlap / (cell.max - cell.min)
    share *= heightShare
    if (query.minIncome > 0) share *= incomeShareOf(cell, query.minIncome)
    count += cell.weight * share
  }
  return Math.round(count)
}

/**
 * Share of a cell's men earning at least this much, from the same three lognormals the Muslim
 * model uses: a wage for employees, a bigger one for owners of incorporated businesses, and a
 * smaller, wider one for sole proprietors.
 */
function incomeShareOf(cell: UsManCell, minIncome: number): number {
  if (cell.earners === 0 || cell.medianIncome <= 0) return 0
  const employeeMedian = cell.medianIncome * BUSINESS_INCOME.employeeBase
  const above = (kind: { relativeToEmployee: number; sigmaExtra: number }, alpha: number) =>
    curveAbove(minIncome, employeeMedian * kind.relativeToEmployee, cell.incomeSigma + kind.sigmaExtra, alpha)
  return (
    cell.earners *
    (Math.max(0, 1 - cell.ownsBusiness) * above(BUSINESS_INCOME.employee, TOP_TAIL.employee) +
      cell.incorporated * above(BUSINESS_INCOME.incorporated, TOP_TAIL.owner) +
      cell.unincorporated * above(BUSINESS_INCOME.unincorporated, TOP_TAIL.owner))
  )
}
