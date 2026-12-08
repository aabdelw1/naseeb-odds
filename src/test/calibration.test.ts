import { describe, expect, it } from 'vitest'
import {
  AGE_BY_BIRTHPLACE,
  BLACK_SHARE_BY_BIRTHPLACE,
  DEGREE_RATE_BY_AGE_SEX,
  EDUCATION_BY_BIRTHPLACE,
  MARITAL_BY_BIRTHPLACE,
  MARRIED_SHARE,
  MUSLIM_DEGREES_2024,
  NATIVITY_SHARES,
  RACE_BY_GENERATION,
  type Birthplace,
} from '../data/background'
import { BAY_AREA } from '../data/bayArea'
import { EMPLOYED_SHARE } from '../data/earnings'
import { ESTIMATE_LEVELS, ESTIMATES } from '../data/estimates'
import { ADULT_POPULATION, ADULT_SEX_SHARE, ETHNIC_GROUPS, HEIGHT_SD, type Ethnicity } from '../data/population'
import { CONVERTS, MOSQUE_WEEKLY, PRAYS_FIVE_DAILY, SECT_SHARES, type PracticeRates, type Sect } from '../data/religion'
import { ALL_ETHNICITIES, ALL_NATIVITIES, countMatching, DEFAULT_FILTERS, type Filters } from '../lib/filters'
import { BUSINESS_INCOME, INCORPORATED_RATE, UNINCORPORATED_RATE, ownerRate } from '../data/selfEmployment'
import { CELLS, curveAbove, incomeShare } from '../lib/model'
import { countUsMen } from '../lib/usMenModel'
import { TOP_TAIL } from '../data/earnings'
import { normalCdf } from '../lib/stats'
import { expectNear } from './assertions'
import { count, share, shareExcluding } from './helpers'

// Does the model reproduce the published figures it is built from? Each test compares a
// model rate, computed through the same filters the app uses, with its source.

const US_BORN: Partial<Filters> = { nativity: ['secondGen', 'thirdGen'] }
const BIRTHPLACE_FILTER: Record<Birthplace, Partial<Filters>> = { immigrant: { nativity: ['immigrant'] }, usBorn: US_BORN }

describe('population (Pew 2017, ISPU 2025)', () => {
  it('matches the adult population, 56% of them men', () => {
    expect(Math.abs(count() - ADULT_POPULATION)).toBeLessThanOrEqual(2)
    expectNear(share({ sex: 'male' }), ADULT_SEX_SHARE.male, 0.003, 'men')
  })

  it('matches the ethnicity mix', () => {
    for (const e of ALL_ETHNICITIES) expectNear(share({ ethnicities: [e] }), ETHNIC_GROUPS[e].share, 0.003, e)
  })

  it('matches generations and where Black Muslims were born', () => {
    for (const n of ALL_NATIVITIES) expectNear(share({ nativity: [n] }), NATIVITY_SHARES[n], 0.02, n)
    // Black Muslims are 23% here, above Pew's 19% (see ETHNIC_GROUPS), so compare how
    // Black Muslims split by birthplace rather than their share of all adults.
    const { usBorn, immigrant } = BLACK_SHARE_BY_BIRTHPLACE
    expectNear(share(US_BORN, { ethnicities: ['black'] }), usBorn / (usBorn + immigrant), 0.03, 'Black Muslims US-born')
  })

  it("roughly matches Pew's race mix within each generation", () => {
    // Black Muslims are 23% here vs Pew's 20%, hence the loose tolerance.
    for (const nativity of ALL_NATIVITIES) {
      const given: Partial<Filters> = { nativity: [nativity] }
      expectNear(share({ ethnicities: ['black'] }, given), RACE_BY_GENERATION.black[nativity], 0.05, `Black, ${nativity}`)
      expectNear(
        share({ ethnicities: ['arab', 'white'] }, given),
        RACE_BY_GENERATION.white[nativity],
        0.05,
        `Arab or White, ${nativity}`,
      )
    }
  })

  it("keeps ISPU's gaps in how often each group stops at high school", () => {
    const odds = (p: number) => p / (1 - p)
    const modelOdds = (e: Ethnicity) => odds(1 - share({ minEducation: 'someCollege' }, { ethnicities: [e] }))
    for (const e of ['black', 'white', 'arab'] as Ethnicity[]) {
      const modelRatio = modelOdds(e) / modelOdds('desi')
      const sourceRatio = odds(ETHNIC_GROUPS[e].highSchoolOrLess) / odds(ETHNIC_GROUPS.desi.highSchoolOrLess)
      expect(Math.abs(modelRatio / sourceRatio - 1), `${e} vs Desi: ${modelRatio.toFixed(2)} vs ${sourceRatio.toFixed(2)}`).toBeLessThan(0.1)
    }
  })

  it('matches the younger age mix of US-born Muslims', () => {
    AGE_BY_BIRTHPLACE.forEach(({ minAge, immigrant, usBorn }, i) => {
      const ageMax = i + 1 < AGE_BY_BIRTHPLACE.length ? AGE_BY_BIRTHPLACE[i + 1].minAge - 1 : 90
      const age: Partial<Filters> = { ageMin: minAge, ageMax }
      expectNear(share(age, { nativity: ['immigrant'] }), immigrant, 0.015, `immigrants ${minAge}–${ageMax}`)
      expectNear(share(age, US_BORN), usBorn, 0.015, `US-born ${minAge}–${ageMax}`)
    })
  })

  it('matches sects', () => {
    for (const s of Object.keys(SECT_SHARES) as Sect[]) expectNear(share({ sects: [s] }), SECT_SHARES[s], 0.005, s)
  })
})

