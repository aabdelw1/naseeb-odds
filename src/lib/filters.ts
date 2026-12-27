import { EDUCATION_LEVELS, type Birthplace } from '../data/background'
import { ESTIMATES, type EstimateLevel } from '../data/estimates'
import {
  HIGH_EARNINGS,
  INCOME_BEYOND_SCHOOLING,
  OBESITY_BY_AGE,
  OBESITY_GRADIENT,
  OBESITY_OVERALL,
  OBESITY_RATE,
  SCHOOLING,
  SURVEY_GROUP,
} from '../data/fitness'
import {
  AGE_MAX,
  ETHNIC_GROUPS,
  HEIGHT_MAX,
  HEIGHT_MIN,
  HEIGHT_SD,
  TOTAL_POPULATION,
  US_MUSLIM_POPULATION,
  type Ethnicity,
  type Sex,
} from '../data/population'
import {
  BASE_LOGIT,
  INCOME_SLOPE,
  OWNER_SHIFT,
  REFERENCE_INCOME,
  THRESHOLD_UPLIFT,
} from '../data/relocation'
import { PRACTICE_CORRELATION } from '../data/religion'
import { ALL_MARITAL_STATUSES, type Filters, type Region } from './filterOptions'
import { bayAreaCells, CELLS, incomeShare, type Cell, type EarnerKind } from './model'
import { logit, normalCdf, sigmoid } from './stats'

export * from './filterOptions'

/** Muslims of all ages in a region under an estimate level. */
export function totalPopulation(estimate: EstimateLevel = 'realistic', region: Region = 'us'): number {
  if (region === 'bayArea') return ESTIMATES[estimate].bayAreaPopulation
  return Math.round((TOTAL_POPULATION * ESTIMATES[estimate].population) / US_MUSLIM_POPULATION)
}

/**
 * Whether a search is about adults, so children drop out of both the count and anything it is
 * compared against. Height, prayer, mosque and education are only modelled for adults, and
 * narrowing marital status means adults too: every child is seeded never-married, so counting
 * them would answer a question nobody is asking. A search that asks for none of these leaves
 * them in, because the headline count is every Muslim in America.
 */
export function impliesAdults(filters: Filters): boolean {
  return (
    heightShares(filters) !== null ||
    filters.praysFiveDaily ||
    filters.mosqueWeekly ||
    filters.wearsHijab ||
    filters.ownsBusiness ||
    filters.willingToRelocate ||
    filters.inShape ||
    filters.marital.length !== ALL_MARITAL_STATUSES.length ||
    filters.minEducation !== 'any'
  )
}

