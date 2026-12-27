import { describe, expect, it } from 'vitest'
import {
  CLUSTER_CORRELATION,
  RARITY_TRAITS,
  TABLE_STAKES_RATE,
  traitRate,
  VERDICTS,
  type RarityTrait,
} from '../data/rarity'
import { ESTIMATE_LEVELS } from '../data/estimates'
import { ALL_MARITAL_STATUSES, EDUCATION_STEPS, INCOME_STEPS, type MaritalStatus } from '../lib/filterOptions'
import { computeRarity, EMPTY_PROFILE, formatOneIn, formatRarity, type RarityProfile } from '../lib/rarity'

// The two things that can go wrong here are hard to see in one number, so most of this file
// sweeps every trait rather than checking a handful by hand.
//
//   1. Stacking traits that are really one fact ("squats 315" and "benches 225") must not
//      multiply as if they were separate coin flips.
//   2. Rarity must only ever point upward. A man who ticks nothing is not rare, he is everyone,
//      and nothing he can enter should make him rare for being worse off.

const profile = (overrides: Partial<RarityProfile> = {}): RarityProfile => ({ ...EMPTY_PROFILE, estimate: 'realistic', age: 30, ...overrides })
const run = (overrides: Partial<RarityProfile> = {}) => computeRarity(profile(overrides))
const baseline = run()

const traitIds = RARITY_TRAITS.map((trait) => trait.id)
const impliedBy = (a: RarityTrait, b: RarityTrait) => (a.implies ?? []).includes(b.id) || (b.implies ?? []).includes(a.id)
/** Whether a trait is uncommon enough to narrow at all at the age these tests use. */
const counts = (trait: RarityTrait) => traitRate(trait, 30, 0) < TABLE_STAKES_RATE

/** Every pair of traits sharing a cluster, skipping pairs where one already covers the other. */
const clusterPairs: [string, RarityTrait, RarityTrait][] = Object.keys(CLUSTER_CORRELATION).flatMap((cluster) => {
  const members = RARITY_TRAITS.filter((trait) => trait.cluster === cluster)
  return members.flatMap((a, i) =>
    members
      .slice(i + 1)
      .filter((b) => !impliedBy(a, b) && counts(a) && counts(b))
      .map((b): [string, RarityTrait, RarityTrait] => [cluster, a, b]),
  )
})

describe('the comparison group', () => {
  it('is men his own age, so being 34 is not an achievement', () => {
    expect(baseline.peers).toBeGreaterThan(50_000)
    expect(baseline.count).toBe(baseline.peers)
    expect(baseline.share).toBe(1)
    expect(baseline.rarerThan).toBe(0)
  })

  it.each([20, 25, 30, 35, 40, 50, 60, 70])('has plenty of men to compare with at %i', (age) => {
    const result = run({ age })
    expect(result.peers).toBeGreaterThan(1000)
    expect(result.count).toBe(result.peers)
  })

  it.each(ALL_MARITAL_STATUSES)('never makes a man rare for being %s', (marital: MaritalStatus) => {
    // The whole point: a divorced brother is measured against other divorced brothers.
    const result = run({ marital })
    expect(result.share).toBe(1)
    expect(result.rarerThan).toBe(0)
    expect(result.claimedNothing).toBe(true)
  })

  it('gives a divorced man the same standing as a never-married one for the same claims', () => {
    const claims = { height: 72, minEducation: 'bachelors' as const }
    const never = run({ ...claims, marital: 'neverMarried' })
    const divorced = run({ ...claims, marital: 'divorcedWithKids' })
    expect(divorced.share / never.share).toBeGreaterThan(0.6)
    expect(divorced.share / never.share).toBeLessThan(1.6)
  })
})

