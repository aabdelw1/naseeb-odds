import { describe, expect, it } from 'vitest'
import {
  ALL_ETHNICITIES,
  ALL_MARITAL_STATUSES,
  countMatching,
  DEFAULT_FILTERS,
  EDUCATION_STEPS,
  impliesAdults,
  INCOME_STEPS,
  type Filters,
} from '../lib/filters'
import { count, pct, share } from './helpers'

// Relationships between traits that must hold for combined filters to make sense. None
// of these are fitted directly; they follow from how the model links traits together.

const WORKING_AGE: Partial<Filters> = { ageMin: 25, ageMax: 54 }
const US_BORN: Partial<Filters> = { nativity: ['secondGen', 'thirdGen'] }

/** Share of a group at exactly one education level earning at least `minIncome`. */
function incomeAtLevel(level: 'highSchool' | 'bachelors', minIncome: number): number {
  const next = level === 'highSchool' ? 'someCollege' : 'graduate'
  return (
    (count({ minEducation: level, minIncome }) - count({ minEducation: next, minIncome })) /
    (count({ minEducation: level }) - count({ minEducation: next }))
  )
}

describe('income and education go together', () => {
  const groups: [string, Partial<Filters>][] = [
    ['all adults', {}],
    ['brothers', { sex: 'male' }],
    ['sisters', { sex: 'female' }],
    ['ages 25–54', WORKING_AGE],
    ['Black', { ethnicities: ['black'] }],
    ['Desi', { ethnicities: ['desi'] }],
    ['immigrants', { nativity: ['immigrant'] }],
    ['US-born', US_BORN],
  ]

  for (const minIncome of INCOME_STEPS.filter((x) => x >= 50_000)) {
    it(`each step up in education raises the share earning $${minIncome / 1000}k+`, () => {
      const failures: string[] = []
      for (const [label, given] of groups) {
        const rates = EDUCATION_STEPS.map((minEducation) => share({ minIncome }, { ...given, minEducation }))
        rates.slice(1).forEach((rate, i) => {
          if (!(rate > rates[i])) {
            failures.push(`${label}: ${EDUCATION_STEPS[i]} ${pct(rates[i])} → ${EDUCATION_STEPS[i + 1]} ${pct(rate)}`)
          }
        })
      }
      expect(failures).toEqual([])
    })
  }

  it("bachelor's-only earners make $100k+ several times as often as high-school-only earners", () => {
    expect(incomeAtLevel('bachelors', 100_000)).toBeGreaterThan(incomeAtLevel('highSchool', 100_000) * 3)
  })

  it('$250k+ earners are mostly degree holders, unlike adults overall', () => {
    const degreeOverall = share({ minEducation: 'bachelors' })
    expect(share({ minEducation: 'bachelors' }, { minIncome: 250_000 })).toBeGreaterThan(Math.max(0.8, degreeOverall * 1.5))
    const noDiplomaOverall = 1 - share({ minEducation: 'highSchool' })
    const noDiplomaRich = 1 - share({ minEducation: 'highSchool' }, { minIncome: 250_000 })
    expect(noDiplomaRich).toBeLessThan(noDiplomaOverall / 3)
  })

  it('a degree and $250k+ together are far likelier than multiplying their shares suggests', () => {
    const product = share({ minEducation: 'bachelors' }) * share({ minIncome: 250_000 })
    expect(share({ minEducation: 'bachelors', minIncome: 250_000 })).toBeGreaterThan(product * 1.8)
  })
})

