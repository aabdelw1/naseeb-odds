import { describe, expect, it } from 'vitest'
import { BURST_MS, nextToken } from '../lib/useScaleShift'

const at = (unit: number, scope = 'people') => ({ unit, scope })

describe('marking a change of scale', () => {
  it('fires when the unit gets finer', () => {
    expect(nextToken(at(10_000), at(1_000), 0)).toBe(1)
  })

  it('fires when the unit gets coarser too', () => {
    // The direction that used to stay silent. Removing a filter thins the crowd out, which
    // reads as "fewer people matched" just as wrongly as the other way round.
    expect(nextToken(at(1_000), at(10_000), 0)).toBe(1)
  })

  it('gives a new token every time, so the same direction twice still replays', () => {
    // The bug this exists to stop: a flag that is already set is not a state change, React
    // does not re-render, and the animation never restarts.
    let fired = 0
    for (const [before, now] of [
      [10_000, 1_000],
      [1_000, 100],
      [100, 10],
    ] as const) {
      const next = nextToken(at(before), at(now), fired)
      expect(next).toBe(fired + 1)
      fired = next!
    }
    expect(fired).toBe(3)
  })

  it('stays quiet when the unit has not moved', () => {
    expect(nextToken(at(1_000), at(1_000), 4)).toBeNull()
  })

  it('stays quiet when the picture itself changed', () => {
    // People and map have different units by design; announcing that would be crying wolf.
    expect(nextToken(at(10_000, 'people'), at(1_000, 'map'), 0)).toBeNull()
    expect(nextToken(at(1_000, 'map'), at(10_000, 'people'), 0)).toBeNull()
  })

  it('is a burst, not a state', () => {
    // Long enough to notice, short enough that it is over before the next filter click.
    expect(BURST_MS).toBeGreaterThan(300)
    expect(BURST_MS).toBeLessThan(900)
  })
})