describe('every input points upward', () => {
  it.each(traitIds)('adding %s never leaves more men standing', (id) => {
    const withTrait = run({ traits: [id] })
    expect(withTrait.count).toBeLessThanOrEqual(baseline.count)
    expect(withTrait.count).toBeGreaterThan(0)
    expect(withTrait.share).toBeGreaterThan(0)
    expect(withTrait.share).toBeLessThanOrEqual(1)
  })

  it.each(RARITY_TRAITS.filter((trait) => !counts(trait)).map((trait) => trait.id))(
    'charges nothing for %s, which most men have anyway',
    (id) => {
      const result = run({ traits: [id] })
      expect(result.count).toBe(baseline.count)
      expect(result.share).toBe(1)
      expect(result.verdict).toBe('You and everyone else')
    },
  )

  it.each(RARITY_TRAITS.filter(counts).map((trait) => trait.id))('does charge for %s, which most men lack', (id) => {
    expect(run({ traits: [id] }).count).toBeLessThan(baseline.count)
  })

  it('does not call an utterly ordinary man rare, however much he ticks', () => {
    // Two languages, a sport at school, cooks, lives alone: the definition of normal.
    const ordinary = run({ traits: ['twoLanguages', 'playedSport', 'cooks', 'ownPlace'] })
    expect(ordinary.share).toBeGreaterThan(0.1)
    expect(['You and everyone else', 'Pretty normal, akhi']).toContain(ordinary.verdict)
  })

  it.each([60, 64, 66, 68, 70, 72, 74, 76])('being %i inches or taller only narrows', (height) => {
    const result = run({ height })
    expect(result.count).toBeLessThanOrEqual(baseline.count)
    expect(result.count).toBeGreaterThan(0)
  })

  it('gets rarer the taller he is, every step of the way', () => {
    const counts = [62, 64, 66, 68, 70, 72, 74, 76, 78].map((height) => run({ height }).count)
    for (let i = 1; i < counts.length; i++) expect(counts[i]).toBeLessThan(counts[i - 1])
  })

  it('gets rarer the more he earns, every step of the way', () => {
    const counts = INCOME_STEPS.filter((income) => income > 0).map((income) => run({ income }).count)
    for (let i = 1; i < counts.length; i++) expect(counts[i]).toBeLessThan(counts[i - 1])
  })

  it('gets rarer the further he went in school, every step of the way', () => {
    const counts = EDUCATION_STEPS.filter((level) => level !== 'any').map((level) => run({ minEducation: level }).count)
    for (let i = 1; i < counts.length; i++) expect(counts[i]).toBeLessThan(counts[i - 1])
  })

  it.each([
    ['prayer', { praysFiveDaily: true }],
    ['the masjid', { mosqueWeekly: true }],
    ['both', { praysFiveDaily: true, mosqueWeekly: true }],
  ])('claiming %s narrows but leaves thousands', (_, claims) => {
    const result = run(claims)
    expect(result.count).toBeLessThan(baseline.count)
    expect(result.count).toBeGreaterThan(1000)
  })

  it('narrows step by step, never widening part way through', () => {
    const { steps } = run({
      height: 72,
      minEducation: 'bachelors',
      income: 150_000,
      praysFiveDaily: true,
      mosqueWeekly: true,
      traits: ['hafiz', 'arabicFluent', 'bench225', 'squat315', 'ownsHome', 'readsBooks'],
    })
    expect(steps.length).toBe(11)
    for (let i = 1; i < steps.length; i++) expect(steps[i].count).toBeLessThanOrEqual(steps[i - 1].count)
  })
})