describe('marriage and education by birthplace (Pew 2017)', () => {
  it('matches marital status for immigrants and US-born', () => {
    for (const [birthplace, given] of Object.entries(BIRTHPLACE_FILTER) as [Birthplace, Partial<Filters>][]) {
      const rates = MARITAL_BY_BIRTHPLACE[birthplace]
      expectNear(share({ marital: ['married'] }, given), rates.married, 0.01, `${birthplace} married`)
      expectNear(share({ marital: ['neverMarried'] }, given), rates.neverMarried, 0.01, `${birthplace} never married`)
      expectNear(
        share({ marital: ['divorcedNoKids', 'divorcedWithKids'] }, given),
        rates.divorced,
        0.01,
        `${birthplace} divorced`,
      )
    }
    expectNear(share({ marital: ['married'] }), MARRIED_SHARE, 0.03, 'all adults married')
  })

  it("matches bachelor's degrees for immigrants and US-born", () => {
    for (const [birthplace, given] of Object.entries(BIRTHPLACE_FILTER) as [Birthplace, Partial<Filters>][]) {
      const rates = EDUCATION_BY_BIRTHPLACE[birthplace]
      expectNear(
        share({ minEducation: 'bachelors' }, given),
        rates.bachelors + rates.graduate,
        0.01,
        `${birthplace} bachelor's+`,
      )
      expectNear(share({ minEducation: 'graduate' }, given), rates.graduate, 0.01, `${birthplace} graduate`)
    }
  })
})

describe('degrees by age and sex (NCES 2023, Census 2024)', () => {
  const odds = (p: number) => p / (1 - p)

  it("keeps the US gap between young women's and young men's degrees", () => {
    const ages: Partial<Filters> = { ageMin: 25, ageMax: 29 }
    const women = share({ minEducation: 'bachelors' }, { ...ages, sex: 'female' })
    const men = share({ minEducation: 'bachelors' }, { ...ages, sex: 'male' })
    const row = DEGREE_RATE_BY_AGE_SEX.find((r) => r.minAge === 25)!
    const modelRatio = odds(women) / odds(men)
    const sourceRatio = odds(row.female) / odds(row.male)
    expect(Math.abs(modelRatio / sourceRatio - 1), `${modelRatio.toFixed(2)} vs ${sourceRatio.toFixed(2)}`).toBeLessThan(0.15)
  })

  it("matches Pew 2023–24's overall degree rates", () => {
    expectNear(share({ minEducation: 'bachelors' }), MUSLIM_DEGREES_2024.bachelorsOrMore, 0.02, "bachelor's+")
    expectNear(share({ minEducation: 'graduate' }), MUSLIM_DEGREES_2024.graduate, 0.02, 'graduate degree')
  })
})