export function countMatching(filters: Filters, estimate: EstimateLevel = 'realistic'): number {
  const { population, bayAreaPopulation, practiceShift, earningsFactor } = ESTIMATES[estimate]
  const bayArea = filters.region === 'bayArea'
  const cells = bayArea ? bayAreaCells() : CELLS
  // Both cell sets are built at the realistic level; other levels scale their totals.
  const scale = bayArea
    ? bayAreaPopulation / ESTIMATES.realistic.bayAreaPopulation
    : population / US_MUSLIM_POPULATION
  const practice = (p: number) => (practiceShift === 0 ? p : sigmoid(logit(p) + practiceShift))
  const lo = filters.ageMin
  // The top of the slider means that age and older.
  const hi = filters.ageMax >= AGE_MAX ? Infinity : filters.ageMax + 1
  const ethnicities = new Set(filters.ethnicities)
  const marital = new Set(filters.marital)
  const sects = new Set(filters.sects)
  const nativity = new Set(filters.nativity)
  const minEducationRank = filters.minEducation === 'any' ? -1 : EDUCATION_LEVELS.indexOf(filters.minEducation)
  const heights = heightShares(filters)
  const adultsOnly = impliesAdults(filters)

  const earnerKind = filters.ownsBusiness ? 'owners' : 'all'
  const shape = filters.inShape ? inShapeTable(cells, earningsFactor, earnerKind) : null

  let count = 0
  for (let i = 0; i < cells.length; i++) {
    const cell = cells[i]
    const { band } = cell
    // Assume people are spread evenly across a band's years.
    const overlap = Math.min(hi, band.max) - Math.max(lo, band.min)
    if (overlap <= 0) continue
    if (adultsOnly && !cell.adult) continue
    if (filters.sex !== 'any' && cell.sex !== filters.sex) continue
    if (!ethnicities.has(cell.ethnicity) || !marital.has(cell.marital)) continue
    if (!sects.has(cell.sect) || !nativity.has(cell.nativity)) continue
    if (cell.educationRank < minEducationRank) continue

    let share = overlap / (band.max - band.min)
    if (heights) share *= heights[cell.sex][cell.ethnicity][cell.birthplace]
    // One call, not two. Asking for a business owner on $100k is a joint question: owners
    // have their own earnings curves, so P(owner) x P(income) would be wrong in both
    // directions at once. `owners` answers it from those curves directly.
    const earning = incomeShare(cell, filters.minIncome, cell.medianIncome * earningsFactor, earnerKind)
    share *= earning
    // Relocation reads the income the search is asking for, not the share above it, so it
    // goes after the income term rather than inside it.
    if (filters.willingToRelocate) {
      share *= relocationShare(cell, filters.minIncome, filters.ownsBusiness, earningsFactor)
    }
    if (shape && earning > 0) {
      // How many of the people still in the search are high earners.
      const high = filters.minIncome >= HIGH_EARNINGS ? 1 : shape.highEarning[i] / earning
      share *= high * shape.highEarners[i] + (1 - high) * shape.others[i]
    }
    const practices: number[] = []
    if (filters.praysFiveDaily) practices.push(practice(cell.praysFiveDaily))
    if (filters.mosqueWeekly) practices.push(practice(cell.mosqueWeekly))
    // Hijab only narrows the sisters: when brothers are in the pool too, they pass through
    // untouched. Converts and born Muslims cover at different rates within the same cell, so
    // follow the convert filter.
    if (filters.wearsHijab && cell.sex === 'female') {
      const hijab =
        filters.convert === 'convert'
          ? cell.wearsHijabConvert
          : filters.convert === 'bornMuslim'
            ? cell.wearsHijabBornMuslim
            : cell.wearsHijab
      practices.push(hijab === 0 ? 0 : practice(hijab))
    }
    if (practices.length > 0) share *= allPractices(practices)
    if (filters.convert !== 'any') share *= filters.convert === 'convert' ? cell.convert : 1 - cell.convert
    count += cell.weight * scale * share
  }
  return Math.round(count)
}

/** Probability of keeping every one of these practices, part way between independent and maximally overlapping. */
function allPractices(chances: number[]): number {
  return chances.reduce((both, chance) => {
    const independent = both * chance
    return independent + PRACTICE_CORRELATION * (Math.min(both, chance) - independent)
  })
}

/**
 * Share of a cell willing to move city for a marriage.
 *
 * Log-odds, so the three shifts compose and the result cannot leave (0, 1): a base per sex,
 * a slope on earnings, and a penalty for running a business. See src/data/relocation.ts, which
 * is candid that the levels here are the one guess in a model otherwise pinned to published
 * figures.
 *
 * The earnings term reads the income the SEARCH asked for, lifted by THRESHOLD_UPLIFT, and
 * never drops below the cell's own median: asking for $500k selects a different group than
 * asking for nothing, but asking for $20k of a cell that already earns $60k selects nobody new.
 *
 * `ownersOnly` is the business-owner filter. With it on, everyone counted is an owner and
 * takes the penalty; with it off the cell is a blend of owners and everyone else, so the two
 * rates are mixed in the proportion the cell actually holds. Non-earners are left at their
 * cell's rate, which probably understates them: someone with no job has none to give up.
 */