describe('income differs by ethnicity, birthplace, sex and age', () => {
  it('ranks $100k+ earners aged 25–54: White, Desi, Arab, Other, Black', () => {
    const order = ['white', 'desi', 'arab', 'other', 'black'] as const
    const rates = order.map((e) => share({ minIncome: 100_000 }, { ...WORKING_AGE, ethnicities: [e] }))
    rates.slice(1).forEach((rate, i) => {
      expect(rate, `${order[i + 1]} ${pct(rate)} vs ${order[i]} ${pct(rates[i])}`).toBeLessThan(rates[i])
    })
  })

  it('Black Muslims are underrepresented among $150k+ earners', () => {
    expect(share({ ethnicities: ['black'] }, { minIncome: 150_000 })).toBeLessThan(share({ ethnicities: ['black'] }) * 0.6)
  })

  it('immigrants earn $100k+ more often than US-born Muslims, as in Pew household incomes (29% vs 18%)', () => {
    const ratio = share({ minIncome: 100_000 }, { nativity: ['immigrant'] }) / share({ minIncome: 100_000 }, US_BORN)
    expect(ratio).toBeGreaterThan(1.1)
    expect(ratio).toBeLessThan(2.5)
  })

  it('brothers out-earn sisters at every income level', () => {
    for (const minIncome of INCOME_STEPS.slice(1)) {
      expect(share({ minIncome }, { sex: 'male' })).toBeGreaterThan(share({ minIncome }, { sex: 'female' }))
    }
  })

  it('earnings peak mid-career', () => {
    const young = share({ minIncome: 100_000 }, { ageMin: 18, ageMax: 24 })
    const peak = share({ minIncome: 100_000 }, { ageMin: 35, ageMax: 44 })
    const retired = share({ minIncome: 100_000 }, { ageMin: 65, ageMax: 90 })
    expect(peak).toBeGreaterThan(young * 3)
    expect(peak).toBeGreaterThan(retired * 2)
  })
})

describe('education differs by background and age', () => {
  it("Desi and Arab Muslims, mostly immigrants, hold bachelor's degrees more often than Black Muslims", () => {
    const black = share({ minEducation: 'bachelors' }, { ethnicities: ['black'] })
    expect(share({ minEducation: 'bachelors' }, { ethnicities: ['desi'] })).toBeGreaterThan(black)
    expect(share({ minEducation: 'bachelors' }, { ethnicities: ['arab'] })).toBeGreaterThan(black)
  })

  it('women under 40 hold degrees more often than men, and men 55 and older more often than women', () => {
    for (const [ageMin, ageMax] of [
      [25, 29],
      [30, 39],
    ]) {
      expect(share({ minEducation: 'bachelors' }, { ageMin, ageMax, sex: 'female' })).toBeGreaterThan(
        share({ minEducation: 'bachelors' }, { ageMin, ageMax, sex: 'male' }),
      )
    }
    expect(share({ minEducation: 'bachelors' }, { ageMin: 55, ageMax: 90, sex: 'male' })).toBeGreaterThan(
      share({ minEducation: 'bachelors' }, { ageMin: 55, ageMax: 90, sex: 'female' }),
    )
  })

  it('23- and 24-year-olds hold far more degrees than 18- to 21-year-olds', () => {
    expect(share({ minEducation: 'bachelors' }, { ageMin: 22, ageMax: 24 })).toBeGreaterThan(
      share({ minEducation: 'bachelors' }, { ageMin: 18, ageMax: 21 }) * 4,
    )
  })

  it("US-born Arab women in their late 20s hold degrees at about the rate of young US women and Arab Americans (45%)", () => {
    const rate = share(
      { minEducation: 'bachelors' },
      { sex: 'female', ageMin: 25, ageMax: 29, ethnicities: ['arab'], nativity: ['secondGen', 'thirdGen'] },
    )
    expect(rate, pct(rate)).toBeGreaterThan(0.35)
    expect(rate, pct(rate)).toBeLessThan(0.65)
  })

  it('almost nobody under 25 has a graduate degree', () => {
    const young = share({ minEducation: 'graduate' }, { ageMin: 18, ageMax: 24 })
    expect(young).toBeLessThan(0.03)
    expect(share({ minEducation: 'graduate' }, { ageMin: 35, ageMax: 44 })).toBeGreaterThan(young * 4)
  })
})

