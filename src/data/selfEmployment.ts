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
 * How unincorporated self-employment income differs from the wage it replaces: a third lower
 * at the median, and a wider lognormal spread, added to the cell's wage sigma.
 */
export const SELF_EMPLOYMENT = { medianRatio: 0.67, sigmaExtra: 0.25 }