describe('traits that are really one fact', () => {
  it.each(clusterPairs)('%s: having both %s and %s costs less than two separate coin flips', (_, a, b) => {
    const onlyA = run({ traits: [a.id] }).count
    const onlyB = run({ traits: [b.id] }).count
    const both = run({ traits: [a.id, b.id] }).count
    const asIfUnrelated = (onlyA * onlyB) / baseline.count
    expect(both).toBeGreaterThan(asIfUnrelated)
    expect(both).toBeLessThanOrEqual(Math.min(onlyA, onlyB))
  })

  it('charges almost nothing for the second and third lift', () => {
    const bench = run({ traits: ['bench225'] }).count
    const two = run({ traits: ['bench225', 'squat315'] }).count
    const three = run({ traits: ['bench225', 'squat315', 'deadlift405'] }).count
    // Squatting 315 on top of a 225 bench should cost far less than the bench did.
    expect(two / bench).toBeGreaterThan(0.5)
    expect(three / two).toBeGreaterThan(0.5)
    expect(three).toBeLessThan(bench)
  })

  it.each([
    ['hafiz', 'tenJuz'],
    ['threeLanguages', 'twoLanguages'],
    ['ownsHome', 'ownPlace'],
  ])('does not charge for %s and %s twice', (strong, weak) => {
    expect(run({ traits: [strong, weak] }).count).toBeCloseTo(run({ traits: [strong] }).count, 6)
    expect(run({ traits: [weak, strong] }).count).toBeCloseTo(run({ traits: [strong] }).count, 6)
  })

  it('multiplies an independent trait in flat, since nothing else predicts it', () => {
    // Keeping his hair at 50 is uncommon enough to count, and unrelated to anything else here.
    const trait = RARITY_TRAITS.find((candidate) => candidate.id === 'fullHair')!
    const at50 = computeRarity({ ...EMPTY_PROFILE, estimate: 'realistic', age: 50, traits: ['fullHair'] })
    const peers50 = computeRarity({ ...EMPTY_PROFILE, estimate: 'realistic', age: 50 })
    expect(at50.count / peers50.count).toBeCloseTo(traitRate(trait, 50, 0), 4)
  })

  it('still treats traits from different groups as unrelated', () => {
    const lifts = run({ traits: ['bench225'] }).count
    const reads = run({ traits: ['readsBooks'] }).count
    const both = run({ traits: ['bench225', 'readsBooks'] }).count
    expect(both).toBeCloseTo((lifts * reads) / baseline.count, 0)
  })
})

describe('traits from the same walk of life', () => {
  // The gym stack was the worst case: a man said he trains four days a week and the bench was
  // still charged at its full standalone 5%, as if the two had nothing to do with each other.
  it('charges much less for a lift once he has said he trains', () => {
    const cost = (claims: string[], added: string) =>
      run({ traits: [...claims, added] }).count / run({ traits: claims }).count
    const cold = cost([], 'bench225')
    const trained = cost(['trains4x'], 'bench225')
    expect(trained).toBeGreaterThan(cold * 3)
    expect(trained).toBeGreaterThan(0.2)
  })

  it('leaves a whole gym stack about as rare as its rarest part', () => {
    const everything = run({ traits: ['trains4x', 'bench225', 'squat315', 'deadlift405', 'playedSport'] }).count
    const rarest = run({ traits: ['deadlift405'] }).count
    // Rarer than the deadlift alone, but nothing like five separate coin flips.
    expect(everything).toBeLessThan(rarest)
    expect(everything).toBeGreaterThan(rarest * 0.4)
  })

  it.each([
    ['body', ['trains4x', 'bench225']],
    ['deen', ['hajj', 'arabicFluent']],
    ['money', ['ownsBusiness', 'debtFree']],
    ['life', ['readsBooks', 'instrument']],
  ])('has %s traits overlap rather than multiply', (_, [first, second]) => {
    const both = run({ traits: [first, second] }).count
    const asIfUnrelated = (run({ traits: [first] }).count * run({ traits: [second] }).count) / baseline.count
    expect(both).toBeGreaterThan(asIfUnrelated)
  })

  it('still treats a bench press and a book as unrelated', () => {
    const both = run({ traits: ['bench225', 'readsBooks'] }).count
    const asIfUnrelated = (run({ traits: ['bench225'] }).count * run({ traits: ['readsBooks'] }).count) / baseline.count
    expect(both).toBeCloseTo(asIfUnrelated, 0)
  })

  it('gives the same answer however he ticks them', () => {
    const forwards = run({ traits: ['trains4x', 'bench225', 'squat315', 'playedSport', 'readsBooks'] }).count
    const backwards = run({ traits: ['readsBooks', 'playedSport', 'squat315', 'bench225', 'trains4x'] }).count
    expect(backwards).toBeCloseTo(forwards, 6)
  })
})