function describePractice(name: string, filter: Partial<Filters>, rates: PracticeRates) {
  describe(`${name} (Pew 2017)`, () => {
    it('matches the overall rate', () => expectNear(share(filter), rates.overall, 0.015, 'overall'))

    it('matches by sex and age', () => {
      for (const sex of ['male', 'female'] as const) expectNear(share(filter, { sex }), rates.bySex[sex], 0.02, sex)
      rates.byAge.forEach(({ minAge, rate }, i) => {
        const ageMax = i + 1 < rates.byAge.length ? rates.byAge[i + 1].minAge - 1 : 90
        expectNear(share(filter, { ageMin: minAge, ageMax }), rate, 0.03, `ages ${minAge}–${ageMax}`)
      })
    })

    it('matches by degree, birthplace and marriage', () => {
      expectNear(share(filter, { minEducation: 'bachelors' }), rates.byDegree.degree, 0.03, 'degree')
      expectNear(shareExcluding(filter, { minEducation: 'bachelors' }), rates.byDegree.noDegree, 0.03, 'no degree')
      for (const [birthplace, given] of Object.entries(BIRTHPLACE_FILTER) as [Birthplace, Partial<Filters>][]) {
        expectNear(share(filter, given), rates.byBirthplace[birthplace], 0.03, birthplace)
      }
      expectNear(share(filter, { marital: ['married'] }), rates.byMarried.married, 0.03, 'married')
      expectNear(
        share(filter, { marital: ['neverMarried', 'divorcedNoKids', 'divorcedWithKids', 'widowed'] }),
        rates.byMarried.notMarried,
        0.03,
        'not married',
      )
    })

    it('matches by sect and origin', () => {
      for (const [sect, rate] of Object.entries(rates.bySect)) {
        expectNear(share(filter, { sects: [sect as Sect] }), rate, 0.03, sect)
      }
      for (const group of rates.byGroup) {
        const given: Partial<Filters> = { ethnicities: [group.ethnicity], ...(group.usBornOnly ? US_BORN : {}) }
        expectNear(share(filter, given), group.rate, 0.04, group.label)
      }
    })
  })
}

describePractice('praying all five daily', { praysFiveDaily: true }, PRAYS_FIVE_DAILY)
describePractice('weekly mosque attendance', { mosqueWeekly: true }, MOSQUE_WEEKLY)

describe('converts (Pew 2017)', () => {
  it('are about a fifth of adults, two-thirds of US-born Black Muslims, and one-in-seven of everyone else', () => {
    const converts = share({ convert: 'convert' })
    expectNear(converts, CONVERTS.overall, 0.02, 'overall')
    const usBornBlack: Partial<Filters> = { ethnicities: ['black'], ...US_BORN }
    expectNear(share({ convert: 'convert' }, usBornBlack), CONVERTS.usBornBlack, 0.03, 'US-born Black')
    const everyoneElse =
      (count({ convert: 'convert' }) - count({ ...usBornBlack, convert: 'convert' })) / (count() - count(usBornBlack))
    expectNear(everyoneElse, CONVERTS.everyoneElse, 0.02, 'everyone else')
  })
})

describe('earnings (Pew 2017, ISPU 2025)', () => {
  it('has 60% of adults working', () => {
    const adults = CELLS.filter((c) => c.adult)
    const total = adults.reduce((s, c) => s + c.weight, 0)
    const working = adults.reduce((s, c) => s + c.weight * c.earners, 0) / total
    expectNear(working, EMPLOYED_SHARE, 0.02, 'employed')
  })

  it("ranks ethnic groups' high earners like ISPU's household incomes", () => {
    const average = ALL_ETHNICITIES.reduce(
      (s, e) => s + ETHNIC_GROUPS[e].share * ETHNIC_GROUPS[e].householdIncome100kPlus,
      0,
    )
    const overall = share({ minIncome: 100_000 })
    for (const e of ['arab', 'black', 'desi', 'white'] as Ethnicity[]) {
      const modelRatio = share({ minIncome: 100_000 }, { ethnicities: [e] }) / overall
      const sourceRatio = ETHNIC_GROUPS[e].householdIncome100kPlus / average
      // Loose: ISPU reports household income, and Black immigrant earnings sit at the fit's floor.
      expect(Math.abs(modelRatio / sourceRatio - 1), `${e}: ${modelRatio.toFixed(2)} vs ${sourceRatio.toFixed(2)}`).toBeLessThan(0.15)
    }
  })
})

