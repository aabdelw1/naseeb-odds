import { describe, expect, it } from 'vitest'
import notMarried from '../../public/why-am-i-not-married/index.html?raw'
import stillSingle from '../../public/why-am-i-still-single/index.html?raw'
import { countMatching, DEFAULT_FILTERS, type Filters } from '../lib/filters'

// The guides are plain HTML, so nothing else notices when a change to the model leaves their
// numbers behind. Each ladder adds one filter per rung to every brother aged 26 to 30.

const BROTHERS: Filters = { ...DEFAULT_FILTERS, sex: 'male', ageMin: 26, ageMax: 30 }
const PRAYS = { praysFiveDaily: true }
const MOSQUE = { mosqueWeekly: true }
const NEVER_MARRIED: Partial<Filters> = { marital: ['neverMarried'] }
const DEGREE: Partial<Filters> = { minEducation: 'bachelors' }
const SIX_FIGURES = { minIncome: 100_000 }

function expectLadder(page: string, rungs: Partial<Filters>[]) {
  const pool = countMatching(BROTHERS)
  let filters = BROTHERS
  const expected = [{}, ...rungs].map((rung) => {
    filters = { ...filters, ...rung }
    return countMatching(filters)
  })
  const counts = [...page.matchAll(/<span class="left">([\d,]+)<\/span>/g)].map((m) => Number(m[1].replace(/,/g, '')))
  expect(counts).toEqual(expected)
  const odds = [...page.matchAll(/<div class="odds">1 in (\d+)<\/div>/g)].map((m) => Number(m[1]))
  expect(odds).toEqual(expected.slice(1).map((count) => Math.round(pool / count)))
}

describe('the numbers in the marriage guides', () => {
  it("match the model in the brothers' ladder", () => {
    expectLadder(stillSingle, [NEVER_MARRIED, PRAYS, MOSQUE, DEGREE, SIX_FIGURES])
  })

  it("match the model in the sisters' ladder", () => {
    expectLadder(notMarried, [{ heightMin: 70 }, DEGREE, SIX_FIGURES, PRAYS, MOSQUE, NEVER_MARRIED])
  })

  it('match the model for brothers who pray all five and attend weekly', () => {
    const both = countMatching({ ...BROTHERS, ...PRAYS, ...MOSQUE }) / countMatching(BROTHERS)
    expect(stillSingle).toContain(`<b>${(100 * both).toFixed(1)}%</b>`)
  })
})