describe('traits that depend on his age or his wallet', () => {
  it.each([
    ['ownsHome', 24, 45],
    ['ownPlace', 22, 40],
    ['ownsCar', 22, 50],
    ['hajj', 25, 60],
    ['ownsBusiness', 22, 50],
    ['tenCountries', 22, 50],
  ])('%s is rarer for a man of %i than one of %i', (id, young, old) => {
    const rateYoung = run({ age: young, traits: [id] }).share
    const rateOld = run({ age: old, traits: [id] }).share
    expect(rateYoung).toBeLessThan(rateOld)
  })

  it.each([
    ['fullHair', 25, 55],
    ['lean', 25, 55],
    ['sub7Mile', 25, 55],
  ])('%s is commoner for a man of %i than one of %i', (id, young, old) => {
    expect(run({ age: young, traits: [id] }).share).toBeGreaterThan(run({ age: old, traits: [id] }).share)
  })

  it.each(['ownsHome', 'prestigeJob', 'debtFree', 'tenCountries', 'ownsBusiness'])(
    '%s costs a high earner less, because it is expected of him',
    (id) => {
      // Owning a home on $250k is ordinary; owning one on an average wage is not.
      const poorer = run({ income: 50_000, traits: [id] })
      const richer = run({ income: 250_000, traits: [id] })
      const costOf = (result: ReturnType<typeof run>) => {
        const steps = result.steps
        return steps[steps.length - 1].count / steps[steps.length - 2].count
      }
      expect(costOf(richer)).toBeGreaterThan(costOf(poorer))
    },
  )

  it('lets a national rate shift an age curve instead of being overridden by it', () => {
    // `byAge` used to replace the rate outright, so `generalRate` on a trait with an age curve
    // was dead: running a business came out identical for Muslim men and for all American men.
    const business = RARITY_TRAITS.find((t) => t.id === 'ownsBusiness')!
    expect(business.generalRate).toBeDefined()
    expect(business.byAge).toBeDefined()
    for (const age of [25, 35, 50, 65]) {
      const muslim = traitRate(business, age, 0)
      const everyone = traitRate(business, age, 0, 'any', true)
      expect(everyone).toBeLessThan(muslim)
      expect(everyone / muslim).toBeCloseTo(business.generalRate! / business.rate, 6)
    }
  })

  it('keeps a national rate exact on a trait with no age curve', () => {
    for (const id of ['twoLanguages', 'threeLanguages']) {
      const trait = RARITY_TRAITS.find((t) => t.id === id)!
      expect(trait.byAge).toBeUndefined()
      expect(traitRate(trait, 30, 0, 'any', true)).toBeCloseTo(trait.generalRate!, 10)
    }
  })

  it('does not scale a conditional rate down for the general population', () => {
    // Conditioning on a high wage washes out the gap between populations: a man earning $250k
    // from a business owns it either way, so the given-income step is not shifted.
    const business = RARITY_TRAITS.find((t) => t.id === 'ownsBusiness')!
    expect(traitRate(business, 40, 250_000, 'any', true)).toBeCloseTo(
      traitRate(business, 40, 250_000, 'any', false),
      10,
    )
  })

  it('does not let a conditional rate wander outside a believable share', () => {
    for (const trait of RARITY_TRAITS) {
      for (const age of [18, 25, 30, 40, 55, 70]) {
        for (const income of INCOME_STEPS) {
          const rate = traitRate(trait, age, income)
          expect(rate).toBeGreaterThan(0)
          expect(rate).toBeLessThanOrEqual(0.95)
        }
      }
    }
  })
})