describe('earnings by age (BLS Q3 2026)', () => {
  const maleCells = CELLS.filter((c) => c.adult && c.sex === 'male')
  const inBand = (lo: number, hi: number) => maleCells.filter((c) => c.band.max > lo && c.band.min <= hi)

  /** Median earnings among male earners in an age range, by bisection on the model itself. */
  function medianEarnings(lo: number, hi: number): number {
    const cells = inBand(lo, hi)
    const earners = cells.reduce((s, c) => s + c.weight * c.earners, 0)
    const above = (at: number) => cells.reduce((s, c) => s + c.weight * incomeShare(c, at), 0)
    let low = 1_000
    let high = 2_000_000
    for (let i = 0; i < 60; i++) {
      const mid = (low + high) / 2
      if (above(mid) > earners / 2) low = mid
      else high = mid
    }
    return (low + high) / 2
  }

  it('has men 45-54 out-earning men 25-34 by the published ratio', () => {
    // BLS Q3 2026 medians for men: $1,228 a week at 25-34 against $1,563 at 45-54. The LEVELS
    // are not comparable, since BLS counts full-time workers only and this model counts
    // everyone with earnings, but the ratio is.
    const ratio = medianEarnings(45, 54) / medianEarnings(25, 34)
    expectNear(ratio, 1563 / 1228, 0.04, '45-54 over 25-34')
  })

  it('pays most in the middle of a career, not at either end', () => {
    const young = medianEarnings(22, 27)
    const prime = medianEarnings(45, 54)
    const old = medianEarnings(65, 90)
    expect(young).toBeLessThan(prime)
    expect(old).toBeLessThan(prime)
  })

  it('spreads earnings wider as men get older', () => {
    // Not just a higher median: two men who left school together earn nearly the same, and
    // thirty years later they do not. Without this the model moved every age up in lockstep.
    const sigmaAt = (lo: number, hi: number) => {
      const cells = inBand(lo, hi)
      const weight = cells.reduce((s, c) => s + c.weight, 0)
      return cells.reduce((s, c) => s + c.weight * c.incomeSigma, 0) / weight
    }
    expect(sigmaAt(22, 27)).toBeLessThan(sigmaAt(35, 44))
    expect(sigmaAt(35, 44)).toBeLessThan(sigmaAt(55, 64))
  })

  it('makes the gap between a young man and an older one widen with the bar', () => {
    // The defect this fixes. Scaling only the median moved everyone up together, so the age
    // mix of men over $500k was almost the same as over $100k, and a 50-year-old was barely
    // likelier than a 30-year-old to clear either. Earnings fan out, so the gap must grow.
    const shareOver = (lo: number, hi: number, at: number) => {
      const cells = inBand(lo, hi)
      const weight = cells.reduce((s, c) => s + c.weight, 0)
      return cells.reduce((s, c) => s + c.weight * incomeShare(c, at), 0) / weight
    }
    const gapAt = (at: number) => shareOver(48, 52, at) / shareOver(28, 32, at)
    const hundred = gapAt(100_000)
    const quarter = gapAt(250_000)
    const half = gapAt(500_000)
    expect(hundred).toBeGreaterThan(1.2)
    expect(quarter).toBeGreaterThan(hundred)
    expect(half).toBeGreaterThan(quarter)
    expect(half).toBeGreaterThan(1.8)
  })

  it('leaves the very top older than the merely well paid', () => {
    const underThirty = (at: number) => {
      const all = maleCells.filter((c) => c.band.min < 65)
      const young = all.filter((c) => c.band.max <= 30)
      const total = all.reduce((s, c) => s + c.weight * incomeShare(c, at), 0)
      return young.reduce((s, c) => s + c.weight * incomeShare(c, at), 0) / total
    }
    expect(underThirty(500_000)).toBeLessThan(underThirty(100_000))
  })
})

