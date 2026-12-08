import type { EducationLevel } from './background'

// Personal annual earnings (not household income).

/**
 * Full-time earnings by highest degree. BLS usual weekly earnings, Q2 2026, annualized:
 * medians $803 / $994 / $1,125 per week for less than high school / high school / some
 * college; spreads from each group's 10th–90th percentiles. BLS combines bachelor's and
 * advanced degrees ($1,768 median); they are split using BLS 2024's ratio of $1,541
 * (bachelor's only) to $1,916 (advanced).
 */
export const EARNINGS_BY_EDUCATION: Record<EducationLevel, { median: number; sigma: number }> = {
  lessThanHighSchool: { median: 41_800, sigma: 0.45 },
  highSchool: { median: 51_700, sigma: 0.46 },
  someCollege: { median: 58_500, sigma: 0.5 },
  bachelors: { median: 83_800, sigma: 0.55 },
  graduate: { median: 104_000, sigma: 0.58 },
}

/** Approximated: part-time workers lower the median and widen the spread vs. full-time-only figures. */
export const PART_TIME_ADJUSTMENT = { median: 0.9, sigma: 0.15 }

/**
 * Earnings by age, as a multiplier on the all-ages median for the same education. Youngest
 * first; later ages use `otherwise`.
 *
 * Anchored on BLS Q3 2026 medians for men: $1,228 a week at 25-34 against $1,563 at 45-54, a
 * ratio of 1.27. The prime-age factors are above 1 because this multiplies an ALL-AGES median,
 * which the young and the retired drag below what a man in his forties actually earns.
 *
 * The shape in between is still approximated; only the 25-34 against 45-54 ratio is pinned,
 * and there is a test holding the model to it.
 */
export const EARNINGS_AGE_PROFILE = {
  brackets: [
    { belowAge: 22, factor: 0.45 },
    { belowAge: 25, factor: 0.65 },
    { belowAge: 30, factor: 0.76 },
    { belowAge: 35, factor: 0.875 },
    { belowAge: 55, factor: 1 },
    { belowAge: 65, factor: 0.97 },
  ],
  otherwise: 0.85,
}

/**
 * Extra log-normal spread by age, added to a cell's sigma.
 *
 * Earnings do not just rise with age, they FAN OUT. Two men leaving school together earn
 * nearly the same thing; thirty years later one made partner and the other did not. Scaling
 * only the median, as this model did, moves everyone up in lockstep and cannot produce that.
 *
 * It showed plainly at the top. The age mix of men over $500k was almost identical to the mix
 * over $100k (11% under 30 either way), and a 50-year-old was only 1.5x likelier than a
 * 30-year-old to clear half a million, when the gap should widen sharply with the bar.
 *
 * Reasoned, not published. Rising within-cohort earnings dispersion is a standard finding, but
 * BLS does not publish a percentile spread by age, so these are chosen for a believable shape
 * and deliberately kept small. They move WHO is at the top, not how many people are there.
 */
export const EARNINGS_AGE_SPREAD = {
  brackets: [
    { belowAge: 25, extra: -0.1 },
    { belowAge: 30, extra: -0.07 },
    { belowAge: 35, extra: -0.04 },
    { belowAge: 45, extra: 0 },
    { belowAge: 55, extra: 0.03 },
  ],
  otherwise: 0.05,
}

/** Approximated: women's share with earnings and median earnings, relative to men's. */
export const FEMALE_EARNINGS = { earners: 0.75, median: 0.82 }

/** Pew 2017: 44% of Muslim adults work full-time and 16% part-time. */
export const EMPLOYED_SHARE = 0.6

/**
 * BLS employment-population ratio by education, ages 25+, August 2026. Used for how much
 * likelier degree holders are to have earnings; the overall level is scaled to EMPLOYED_SHARE.
 */
export const EMPLOYMENT_BY_EDUCATION: Record<EducationLevel, number> = {
  lessThanHighSchool: 0.426,
  highSchool: 0.536,
  someCollege: 0.596,
  bachelors: 0.692,
  graduate: 0.692,
}

/** Pew 2017 household incomes of $100k+: all Muslims, immigrants, US-born. */
export const HOUSEHOLD_100K_PLUS = { all: 0.24, immigrant: 0.29, usBorn: 0.18 }

/** Approximated earnings for teenagers with jobs. */
export const TEEN_EARNINGS = { median: 5_000, sigma: 0.8 }

/**
 * The top of the distribution, where a log-normal stops describing it.
 *
 * Real top incomes follow a power law: each doubling of income cuts the number of people above
 * it by a CONSTANT factor, however far out you go. A log-normal instead gets steeper and
 * steeper. Left alone, this model thinned by 8x from $250k to $500k, then 13x to $1M, then
 * 19x, then 25x — an accelerating decay that put far too few people at the top.
 *
 * So above `from`, each earnings curve switches to a Pareto tail, pinned to the log-normal's
 * own value at the crossover so the two meet without a step.
 *
 * Calibrating the index: IRS SOI for tax year 2023 has 1.6% of returns at $500k or more of AGI
 * and 0.5% at $1M or more. A ratio of 3.2 per doubling is a Pareto index of log2(3.2) = 1.68,
 * which sits inside the 1.5-2 range the literature gives for US top incomes.
 *
 * That 1.68 is for AGI, and this model carries EARNINGS. Earnings have a steeper tail than
 * total income, because the people right at the top draw most of what they get from capital
 * rather than from working, and none of that is here. The indexes below are therefore above
 * 1.68, and split by kind for a reason that is the same point PR #15 made: a salary is capped
 * by what a firm will pay one employee, while business income is a share of profit with no
 * such ceiling. That is why owners dominate the very top, and a single index would flatten it.
 *
 * Both numbers are reasoned, not published. They set the SHAPE of the tail, which was plainly
 * wrong before; treat the level above $1M as an estimate either way.
 */
export const TOP_TAIL = {
  /** Where the power law takes over. Around the 98th percentile of men's earnings. */
  from: 300_000,
  /** Pareto index for a wage. Higher is steeper. */
  employee: 2.1,
  /** For business income, which has the fatter tail. */
  owner: 1.7,
}