describe('things he has already told us', () => {
  // A doctor earning $250k is one fact about him, not two, so the job must stop costing him
  // once the wage already implies it.
  it('stops charging for a prestige job once the wage already says it', () => {
    const cost = (claims: Partial<RarityProfile>) => {
      const withJob = run({ ...claims, traits: ['prestigeJob'] }).count
      return withJob / run(claims).count
    }
    expect(cost({})).toBeLessThan(0.2)
    expect(cost({ income: 100_000 })).toBeGreaterThan(cost({}))
    expect(cost({ income: 250_000 })).toBe(1)
    expect(cost({ minEducation: 'graduate', income: 250_000 })).toBe(1)
  })

  it('charges less for a prestige job the further he went in school', () => {
    const cost = (education: 'any' | 'bachelors' | 'graduate') => {
      const claims = { minEducation: education } as Partial<RarityProfile>
      return run({ ...claims, traits: ['prestigeJob'] }).count / run(claims).count
    }
    expect(cost('bachelors')).toBeGreaterThan(cost('any'))
    expect(cost('graduate')).toBeGreaterThan(cost('bachelors'))
  })

  it.each(['readsBooks', 'readsDaily'])('charges less for %s the further he went in school', (id) => {
    const cost = (education: 'any' | 'graduate') => {
      const claims = { minEducation: education } as Partial<RarityProfile>
      return run({ ...claims, traits: [id] }).count / run(claims).count
    }
    expect(cost('graduate')).toBeGreaterThan(cost('any'))
  })

  it.each(RARITY_TRAITS.filter((trait) => trait.givenEducation).map((trait) => trait.id))(
    '%s never gets rarer as he gains education',
    (id) => {
      const trait = RARITY_TRAITS.find((candidate) => candidate.id === id)!
      const ladder: ('any' | 'highSchool' | 'someCollege' | 'bachelors' | 'graduate')[] = [
        'any',
        'highSchool',
        'someCollege',
        'bachelors',
        'graduate',
      ]
      const rates = ladder.map((level) => traitRate(trait, 30, 0, level))
      for (let i = 1; i < rates.length; i++) expect(rates[i]).toBeGreaterThanOrEqual(rates[i - 1])
    },
  )
})

describe('an ordinary brother is told he is ordinary', () => {
  it('tells a man who claims nothing that he is everyone', () => {
    expect(baseline.verdict).toBe('You and everyone else')
    expect(baseline.claimedNothing).toBe(true)
  })

  it.each([
    ['5\'7", some college, $40k', { height: 67, minEducation: 'someCollege' as const, income: 25_000 }],
    ['high school and nothing else', { minEducation: 'highSchool' as const }],
    ['average height only', { height: 68 }],
    ['one common trait', { traits: ['playedSport'] }],
    ['two common traits', { traits: ['playedSport', 'twoLanguages'] }],
    ['owns a car at 45', { age: 45, traits: ['ownsCar'] }],
  ])('does not call %s rare', (_, claims) => {
    const result = run(claims)
    expect(result.share).toBeGreaterThan(0.1)
    expect(['You and everyone else', 'Pretty normal, akhi', 'Above average']).toContain(result.verdict)
  })

  it.each([
    ['the rishta CV', { height: 72, minEducation: 'bachelors' as const, income: 150_000, praysFiveDaily: true }],
    ['hafiz who lifts', { praysFiveDaily: true, traits: ['hafiz', 'arabicFluent', 'bench225'] }],
    ['rich, tall and practising', { height: 74, income: 250_000, praysFiveDaily: true, mosqueWeekly: true }],
  ])('does call %s rare', (_, claims) => {
    const result = run(claims)
    expect(result.share).toBeLessThan(0.01)
    expect(['Genuinely rare', 'Certified unicorn', 'There is nobody else, akhi']).toContain(result.verdict)
  })

  it('runs out of men when he claims everything at once', () => {
    const everything = run({
      height: 76,
      minEducation: 'graduate',
      income: 250_000,
      praysFiveDaily: true,
      mosqueWeekly: true,
      traits: traitIds,
    })
    expect(everything.aloneInTheCountry).toBe(true)
    expect(everything.count).toBeGreaterThanOrEqual(0)
    expect(everything.verdict).toBe('There is nobody else, akhi')
  })
})