describe('self-employment (BLS Spotlight on Statistics)', () => {
  const adults = CELLS.filter((c) => c.adult)

  // A man in his earning years, so the thresholds below sit either side of his median rather
  // than all out in his tail. The crossover moves with the median: for a 20-year-old on a
  // quarter of this wage, $100k is already far tail, and the business half wins there too.
  const primeAge = () =>
    adults.find((c) => c.education === 'bachelors' && c.sex === 'male' && c.band.min >= 35 && c.band.min < 55)!


  it('gives every adult both owner slices and no child one', () => {
    for (const cell of adults) {
      expect(cell.unincorporated).toBe(UNINCORPORATED_RATE[cell.education!])
      expect(cell.incorporated).toBe(INCORPORATED_RATE[cell.education!])
      expect(cell.ownsBusiness).toBeCloseTo(ownerRate(cell.education!), 12)
      expect(cell.ownsBusiness).toBeLessThan(0.2)
    }
    for (const cell of CELLS.filter((c) => !c.adult)) {
      expect(cell.unincorporated).toBe(0)
      expect(cell.incorporated).toBe(0)
      expect(cell.ownsBusiness).toBe(0)
    }
  })

  it('lands near the published rates overall', () => {
    const earners = adults.reduce((s, c) => s + c.weight * c.earners, 0)
    const shareOf = (pick: (c: (typeof adults)[number]) => number) =>
      adults.reduce((s, c) => s + c.weight * c.earners * pick(c), 0) / earners
    expectNear(shareOf((c) => c.unincorporated), 0.07, 0.01, 'unincorporated')
    expectNear(shareOf((c) => c.incorporated), 0.042, 0.015, 'incorporated')
    expectNear(shareOf((c) => c.ownsBusiness), 0.112, 0.02, 'all business owners')
  })

  it('keeps the blended median on the published figure after carving owners out', () => {
    // The BLS median covers employees and incorporated owners together. Pulling the latter out
    // at 1.2x would lift the whole cell unless the employees come down to compensate, so check
    // the three-way blend still has half the cell's earners either side of the stated median.
    const cell = primeAge()
    const atMedian = incomeShare(cell, cell.medianIncome) / cell.earners
    expect(atMedian).toBeGreaterThan(0.47)
    expect(atMedian).toBeLessThan(0.53)
  })

  it('spreads earnings wider than one wage curve, around the same median', () => {
    // Three curves at one median is a wider distribution than one. The sole proprietors thin
    // the lower-middle; the incorporated owners and the extra spread thicken everything above.
    // A single lognormal cannot do both at once, which is the reason for the split.
    const cell = primeAge()
    const salaried = { ...cell, unincorporated: 0, incorporated: 0, ownsBusiness: 0 }
    expect(incomeShare(cell, 40_000)).toBeLessThan(incomeShare(salaried, 40_000))
    expect(incomeShare(cell, 150_000)).toBeGreaterThan(incomeShare(salaried, 150_000))
    expect(incomeShare(cell, 1_000_000)).toBeGreaterThan(incomeShare(salaried, 1_000_000))
  })

  it('tilts the top further toward people who work for themselves, all the way up', () => {
    // Owners are about a ninth of earners and a third of those clearing half a million. The
    // old version said 77% at $1M, but only because the employee curve had no tail and simply
    // vanished up there. With both curves on a power law it is the GAP between their indexes
    // that tilts the top, which is slower and does not run away.
    const cell = primeAge()
    const ownersAbove = (at: number) =>
      incomeShare(cell, at, cell.medianIncome, 'owners') / incomeShare(cell, at)
    let previous = cell.ownsBusiness
    for (const at of [100_000, 250_000, 500_000, 1_000_000, 5_000_000]) {
      const share = ownersAbove(at)
      expect(share, `$${at}`).toBeGreaterThan(previous)
      expect(share, `$${at}`).toBeLessThanOrEqual(1)
      previous = share
    }
    expect(ownersAbove(500_000)).toBeGreaterThan(2.5 * cell.ownsBusiness)
  })

  it('crosses over exactly once, going up', () => {
    // Below the crossover the mixture is thinner than the wage alone, above it thicker, and it
    // never flips back. If it crossed twice the discount and the spread would be fighting each
    // other rather than describing one population.
    const cell = primeAge()
    const salaried = { ...cell, unincorporated: 0, incorporated: 0, ownsBusiness: 0 }
    const thicker = (at: number) => incomeShare(cell, at) > incomeShare(salaried, at)
    let flips = 0
    for (let at = 20_000; at <= 2_000_000; at += 20_000) {
      if (thicker(at) !== thicker(at - 20_000)) flips++
    }
    expect(flips).toBe(1)
    expect(thicker(50_000)).toBe(false)
    expect(thicker(2_000_000)).toBe(true)
  })

  it('still lets an adjusted median move the whole cell, so the ethnicity fit works', () => {
    // fitEthnicityEarnings moves a cell's earnings by passing a median. If only the wage half
    // responded, the fit would quietly lose its grip on the self-employed slice.
    const cell = adults.find((c) => c.education === 'bachelors' && c.sex === 'male')!
    const base = incomeShare(cell, 100_000, cell.medianIncome)
    expect(incomeShare(cell, 100_000, cell.medianIncome * 1.5)).toBeGreaterThan(base)
    expect(incomeShare(cell, 100_000, cell.medianIncome * 0.5)).toBeLessThan(base)
  })

  it('answers the owner question jointly, not as two independent odds', () => {
    // The point of the split. P(owner) x P(income) would be wrong in both directions at once:
    // sole proprietors earn less than the wage they replaced and incorporated owners more, so
    // the naive product misses low and high depending on where the bar sits.
    const cell = primeAge()
    const naive = (at: number) => incomeShare(cell, at) * cell.ownsBusiness
    for (const at of [50_000, 100_000, 250_000]) {
      const joint = incomeShare(cell, at, cell.medianIncome, 'owners')
      expect(joint, `$${at}`).not.toBeCloseTo(naive(at), 6)
    }
  })

  it('counts every owner when no wage is asked for', () => {
    for (const cell of adults) {
      expect(incomeShare(cell, 0, cell.medianIncome, 'owners')).toBeCloseTo(cell.earners * cell.ownsBusiness, 12)
    }
  })

  it('never finds more owners above a bar than people above it', () => {
    for (const cell of adults) {
      for (const at of [0, 50_000, 100_000, 250_000]) {
        const owners = incomeShare(cell, at, cell.medianIncome, 'owners')
        const everyone = at <= 0 ? cell.earners : incomeShare(cell, at)
        expect(owners, `$${at}`).toBeLessThanOrEqual(everyone + 1e-9)
      }
    }
  })

  it('finds owners over-represented at the top and under-represented in the middle', () => {
    // Because the two kinds pull opposite ways: the incorporated tail outruns a wage, while
    // the sole proprietors drag the middle down below their share of the workforce.
    const cell = primeAge()
    const ownerShareAbove = (at: number) =>
      incomeShare(cell, at, cell.medianIncome, 'owners') / incomeShare(cell, at)
    expect(ownerShareAbove(60_000)).toBeLessThan(cell.ownsBusiness)
    expect(ownerShareAbove(500_000)).toBeGreaterThan(cell.ownsBusiness)
  })

  it('puts the incorporated owner above the sole proprietor at every bar', () => {
    expect(BUSINESS_INCOME.incorporated.relativeToEmployee).toBeGreaterThan(BUSINESS_INCOME.unincorporated.relativeToEmployee)
    const cell = primeAge()
    const onlyKind = (kind: 'incorporated' | 'unincorporated', at: number) =>
      incomeShare(
        { ...cell, incorporated: kind === 'incorporated' ? 1 : 0, unincorporated: kind === 'unincorporated' ? 1 : 0 },
        at,
        cell.medianIncome,
        'owners',
      )
    for (const at of [50_000, 100_000, 250_000]) {
      expect(onlyKind('incorporated', at), `$${at}`).toBeGreaterThan(onlyKind('unincorporated', at))
    }
  })

  it('never lets the two halves add up to more than the cell has earners', () => {
    for (const cell of adults) {
      expect(incomeShare(cell, 1)).toBeLessThanOrEqual(cell.earners + 1e-9)
      expect(incomeShare(cell, 100_000)).toBeLessThanOrEqual(cell.earners + 1e-9)
    }
  })
})