describe('marriage depends on age and birthplace', () => {
  it('immigrants are more often married than US-born Muslims at every age from 25 to 54', () => {
    for (const [ageMin, ageMax] of [
      [25, 34],
      [35, 44],
      [45, 54],
    ]) {
      const immigrant = share({ marital: ['married'] }, { ageMin, ageMax, nativity: ['immigrant'] })
      const usBorn = share({ marital: ['married'] }, { ageMin, ageMax, ...US_BORN })
      expect(immigrant, `ages ${ageMin}–${ageMax}: ${pct(immigrant)} vs ${pct(usBorn)}`).toBeGreaterThan(usBorn)
    }
  })

  it('most people under 25 have never married and most in their late 40s have', () => {
    expect(share({ marital: ['neverMarried'] }, { ageMin: 18, ageMax: 24 })).toBeGreaterThan(0.6)
    expect(share({ marital: ['neverMarried'] }, { ageMin: 45, ageMax: 54 })).toBeLessThan(0.3)
  })

  it('the married share more than doubles from the early 20s to the 30s', () => {
    expect(share({ marital: ['married'] }, { ageMin: 30, ageMax: 39 })).toBeGreaterThan(
      share({ marital: ['married'] }, { ageMin: 18, ageMax: 24 }) * 2,
    )
  })

  it('widows and divorced parents are rare among the young', () => {
    expect(share({ marital: ['widowed'] }, { ageMin: 18, ageMax: 39 })).toBeLessThan(0.01)
    expect(share({ marital: ['divorcedWithKids'] }, { ageMin: 18, ageMax: 24 })).toBeLessThan(0.01)
  })

  it('being an immigrant and being married go together', () => {
    const product = share({ nativity: ['immigrant'] }) * share({ marital: ['married'] })
    expect(share({ nativity: ['immigrant'], marital: ['married'] })).toBeGreaterThan(product * 1.1)
  })
})

describe('religious practice', () => {
  it('older Muslims pray all five more often than younger ones, brothers and sisters alike', () => {
    for (const sex of ['male', 'female'] as const) {
      expect(share({ praysFiveDaily: true }, { sex, ageMin: 55, ageMax: 90 })).toBeGreaterThan(
        share({ praysFiveDaily: true }, { sex, ageMin: 18, ageMax: 29 }),
      )
    }
  })

  it('Arab-origin Muslims pray all five more often than Desi Muslims', () => {
    expect(share({ praysFiveDaily: true }, { ethnicities: ['arab'] })).toBeGreaterThan(
      share({ praysFiveDaily: true }, { ethnicities: ['desi'] }),
    )
  })

  it('Sunni brothers go to mosque weekly far more often than Shia brothers', () => {
    expect(share({ mosqueWeekly: true }, { sex: 'male', sects: ['sunni'] })).toBeGreaterThan(
      share({ mosqueWeekly: true }, { sex: 'male', sects: ['shia'] }) * 2.5,
    )
  })

  it('about 80% of people who pray all five go to mosque weekly', () => {
    expect(share({ mosqueWeekly: true }, { praysFiveDaily: true })).toBeCloseTo(0.8, 2)
  })

  it('praying all five and weekly mosque overlap more than chance, but never more than the rarer of the two', () => {
    for (const given of [
      {},
      { sex: 'male' },
      { sex: 'female' },
      { ageMin: 18, ageMax: 29 },
      { sects: ['shia'] },
      { nativity: ['thirdGen'] },
    ] as Partial<Filters>[]) {
      const both = share({ praysFiveDaily: true, mosqueWeekly: true }, given)
      const prays = share({ praysFiveDaily: true }, given)
      const mosque = share({ mosqueWeekly: true }, given)
      expect(both).toBeGreaterThan(prays * mosque)
      expect(both).toBeLessThanOrEqual(Math.min(prays, mosque) + 0.001)
    }
  })
})

