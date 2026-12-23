// Willingness to relocate for marriage.
//
// READ THIS BEFORE TRUSTING THE NUMBER. Every other trait in this model is pinned to a
// published figure: prayer and mosque attendance to Pew, earnings to BLS, heights to NHANES,
// business ownership to the BLS self-employment series. This one is not. There is no survey of
// how many American Muslims would move cities to marry, by sex or by anything else, and the
// adjacent literature does not substitute for one:
//
//   Census CPS ASEC    A change in marital status was the reason given for about 6% of all
//                      moves in 2022 (6.1% in 2020, 4.8% in 2021). That is moves people
//                      actually made, not what they would be willing to do, and the published
//                      reason-by-sex tables do not break marriage out cleanly.
//   Relocating for     A Prudential/Morning Consult survey found about 6 in 10 willing to
//   work               relocate for a new job. A different question entirely: a job pays you
//                      to move, a marriage does not.
//
// On two of the three shapes below, the general-population evidence actually points the OTHER
// WAY, and that is worth stating plainly rather than burying:
//
//   Income     A 2020 Redfin survey found 44% of people earning over $150k had already moved
//              to a different city, a HIGHER share than any lower income band. Money buys
//              mobility in the general case.
//   Owners     Reuschke's longitudinal work on Germany and the UK found the self-employed were
//              NOT less likely to move over 2001-08, against the "residential rootedness"
//              hypothesis it set out to test. Where owners do stay put, it looks more like the
//              firm staying put than the person.
//
// The model below goes the other way on both, deliberately, because the question here is not
// the one that research asked. "Would you move for a better market?" and "would you give up
// your city, your practice and the business your father built, to marry this person?" select
// on opposite things. A man whose income is tied to a local client base is being asked to
// destroy the income, not relocate it. The direction is also the lived experience of anyone
// who has watched Muslim families negotiate a marriage, where the expectation that the bride
// moves is close to a default across South Asian and Arab communities.
//
// So: the DIRECTION is reasoned from the marriage context and is, I think, solid. The LEVELS
// are an informed guess calibrated to the shape above. Treat this as the softest number on the
// site, and the first one to replace if a real survey ever lands.

import type { Sex } from './population'

/**
 * Log-odds of being willing to relocate, for someone earning REFERENCE_INCOME.
 *
 * -2.197 is 10%; 1.735 is 85%. The gap is the patrilocal default: she is expected to move to
 * him, so being asked to move is the ordinary case for her and an unusual one for him.
 */
export const BASE_LOGIT: Record<Sex, number> = {
  male: -2.197,
  female: 1.735,
}

/** Earnings the base rates are quoted at, near the middle of the model's own earners. */
export const REFERENCE_INCOME = 50_000

/**
 * Change in log-odds per tenfold rise in earnings. Negative: the more a person's income is
 * tied to where they already are, the less a move is on the table.
 *
 * -1.28 is set so a man asked for at $500k lands near 3% against the 10% base, which is the
 * "he is not compromising on that" end of the range. It also does the work of an education
 * gradient without a second table: schooling raises a cell's median earnings, so graduates
 * come out less willing on their own. For women that spreads the base across roughly 80-88%
 * from the lowest-earning cells to the highest, which is the band this was aiming at.
 */
export const INCOME_SLOPE = -1.28

/**
 * Extra log-odds for someone running a business of their own: about a 2.5x cut in the odds.
 * A salary can be earned in another city. A client list, a storefront and a local reputation
 * mostly cannot, and the unincorporated half of these owners are exactly the single-location
 * restaurant and corner market that cannot move at all.
 */
export const OWNER_SHIFT = -1.0

/**
 * Asking for "$150k or more" does not select people ON $150k; it selects a group whose typical
 * earner is some way above the bar. This is that gap, as a multiplier on the threshold.
 *
 * 1.4 stands in for integrating willingness over the part of the earnings curve above the bar,
 * which the income curves in model.ts could do exactly. It is not done exactly on purpose: it
 * would cost a numerical integral per cell on every slider move, to refine a parameter whose
 * own level is a guess. The approximation keeps the direction and the ordering, which is all
 * this trait can honestly claim.
 */
export const THRESHOLD_UPLIFT = 1.4
