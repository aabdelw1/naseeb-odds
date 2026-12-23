import { describe, expect, it } from 'vitest'
import { MODEL_FIT } from '../data/modelFit'
import { buildModel, CELLS } from '../lib/model'

// The site builds its population from a saved fit instead of working it out on every visit. That
// is only safe while the saved fit is what the figures in src/data still lead to.

describe('the saved model fit', () => {
  const fresh = buildModel()

  it('matches what the published figures lead to (if not, run `npm run fit`)', () => {
    const flat = (fit: typeof MODEL_FIT) =>
      [fit.weights, fit.prayer, fit.mosque, fit.hijab, Object.values(fit.earnings)].flat(3) as number[]
    const [saved, now] = [flat(MODEL_FIT), flat(fresh.fit)]
    expect(saved.length).toBe(now.length)
    saved.forEach((value, i) => expect(value).toBeCloseTo(now[i], 9))
  })

  it('gives every cell the numbers a full calibration does', () => {
    expect(CELLS.length).toBe(fresh.cells.length)
    let worst = 0
    CELLS.forEach((cell, i) => {
      for (const key of Object.keys(cell) as (keyof typeof cell)[]) {
        const [saved, now] = [cell[key], fresh.cells[i][key]]
        if (typeof saved === 'number' && typeof now === 'number') {
          worst = Math.max(worst, Math.abs(saved - now) / Math.max(1e-9, Math.abs(now)))
        } else if (saved !== now) throw new Error(`cell ${i} differs in ${key}`)
      }
    })
    expect(worst).toBeLessThan(1e-9)
  })
})