function relocationShare(cell: Cell, minIncome: number, ownersOnly: boolean, earningsFactor: number): number {
  const median = cell.medianIncome * earningsFactor
  const asked = minIncome > 0 ? minIncome * THRESHOLD_UPLIFT : 0
  const typical = Math.max(asked, median)
  if (typical <= 0) return sigmoid(BASE_LOGIT[cell.sex])
  const base = BASE_LOGIT[cell.sex] + INCOME_SLOPE * Math.log10(typical / REFERENCE_INCOME)
  const owner = sigmoid(base + OWNER_SHIFT)
  if (ownersOnly) return owner
  // Only earners can be owners, so the share carrying the penalty is the cell's owner rate
  // among earners, scaled by how many earn at all.
  const owners = cell.earners * cell.ownsBusiness
  return owners * owner + (1 - owners) * sigmoid(base)
}

/** One entry per cell, in the cells' own order. */
interface InShapeTable {
  /** Share of the cell earning HIGH_EARNINGS or more. */
  highEarning: Float64Array
  /** Share in shape among those high earners. */
  highEarners: Float64Array
  /** Share in shape among everyone else. */
  others: Float64Array
}

/** No slider changes these tables, and a dragged one recounts on every frame, so they are kept. */
const inShapeTables = new Map<string, InShapeTable>()

function inShapeTable(cells: Cell[], earningsFactor: number, kind: EarnerKind): InShapeTable {
  const key = `${cells === CELLS ? 'us' : 'bayArea'}|${earningsFactor}|${kind}`
  let table = inShapeTables.get(key)
  if (!table) {
    const rates = cells.map(inShapeRates)
    table = {
      highEarning: Float64Array.from(cells, (c) => incomeShare(c, HIGH_EARNINGS, c.medianIncome * earningsFactor, kind)),
      highEarners: Float64Array.from(rates, (r) => r.highEarners),
      others: Float64Array.from(rates, (r) => r.others),
    }
    inShapeTables.set(key, table)
  }
  return table
}

/**
 * Share of a cell that is not obese: the rate for its background and sex, moved in log-odds by how
 * far its age, its schooling and high earnings each sit from the average. See src/data/fitness.ts.
 */
function inShapeRates({ sex, ethnicity, birthplace, band, education }: Cell): { highEarners: number; others: number } {
  if (education === null) return { highEarners: 0, others: 0 }
  const age = OBESITY_BY_AGE.reduce((found, row) => (band.min >= row.minAge ? row : found))
  const gradient = OBESITY_GRADIENT[SURVEY_GROUP[ethnicity][birthplace]][sex]
  const average = logit(gradient.all)
  const obese =
    logit(OBESITY_RATE[ethnicity][birthplace][sex]) +
    (logit(age[sex]) - logit(OBESITY_OVERALL[sex])) +
    (logit(gradient[SCHOOLING[education]]) - average)
  const highEarnerShift = INCOME_BEYOND_SCHOOLING * (logit(gradient.highIncome) - average)
  return { highEarners: 1 - sigmoid(obese + highEarnerShift), others: 1 - sigmoid(obese) }
}

type HeightShares = Record<Sex, Record<Ethnicity, Record<Birthplace, number>>>

/** Share within the height range by sex, ethnicity and birthplace, or null when height isn't limited. */
function heightShares(filters: Filters): HeightShares | null {
  const noLower = filters.heightMin <= HEIGHT_MIN
  const noUpper = filters.heightMax >= HEIGHT_MAX
  if (noLower && noUpper) return null
  // Heights are whole inches, so 5'10" covers everyone from 5'9.5" to 5'10.5".
  const lower = noLower ? -Infinity : filters.heightMin - 0.5
  const upper = noUpper ? Infinity : filters.heightMax + 0.5
  const between = (mean: number, sd: number) => normalCdf((upper - mean) / sd) - normalCdf((lower - mean) / sd)
  const forSex = (sex: Sex) =>
    Object.fromEntries(
      (Object.keys(ETHNIC_GROUPS) as Ethnicity[]).map((ethnicity) => {
        const { immigrant, usBorn } = ETHNIC_GROUPS[ethnicity].meanHeight
        return [
          ethnicity,
          { immigrant: between(immigrant[sex], HEIGHT_SD[sex]), usBorn: between(usBorn[sex], HEIGHT_SD[sex]) },
        ]
      }),
    ) as Record<Ethnicity, Record<Birthplace, number>>
  return { male: forSex('male'), female: forSex('female') }
}