describe('converts', () => {
  it('are nearly all US-born', () => {
    expect(share(US_BORN, { convert: 'convert' })).toBeGreaterThan(0.85)
  })

  it('are common among third-generation Black Muslims and rare among immigrants and Desi Muslims', () => {
    expect(share({ convert: 'convert' }, { ethnicities: ['black'], nativity: ['thirdGen'] })).toBeGreaterThan(0.6)
    expect(share({ convert: 'convert' }, { nativity: ['immigrant'] })).toBeLessThan(0.05)
    expect(share({ convert: 'convert' }, { ethnicities: ['desi'] })).toBeLessThan(0.08)
  })
})

describe('height depends on sex, ethnicity and birthplace', () => {
  it('ranks 5\'10"+ immigrant brothers: Black, Arab, White, Desi, Other', () => {
    const order = ['black', 'arab', 'white', 'desi', 'other'] as const
    const rates = order.map((e) => share({ heightMin: 70 }, { sex: 'male', ethnicities: [e], nativity: ['immigrant'] }))
    rates.slice(1).forEach((rate, i) => expect(rate, `${order[i + 1]} vs ${order[i]}`).toBeLessThan(rates[i]))
  })

  it('US-born brothers are taller than immigrant brothers of the same ethnicity', () => {
    for (const e of ALL_ETHNICITIES) {
      const usBorn = share({ heightMin: 70 }, { sex: 'male', ethnicities: [e], ...US_BORN })
      const immigrant = share({ heightMin: 70 }, { sex: 'male', ethnicities: [e], nativity: ['immigrant'] })
      expect(usBorn, e).toBeGreaterThan(immigrant)
    }
  })

  it("sisters 5'10\" and up are rare", () => {
    expect(share({ heightMin: 70 }, { sex: 'female' })).toBeLessThan(0.05)
  })

  it('height is the same across other traits within a sex, ethnicity and birthplace', () => {
    for (const e of ALL_ETHNICITIES) {
      const given: Partial<Filters> = { sex: 'male', ethnicities: [e], nativity: ['immigrant'] }
      const base = share({ heightMin: 70 }, given)
      const rich = share({ heightMin: 70 }, { ...given, minIncome: 100_000 })
      expect(Math.abs(rich - base)).toBeLessThan(0.01)
    }
  })
})

describe('the Bay Area', () => {
  const BAY: Partial<Filters> = { region: 'bayArea' }

  it('earns more than Muslims nationally', () => {
    expect(share({ minIncome: 100_000 }, BAY)).toBeGreaterThan(share({ minIncome: 100_000 }) * 1.5)
  })

  it('earns more than the same ethnic group nationally, except White Muslims, who are mostly Afghan there', () => {
    for (const e of ['desi', 'arab', 'black', 'other'] as const) {
      const bayArea = share({ minIncome: 100_000 }, { ...BAY, ethnicities: [e] })
      const national = share({ minIncome: 100_000 }, { ethnicities: [e] })
      expect(bayArea, `${e}: ${pct(bayArea)} vs ${pct(national)}`).toBeGreaterThan(national)
    }
  })

  it("has a clearly higher share with bachelor's degrees than Muslims nationally", () => {
    const ratio = share({ minEducation: 'bachelors' }, BAY) / share({ minEducation: 'bachelors' })
    expect(ratio).toBeGreaterThan(1.15)
    expect(ratio).toBeLessThan(2)
  })

  it('ranks $100k+ earners with Desi Muslims first and Black Muslims last', () => {
    const rate = (e: (typeof ALL_ETHNICITIES)[number]) => share({ minIncome: 100_000 }, { ...BAY, ethnicities: [e] })
    for (const e of ['arab', 'white', 'black', 'other'] as const) expect(rate('desi')).toBeGreaterThan(rate(e))
    for (const e of ['desi', 'arab', 'other'] as const) expect(rate(e)).toBeGreaterThan(rate('black'))
  })
})

