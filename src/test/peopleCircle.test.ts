import { describe, expect, it } from 'vitest'
import { layoutCircle } from '../components/PeopleCircle'

const VIEW = 1000
const TOTAL = 5_500_000

/** The drawn disc as a share of the square box it sits in. */
const fillOfBox = (count: number) => (layoutCircle(count, TOTAL).radius * 2) / VIEW

describe('the people circle', () => {
  it('never shrinks to a speck in the middle of an empty box', () => {
    // The box is a fixed square, so a small radius is not read as "narrowed", it is read as
    // broken: the disc floats in a large gap. A realistic search is a thousandth of the
    // population or less, and those used to draw at a third of the box.
    for (const count of [TOTAL, 550_000, 12_276, 5_500, 550, 40, 1]) {
      expect(fillOfBox(count), `${count} people`).toBeGreaterThan(0.55)
    }
  })

  it('still fills the box when nothing is filtered out', () => {
    expect(fillOfBox(TOTAL)).toBeGreaterThan(0.9)
  })

  it('does get visibly smaller as the pool narrows', () => {
    // The point of the shrink survives the floor above: a tenth of the population is clearly
    // smaller than all of it.
    expect(fillOfBox(550_000)).toBeLessThan(fillOfBox(TOTAL) - 0.1)
    expect(fillOfBox(55_000)).toBeLessThan(fillOfBox(550_000))
  })

  it('never grows as the count falls', () => {
    let previous = Infinity
    for (let count = TOTAL; count >= 1; count = Math.floor(count / 2)) {
      const radius = layoutCircle(count, TOTAL).radius
      expect(radius, `${count} people`).toBeLessThanOrEqual(previous + 1e-9)
      previous = radius
    }
  })

  it('keeps the icons countable and the unit a power of ten', () => {
    for (const count of [TOTAL, 550_000, 55_000, 12_276, 5_500, 550, 40, 7, 1]) {
      const { icons, unit } = layoutCircle(count, TOTAL)
      expect(icons, `${count} icons`).toBeLessThanOrEqual(600)
      expect(icons).toBeGreaterThan(0)
      expect(Math.log10(unit) % 1).toBe(0)
      // One icon per `unit` people, give or take the rounding.
      expect(Math.abs(icons - count / unit)).toBeLessThanOrEqual(0.5)
    }
  })

  it('draws nothing at all for an empty pool', () => {
    const { icons } = layoutCircle(0, TOTAL)
    expect(icons).toBe(0)
  })

  it('shows one man as a single icon standing for one person', () => {
    const { icons, unit } = layoutCircle(1, TOTAL)
    expect(icons).toBe(1)
    expect(unit).toBe(1)
  })

  it('never packs icons tighter than they can be drawn', () => {
    for (const count of [TOTAL, 55_000, 12_276, 550, 40]) {
      const { radius, icons, iconSize } = layoutCircle(count, TOTAL)
      // Area the icons take up cannot exceed the disc they sit in.
      expect(icons * iconSize ** 2).toBeLessThanOrEqual(Math.PI * radius ** 2 * 1.05)
      expect(iconSize).toBeGreaterThan(0)
    }
  })
})
