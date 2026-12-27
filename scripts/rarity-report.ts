// Prints "How rare am I" for a few archetypes, to check the numbers still feel right after a
// change to the model or to the estimated rates in src/data/rarity.ts.
//   npm run rarity
import { computeRarity, EMPTY_PROFILE, formatRarity, type RarityProfile } from '../src/lib/rarity'

const n = (x: number) => (x >= 1 ? Math.round(x).toLocaleString('en-US') : x.toFixed(2))

const archetypes: [string, Partial<RarityProfile>][] = [
  ['Just a 27 year old', {}],
  ['Never married, 6ft, degree', { marital: 'neverMarried', height: 72, minEducation: 'bachelors' }],
  [
    'The rishta CV',
    { marital: 'neverMarried', height: 72, minEducation: 'bachelors', income: 150_000, praysFiveDaily: true },
  ],
  ['Masjid regular who lifts', { praysFiveDaily: true, mosqueWeekly: true, traits: ['bench225', 'trains4x'] }],
  [
    'Hafiz, fluent Arabic, teaches',
    { praysFiveDaily: true, mosqueWeekly: true, traits: ['hafiz', 'arabicFluent', 'islamicCourse', 'volunteers'] },
  ],
  [
    'Everything, everywhere',
    {
      marital: 'neverMarried',
      height: 74,
      minEducation: 'graduate',
      income: 250_000,
      praysFiveDaily: true,
      mosqueWeekly: true,
      traits: ['hafiz', 'arabicFluent', 'hajj', 'bench225', 'trains4x', 'ownsHome', 'debtFree', 'threeLanguages'],
    },
  ],
]

for (const [name, overrides] of archetypes) {
  const result = computeRarity({ ...EMPTY_PROFILE, estimate: 'realistic', age: 30, ...overrides })
  const headline = result.aloneInTheCountry
    ? 'fewer than one man left'
    : `${n(result.count)} men like him, of ${n(result.peers)} his age`
  console.log(`\n${name}`)
  console.log(`  rarer than ${formatRarity(result.rarerThan)} — ${headline}`)
  for (const step of result.steps) console.log(`    ${step.label.padEnd(26)} ${n(step.count).padStart(9)}`)
}
