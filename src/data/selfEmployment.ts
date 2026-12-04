// Unincorporated self-employment: the slice of earners the BLS wage tables leave out.
//
// EARNINGS_BY_EDUCATION in src/data/earnings.ts comes from the BLS usual weekly earnings
// series, which covers wage and salary workers only. That sounds like it omits every business
// owner, but it does not, and the detail matters for which direction this correction pushes:
//
//   Incorporated owners  BLS classifies them AS wage and salary workers, so they are already
//                        inside those medians. They are also the better-paid half: ACS-derived
//                        figures put owners of incorporated businesses about 20% above
//                        private-company employees. Nothing to fix.
//   Unincorporated       Genuinely absent, about 7% of workers, and they earn roughly a third
//                        LESS than private-company employees. These are the sole proprietors:
//                        the single-location restaurant, the corner market, the mechanic shop.
//
// So the people missing from the model are the lower-earning ones, not the higher-earning ones.
// Correcting it pulls the middle of the distribution down a little while fattening the far
// right tail, because business income is far more dispersed than a wage.
//
// Sources, and how firm each is:
//   Rates     BLS Spotlight on Statistics, "Self-employment in the United States" (2015 data,
//             ages 25+): unincorporated 7.0%, incorporated 4.2%. By schooling the
//             unincorporated rate is U-shaped: 10.0% below high school, 6.2% bachelor's, 5.2%
//             master's, 9.1% professional degree. Eleven years old, so the SHAPE is more
//             trustworthy than the level; the levels below are interpolated onto our buckets.
//   Discount  ACS-derived: unincorporated self-employed median about a third below private
//             employees. Longitudinal work puts the gap at 18% (BLS Monthly Labor Review, at
//             ten years' tenure) to 35% (SIPP, cumulative over ten years). Survey
//             self-employment income also runs far above tax records — one Census working
//             paper finds a $37,500 survey median against $18,500 in administrative data — so
//             a one-third discount is the conservative end of a defensible range.
//   Spread    Assumed. Business income is much more dispersed than a wage: no floor, and a
//             long upper tail. Nobody publishes a lognormal sigma for it.
//
// Known omission: self-employment also rises sharply with age, and this carries no age
// profile, so it understates sole proprietors in the older bands where shop owners actually
// sit. Adding that means another estimated curve, so it is left out rather than guessed.

import type { EducationLevel } from './background'

/**
 * Share of a cell's EARNERS who are unincorporated self-employed, by schooling. U-shaped:
 * highest with no diploma and among professional-degree holders with their own practice,
 * lowest for the salaried middle.
 */
export const UNINCORPORATED_RATE: Record<EducationLevel, number> = {
  lessThanHighSchool: 0.1,
  highSchool: 0.075,
  someCollege: 0.07,
  bachelors: 0.062,
  graduate: 0.062,
}

/**
 * Share of a cell's EARNERS who own an INCORPORATED business, by schooling. The mirror image
 * of the rates above: this one climbs with education, because it is the doctor with her own
 * practice, the lawyer with a firm, the man who put his company on paper. BLS 2015 gives 4.2%
 * overall, 2.1% below high school, 8.4% for doctorates and 12.2% for professional degrees.
 * The graduate figure blends master's (much lower, and the bulk of that bucket) with those.
 */
export const INCORPORATED_RATE: Record<EducationLevel, number> = {
  lessThanHighSchool: 0.021,
  highSchool: 0.032,
  someCollege: 0.04,
  bachelors: 0.05,
  graduate: 0.075,
}

/** Everyone running something of their own: both kinds together, about 11% of earners. */
export function ownerRate(education: EducationLevel): number {
  return UNINCORPORATED_RATE[education] + INCORPORATED_RATE[education]
}

/**
 * How each kind of business income differs from the wage it replaces: a median multiplier and
 * extra lognormal spread on top of the cell's wage sigma.
 *
 * The two go opposite ways, which is the whole reason they are modelled apart. Lumping them
 * together as one "business owner" income would put the sole proprietor and the surgeon with a
 * practice at the same median and lose the thing that makes the question interesting.
 *
 * `employee` is not 1: the BLS median covers employees AND incorporated owners together, since
 * BLS classes the latter as wage and salary workers. Carving the better-paid ones out at 1.2x
 * would drag the whole cell up unless what is left comes down to compensate. Incorporated
 * owners are about 4.5% of that combined group, so the correction is about a percent. There is
 * a test that the blend still lands on the published median.
 */
export const BUSINESS_INCOME = {
  /**
   * The employee median, as a fraction of the cell's published median. Not 1, and not a
   * source figure: it is the correction described above, chosen so the three curves together
   * still put half the cell's earners either side of the published median. A test holds it
   * there, so change it only if that test says to.
   */
  employeeBase: 0.985,
  /** Both ratios are relative to EMPLOYEES, which is how the sources state them. */
  employee: { relativeToEmployee: 1, sigmaExtra: 0 },
  incorporated: { relativeToEmployee: 1.2, sigmaExtra: 0.15 },
  unincorporated: { relativeToEmployee: 0.67, sigmaExtra: 0.25 },
}

/** Kept as the old name so nothing that only cares about sole proprietors has to change. */
export const SELF_EMPLOYMENT = BUSINESS_INCOME.unincorporated