describe('one claim against another', () => {
  // Who is rarer, the man who owns a home or the man on $200k? The engine answers by how common
  // each thing is, so these spell out the orderings a reader would expect.
  it.each([
    ['earning $250k', { income: 250_000 }, 'owning a home', { traits: ['ownsHome'] }],
    ['earning $150k', { income: 150_000 }, 'having a degree', { minEducation: 'bachelors' as const }],
    ['being a hafiz', { traits: ['hafiz'] }, 'praying all five', { praysFiveDaily: true }],
    ['deadlifting 405', { traits: ['deadlift405'] }, 'having played a sport', { traits: ['playedSport'] }],
    ['being 6\'4"', { height: 76 }, 'being 6\'0"', { height: 72 }],
    ['a graduate degree', { minEducation: 'graduate' as const }, 'some college', { minEducation: 'someCollege' as const }],
    ['reading every day', { traits: ['readsDaily'] }, 'reading 12 books a year', { traits: ['readsBooks'] }],
    ['three languages', { traits: ['threeLanguages'] }, 'two languages', { traits: ['twoLanguages'] }],
    ['being a doctor or lawyer', { traits: ['prestigeJob'] }, 'owning his car', { traits: ['ownsCar'] }],
  ])('%s is rarer than %s', (_, rarer, __, commoner) => {
    expect(run(rarer).count).toBeLessThan(run(commoner).count)
  })

  it('counts a tall rich brother as rarer than a tall one alone', () => {
    const tall = run({ height: 74 }).count
    expect(run({ height: 74, income: 150_000 }).count).toBeLessThan(tall)
  })
})

describe('how hopeful the figures are', () => {
  const claims = { height: 71, minEducation: 'bachelors' as const, income: 100_000, praysFiveDaily: true }

  it('counts more men the more generous the estimate', () => {
    const counts = ESTIMATE_LEVELS.map((estimate) => run({ ...claims, estimate }).count)
    for (let i = 1; i < counts.length; i++) expect(counts[i]).toBeGreaterThan(counts[i - 1])
  })

  it('compares against more men the more generous the estimate', () => {
    const peers = ESTIMATE_LEVELS.map((estimate) => run({ estimate }).peers)
    for (let i = 1; i < peers.length; i++) expect(peers[i]).toBeGreaterThan(peers[i - 1])
  })

  it.each(ESTIMATE_LEVELS)('still leaves him about as rare under %s', (estimate) => {
    // The total moves, so the count moves with it; where he stands barely shifts.
    const share = run({ ...claims, estimate }).share
    expect(share).toBeGreaterThan(run({ ...claims, estimate: 'realistic' }).share * 0.5)
    expect(share).toBeLessThan(run({ ...claims, estimate: 'realistic' }).share * 2)
  })
})

describe('counting every man in America', () => {
  const everyone = (o: Partial<RarityProfile> = {}) => run({ audience: 'everyone', ...o })

  it('compares him with a far bigger country', () => {
    expect(everyone().peers).toBeGreaterThan(100_000_000)
    expect(everyone().peers).toBeGreaterThan(run().peers * 50)
  })

  it.each([
    ["a bachelor's degree", { minEducation: 'bachelors' as const }, 0.28, 0.38],
    ['a graduate degree', { minEducation: 'graduate' as const }, 0.08, 0.17],
    ["being 5'9\" or taller", { height: 69 }, 0.5, 0.65],
    ['earning $100k+', { income: 100_000 }, 0.07, 0.2],
  ])('puts %s within a believable share of American men', (_, claims, low, high) => {
    const share = everyone(claims).share
    expect(share).toBeGreaterThan(low)
    expect(share).toBeLessThan(high)
  })

  it('counts about a third of American men as never married', () => {
    // Marital status picks the comparison group rather than narrowing, so it shows up in the
    // peers rather than in the share.
    const neverMarried = everyone({ marital: 'neverMarried' })
    expect(neverMarried.share).toBe(1)
    const slice = neverMarried.peers / everyone().peers
    expect(slice).toBeGreaterThan(0.25)
    expect(slice).toBeLessThan(0.4)
  })

  it('ignores deen entirely, since it has no meaning for everyone', () => {
    const plain = everyone({ height: 72 })
    const withDeen = everyone({ height: 72, praysFiveDaily: true, mosqueWeekly: true, traits: ['hafiz', 'hajj'] })
    expect(withDeen.count).toBe(plain.count)
    expect(withDeen.steps.map((step) => step.label)).toEqual(plain.steps.map((step) => step.label))
  })

  it('still counts the traits that apply to anyone', () => {
    expect(everyone({ traits: ['bench225'] }).count).toBeLessThan(everyone().count)
    expect(everyone({ traits: ['readsBooks'] }).count).toBeLessThan(everyone().count)
  })

  it('knows a second language is ordinary for Muslims and uncommon for everyone else', () => {
    // 70% of Muslim men against roughly a fifth of American men.
    expect(run({ traits: ['twoLanguages'] }).share).toBe(1)
    expect(everyone({ traits: ['twoLanguages'] }).share).toBeLessThan(0.3)
  })

  it('narrows the same way as the Muslim count does', () => {
    const counts = [66, 70, 74].map((height) => everyone({ height }).count)
    for (let i = 1; i < counts.length; i++) expect(counts[i]).toBeLessThan(counts[i - 1])
  })
})