describe('realistic searches', () => {
  const searches: [string, [string, Partial<Filters>][]][] = [
    [
      'a sister looking for a brother',
      [
        ['brothers 25–35', { sex: 'male', ageMin: 25, ageMax: 35 }],
        ['never married', { marital: ['neverMarried'] }],
        ["5'10\"+", { heightMin: 70 }],
        ["bachelor's+", { minEducation: 'bachelors' }],
        ['$100k+', { minIncome: 100_000 }],
        ['prays all five', { praysFiveDaily: true }],
        ['Sunni', { sects: ['sunni'] }],
      ],
    ],
    [
      'a brother looking for a sister',
      [
        ['sisters 22–30', { sex: 'female', ageMin: 22, ageMax: 30 }],
        ['never married', { marital: ['neverMarried'] }],
        ['Arab or Desi', { ethnicities: ['arab', 'desi'] }],
        ["bachelor's+", { minEducation: 'bachelors' }],
        ['prays all five', { praysFiveDaily: true }],
        ['born Muslim', { convert: 'bornMuslim' }],
      ],
    ],
  ]

  for (const [name, steps] of searches) {
    it(`${name}: narrows at every step and never reaches zero`, () => {
      let filters: Partial<Filters> = {}
      let previous = count()
      for (const [label, patch] of steps) {
        filters = { ...filters, ...patch }
        const c = count(filters)
        expect(c, `${label}: ${c} after ${previous}`).toBeLessThanOrEqual(previous)
        expect(c, label).toBeGreaterThan(0)
        previous = c
      }
    })
  }
})

// The rest of this file counts adults, because `count` pins the age floor to 18. These check
// what the app itself does, where the age slider starts at 0 and children are in the count.
describe('the age slider wide open, as the app opens it', () => {
  const asShown = (filters: Partial<Filters> = {}) => countMatching({ ...DEFAULT_FILTERS, ...filters })
  const adultsOnly = (filters: Partial<Filters> = {}) => countMatching({ ...DEFAULT_FILTERS, ...filters, ageMin: 18 })

  it('leaves children out as soon as marital status is narrowed', () => {
    // Every child is seeded never-married, so counting them would put 1.7M under-18s in the
    // answer to "how many have never married" and make it 60.8% of everyone rather than 23.2%.
    for (const status of ALL_MARITAL_STATUSES) {
      const shown = asShown({ marital: [status] })
      expect(shown, `${status}: ${shown} with children, ${adultsOnly({ marital: [status] })} without`).toBe(
        adultsOnly({ marital: [status] }),
      )
    }
  })

  it('keeps children in the count until something asks about adults', () => {
    // The headline number is every Muslim in America, so an unfiltered search must not shrink.
    expect(asShown()).toBeGreaterThan(adultsOnly())
    expect(asShown({ marital: ALL_MARITAL_STATUSES })).toBe(asShown())
  })

  it('never-married adults are a quarter of everyone, not two thirds', () => {
    const shown = asShown({ marital: ['neverMarried'] }) / asShown()
    expect(shown, `${pct(shown)} of all Muslims`).toBeLessThan(0.3)
    // ...and a bit over a third of adults, near Pew's 2017 figure for Muslim adults.
    const ofAdults = adultsOnly({ marital: ['neverMarried'] }) / adultsOnly()
    expect(ofAdults, `${pct(ofAdults)} of adults`).toBeGreaterThan(0.3)
    expect(ofAdults, `${pct(ofAdults)} of adults`).toBeLessThan(0.42)
  })
})