describe('the top of the distribution (IRS SOI, and the shape of a power law)', () => {
  const usAt = (minIncome: number) =>
    countUsMen({ ageMin: 25, ageMax: 64, heightMin: null, minEducationRank: 0, minIncome, marital: null })

  it('thins by a near-constant factor per doubling, instead of accelerating', () => {
    // The whole point. A log-normal gets steeper and steeper out in the tail: this model used
    // to thin 8.4x from $250k to $500k, then 13.5x, 18.9x, 25.3x. A power law thins by the
    // same factor every time. The mixture drifts a little, because the fatter owner curve
    // slowly takes over, but it must not keep accelerating.
    const bars = [250_000, 500_000, 1_000_000, 2_000_000, 4_000_000, 8_000_000]
    const ratios: number[] = []
    for (let i = 1; i < bars.length; i++) ratios.push(usAt(bars[i - 1]) / usAt(bars[i]))
    for (const [i, ratio] of ratios.entries()) {
      expect(ratio, `doubling ${i}`).toBeGreaterThan(2)
      expect(ratio, `doubling ${i}`).toBeLessThan(6)
    }
    // Settling down, not running away: each step no steeper than the one before it.
    for (let i = 1; i < ratios.length; i++) {
      expect(ratios[i], `doubling ${i} vs ${i - 1}`).toBeLessThanOrEqual(ratios[i - 1] + 0.01)
    }
  })

  it('joins the log-normal without a step at the crossover', () => {
    const median = 80_000
    const sigma = 0.7
    const justBelow = curveAbove(TOP_TAIL.from - 1, median, sigma, TOP_TAIL.employee)
    const atPoint = curveAbove(TOP_TAIL.from, median, sigma, TOP_TAIL.employee)
    const justAbove = curveAbove(TOP_TAIL.from + 1, median, sigma, TOP_TAIL.employee)
    expect(justBelow - atPoint).toBeLessThan(1e-5)
    expect(atPoint - justAbove).toBeLessThan(1e-5)
    expect(justBelow).toBeGreaterThan(justAbove)
  })

  it('leaves everything below the crossover exactly as it was', () => {
    const median = 80_000
    const sigma = 0.7
    for (const at of [20_000, 100_000, 250_000, TOP_TAIL.from]) {
      const plain = 1 - normalCdf(Math.log(at / median) / sigma)
      expect(curveAbove(at, median, sigma, TOP_TAIL.employee), `$${at}`).toBeCloseTo(plain, 12)
    }
  })

  it('never turns back upwards', () => {
    let previous = Infinity
    for (let at = 10_000; at <= 10_000_000; at += 10_000) {
      const share = curveAbove(at, 80_000, 0.7, TOP_TAIL.employee)
      expect(share).toBeLessThanOrEqual(previous)
      previous = share
    }
  })

  it('gives business income the fatter tail of the two', () => {
    expect(TOP_TAIL.owner).toBeLessThan(TOP_TAIL.employee)
    const wage = curveAbove(1_000_000, 80_000, 0.7, TOP_TAIL.employee)
    const business = curveAbove(1_000_000, 80_000, 0.7, TOP_TAIL.owner)
    expect(business).toBeGreaterThan(wage)
  })

  it('puts about half a percent of men over $500k', () => {
    // IRS SOI 2023 has 1.6% of RETURNS at $500k+ of AGI. Not the same thing twice over: a
    // joint return covers two people, and AGI carries capital income that this model has none
    // of. Earnings alone should land well below it, but in the same world.
    const share = usAt(500_000) / usAt(0)
    expect(share).toBeGreaterThan(0.002)
    expect(share).toBeLessThan(0.016)
  })

  it('finds more men at the top than the old log-normal did', () => {
    // Not a tautology worth skipping: it is the defect the splice exists to fix, and a wrong
    // sign on the exponent would still pass every continuity test above.
    const cell = CELLS.filter((c) => c.adult).find(
      (c) => c.education === 'bachelors' && c.sex === 'male' && c.band.min >= 35 && c.band.min < 55,
    )!
    const logNormalOnly = (at: number) =>
      1 - normalCdf(Math.log(at / (cell.medianIncome * 0.985)) / cell.incomeSigma)
    for (const at of [500_000, 1_000_000]) {
      expect(curveAbove(at, cell.medianIncome * 0.985, cell.incomeSigma, TOP_TAIL.employee), `$${at}`).toBeGreaterThan(
        logNormalOnly(at),
      )
    }
  })
})