describe('the numbers it prints', () => {
  it('never reports a share outside nought to one, whatever is thrown at it', () => {
    const cases: Partial<RarityProfile>[] = [
      {},
      { age: AGE_EDGE_LOW },
      { age: AGE_EDGE_HIGH },
      { height: 56 },
      { height: 80 },
      { income: 250_000, height: 80, minEducation: 'graduate', traits: traitIds },
      { traits: ['nonsense'] },
    ]
    for (const claims of cases) {
      const result = run(claims)
      expect(result.share).toBeGreaterThanOrEqual(0)
      expect(result.share).toBeLessThanOrEqual(1)
      expect(result.rarerThan).toBeGreaterThanOrEqual(0)
      expect(result.rarerThan).toBeLessThanOrEqual(1)
      expect(Number.isFinite(result.count)).toBe(true)
      expect(result.count).toBeGreaterThanOrEqual(0)
    }
  })

  it('ignores traits it has never heard of', () => {
    expect(run({ traits: ['benchesAFreightTrain'] }).count).toBe(baseline.count)
  })

  it('shows enough decimals to never round up to 100%', () => {
    expect(formatRarity(0.5)).toBe('50.0%')
    expect(formatRarity(0.99)).toBe('99.0%')
    expect(formatRarity(0.999_91)).toBe('99.99%')
    expect(Number.parseFloat(formatRarity(0.999_999_999))).toBeLessThan(100)
  })

  it.each([
    [0.5, '1 in 2'],
    [0.01, '1 in 100'],
    [0.000_1, '1 in 10,000'],
    [0, 'fewer than 1 in a million'],
  ])('writes a share of %s as %s', (share, expected) => {
    expect(formatOneIn(share)).toBe(expected)
  })

  it('has verdict bands in order, ending with a catch-all', () => {
    for (let i = 1; i < VERDICTS.length; i++) expect(VERDICTS[i].below).toBeGreaterThan(VERDICTS[i - 1].below)
    expect(VERDICTS[VERDICTS.length - 1].below).toBe(Infinity)
  })
})

describe('the trait table itself', () => {
  it('has unique ids and believable rates', () => {
    expect(new Set(traitIds).size).toBe(traitIds.length)
    for (const trait of RARITY_TRAITS) {
      expect(trait.rate).toBeGreaterThan(0)
      expect(trait.rate).toBeLessThan(1)
      expect(trait.basis).toMatch(/Estimated|CDC|Pew|ISPU|Census|Gallup|BLS|quota/)
      for (const implied of trait.implies ?? []) expect(traitIds).toContain(implied)
    }
  })

  it('never has a trait that implies another yet is commoner than it', () => {
    for (const trait of RARITY_TRAITS) {
      for (const implied of trait.implies ?? []) {
        const weaker = RARITY_TRAITS.find((other) => other.id === implied)!
        expect(trait.rate).toBeLessThanOrEqual(weaker.rate)
      }
    }
  })

  it('keeps age bands and income steps in order', () => {
    for (const trait of RARITY_TRAITS) {
      const ages = (trait.byAge ?? []).map((band) => band.from)
      expect([...ages].sort((a, b) => a - b)).toEqual(ages)
      const incomes = (trait.givenIncome ?? []).map((step) => step.atLeast)
      expect([...incomes].sort((a, b) => a - b)).toEqual(incomes)
    }
  })

  it('names a cluster correlation for every cluster in use', () => {
    for (const trait of RARITY_TRAITS) {
      if (trait.cluster) expect(CLUSTER_CORRELATION[trait.cluster]).toBeGreaterThan(0)
    }
  })
})

const AGE_EDGE_LOW = 18
const AGE_EDGE_HIGH = 90