// The second line under the count reads "1 in 37 Muslim women aged 22-30". The pool it divides
// by is built in App.tsx from the same rule the count uses, so these check that rule holds: get
// it wrong and the figure is measured against people who were never in the running.
describe('the pool the "1 in N" line divides by', () => {
  const asApp = (filters: Partial<Filters> = {}) => countMatching({ ...DEFAULT_FILTERS, ...filters })

  it('knows which searches are about adults', () => {
    expect(impliesAdults(DEFAULT_FILTERS)).toBe(false)
    const adultOnly: Partial<Filters>[] = [
      { marital: ['neverMarried'] },
      { minEducation: 'bachelors' },
      { praysFiveDaily: true },
      { mosqueWeekly: true },
      { wearsHijab: true },
      { ownsBusiness: true },
      { heightMin: 70 },
    ]
    for (const patch of adultOnly) {
      expect(impliesAdults({ ...DEFAULT_FILTERS, ...patch }), `${Object.keys(patch)[0]}`).toBe(true)
    }
    // Income alone does not: the model gives 15-17 year olds earnings.
    expect(impliesAdults({ ...DEFAULT_FILTERS, minIncome: 50_000 })).toBe(false)
  })

  it('never counts the searcher against people who could not have matched', () => {
    // The pool is sex and age only. Whenever the count drops children, the pool must too, or
    // a search for never-married sisters is measured against girls as well.
    const search: Partial<Filters> = { sex: 'female', marital: ['neverMarried'], praysFiveDaily: true }
    const count = asApp(search)
    const poolWithChildren = asApp({ sex: 'female' })
    const poolAdultsOnly = asApp({ sex: 'female', ageMin: 18 })
    expect(count).toBeLessThanOrEqual(poolAdultsOnly)
    expect(poolAdultsOnly).toBeLessThan(poolWithChildren)
  })

  // The caption only names the pool when a rate is shown, so these two move together. An empty
  // search is its own pool: printing "of 4,499,999 Muslims in the US - 1 in 1 match" would say
  // nothing. This mirrors the rule App.tsx applies.
  const poolFor = (filters: Filters) =>
    countMatching({
      ...DEFAULT_FILTERS,
      region: filters.region,
      sex: filters.sex,
      ageMin: impliesAdults(filters) ? Math.max(filters.ageMin, 18) : filters.ageMin,
      ageMax: filters.ageMax,
    })
  const namesThePool = (filters: Filters) => {
    const count = countMatching(filters)
    const pool = poolFor(filters)
    return count > 0 && pool > 0 && pool / count >= 1.5
  }

  it('stays off an empty search, which is its own pool', () => {
    expect(poolFor(DEFAULT_FILTERS)).toBe(countMatching(DEFAULT_FILTERS))
    expect(namesThePool(DEFAULT_FILTERS)).toBe(false)
    // Picking a sex and an age range still narrows nothing the pool does not also narrow.
    const justDemographics: Filters = { ...DEFAULT_FILTERS, sex: 'male', ageMin: 25, ageMax: 35 }
    expect(poolFor(justDemographics)).toBe(countMatching(justDemographics))
    expect(namesThePool(justDemographics)).toBe(false)
  })

  it('turns on once a search narrows past its pool, and the pool stays the larger number', () => {
    const search: Filters = {
      ...DEFAULT_FILTERS,
      sex: 'male',
      ageMin: 24,
      ageMax: 31,
      minIncome: 250_000,
      praysFiveDaily: true,
    }
    expect(namesThePool(search)).toBe(true)
    // Whatever it says, the pool must be the bigger of the two or the line reads backwards.
    expect(poolFor(search)).toBeGreaterThan(countMatching(search))
  })

  it('is the age range the search asked for, not every age', () => {
    // This is the whole point: out of all Muslim men the rate is meaningless, because most of
    // them were never candidates. Narrowing the ages has to shrink the pool a long way.
    const everyAge = asApp({ sex: 'male' })
    const inRange = asApp({ sex: 'male', ageMin: 25, ageMax: 35 })
    expect(inRange).toBeLessThan(everyAge / 2)
    // And the count itself sits inside that pool, so the rate can never exceed 1 in 1.
    const count = asApp({ sex: 'male', ageMin: 25, ageMax: 35, minIncome: 250_000, ownsBusiness: true })
    expect(count).toBeGreaterThan(0)
    expect(count).toBeLessThanOrEqual(inRange)
  })
})