describe('Bay Area (Bay Area Muslim Study 2013, US Religion Census 2020)', () => {
  const BAY: Partial<Filters> = { region: 'bayArea' }
  const odds = (p: number) => p / (1 - p)

  it('has the Bay Area population under each estimate level', () => {
    for (const level of ESTIMATE_LEVELS) {
      const c = countMatching({ ...DEFAULT_FILTERS, ...BAY }, level)
      expect(Math.abs(c - ESTIMATES[level].bayAreaPopulation), level).toBeLessThanOrEqual(2)
    }
  })

  it("matches the study's ethnic, birthplace, marriage and sect mix", () => {
    for (const e of ALL_ETHNICITIES) expectNear(share({ ethnicities: [e] }, BAY), BAY_AREA.ethnicity[e], 0.005, e)
    expectNear(share({ nativity: ['immigrant'] }, BAY), BAY_AREA.birthplace.immigrant, 0.01, 'immigrants')
    expectNear(share({ marital: ['married'] }, BAY), BAY_AREA.marital.married, 0.01, 'married')
    expectNear(share({ marital: ['neverMarried'] }, BAY), BAY_AREA.marital.neverMarried, 0.01, 'never married')
    for (const s of Object.keys(SECT_SHARES) as Sect[]) expectNear(share({ sects: [s] }, BAY), BAY_AREA.sects[s], 0.01, s)
  })

  it("matches the study's education, including the gaps between groups", () => {
    const { bachelors, graduate, highSchoolOrLess } = BAY_AREA.education
    expectNear(share({ minEducation: 'bachelors' }, BAY), bachelors + graduate, 0.01, "bachelor's+")
    expectNear(share({ minEducation: 'someCollege' }, BAY), 1 - highSchoolOrLess, 0.01, 'some college+')
    const modelOdds = (e: Ethnicity) => odds(share({ minEducation: 'someCollege' }, { ...BAY, ethnicities: [e] }))
    for (const e of ['arab', 'white', 'black', 'other'] as Ethnicity[]) {
      const modelRatio = modelOdds(e) / modelOdds('desi')
      const sourceRatio = odds(BAY_AREA.someCollegeByEthnicity[e]) / odds(BAY_AREA.someCollegeByEthnicity.desi)
      expect(Math.abs(modelRatio / sourceRatio - 1), `${e}: ${modelRatio.toFixed(2)} vs ${sourceRatio.toFixed(2)}`).toBeLessThan(0.1)
    }
  })

  it("ranks high earners by ethnicity like the study's household incomes", () => {
    const average = ALL_ETHNICITIES.reduce(
      (s, e) => s + BAY_AREA.ethnicity[e] * BAY_AREA.householdIncome100kPlus[e],
      0,
    )
    const overall = share({ minIncome: 100_000 }, BAY)
    for (const e of ALL_ETHNICITIES) {
      const modelRatio = share({ minIncome: 100_000 }, { ...BAY, ethnicities: [e] }) / overall
      const sourceRatio = BAY_AREA.householdIncome100kPlus[e] / average
      expect(Math.abs(modelRatio / sourceRatio - 1), `${e}: ${modelRatio.toFixed(2)} vs ${sourceRatio.toFixed(2)}`).toBeLessThan(0.15)
    }
  })
})

describe('height (CDC NHANES)', () => {
  it('gives the normal-curve share of 6-footers', () => {
    const mean = ETHNIC_GROUPS.black.meanHeight.usBorn.male
    const expected = 1 - normalCdf((71.5 - mean) / HEIGHT_SD.male)
    expectNear(
      share({ heightMin: 72 }, { sex: 'male', ethnicities: ['black'], ...US_BORN }),
      expected,
      0.003,
      'US-born Black men 6ft+',
    )
  })
})
