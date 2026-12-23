import { describe, expect, it } from 'vitest'
import css from '../styles.css?raw'
import type { FunnelStep } from '../lib/funnel'
import {
  mergeRows,
  ROW_ENTER_MS,
  ROW_EXIT_MS,
  ROW_SLIDE_MS,
  type FunnelRow,
} from '../lib/funnelRows'

const step = (key: string, kept = 0.5): FunnelStep => ({ key, label: key, count: 100, kept })
const present = (...keys: string[]): FunnelRow[] =>
  keys.map((key) => ({ step: step(key), leaving: false }))
const keysOf = (rows: FunnelRow[]) => rows.map((row) => row.step.key)
const leavingOf = (rows: FunnelRow[]) => rows.filter((row) => row.leaving).map((r) => r.step.key)

describe('which funnel rows are on screen', () => {
  it('holds on to a row whose filter has gone, so it can be seen leaving', () => {
    const rows = mergeRows(present('all', 'sex', 'height'), [step('all'), step('sex')])
    expect(keysOf(rows)).toEqual(['all', 'sex', 'height'])
    expect(leavingOf(rows)).toEqual(['height'])
  })

  it('leaves a row where it sat, so the list folds from the right place', () => {
    const rows = mergeRows(present('all', 'sex', 'age', 'height'), [
      step('all'),
      step('sex'),
      step('height'),
    ])
    // Not pushed to the end: "age" was third and it folds away from third.
    expect(keysOf(rows)).toEqual(['all', 'sex', 'age', 'height'])
    expect(leavingOf(rows)).toEqual(['age'])
  })

  it('takes the new numbers for every row that stayed', () => {
    const rows = mergeRows(present('all', 'sex'), [step('all', 1), step('sex', 0.46)])
    expect(rows.map((row) => row.step.kept)).toEqual([1, 0.46])
  })

  it('brings a row back rather than leaving it to fold away', () => {
    const going = mergeRows(present('all', 'height'), [step('all')])
    expect(leavingOf(going)).toEqual(['height'])
    const back = mergeRows(going, [step('all'), step('height')])
    expect(leavingOf(back)).toEqual([])
    expect(keysOf(back)).toEqual(['all', 'height'])
  })

  it('lets several go at once', () => {
    const rows = mergeRows(present('all', 'sex', 'age', 'height'), [step('all')])
    expect(leavingOf(rows)).toEqual(['sex', 'age', 'height'])
  })

  it('adds rows that were not there before', () => {
    const rows = mergeRows(present('all'), [step('all'), step('sex')])
    expect(keysOf(rows)).toEqual(['all', 'sex'])
    expect(leavingOf(rows)).toEqual([])
  })

  it('never loses or duplicates a row', () => {
    const rows = mergeRows(present('all', 'sex', 'age'), [step('all'), step('age'), step('biz')])
    expect(new Set(keysOf(rows)).size).toBe(rows.length)
    for (const key of ['all', 'sex', 'age', 'biz']) expect(keysOf(rows)).toContain(key)
  })

  it('copes with everything going at once', () => {
    const rows = mergeRows(present('all', 'sex'), [])
    expect(leavingOf(rows)).toEqual(['all', 'sex'])
  })

  /*
   * The JS holds a row for exactly as long as the CSS takes to get rid of it. Too short and
   * the row is torn out mid-fade; too long and a gap sits in the list after it has gone.
   */
  it('holds a leaving row until its bar has run down and the row has folded', () => {
    const block = css.slice(
      css.indexOf('.funnel-row--leaving {'),
      css.indexOf('@keyframes funnel-row-out'),
    )
    // The fold is held back by the slide, so the bar empties before the row goes.
    expect(block).toContain(`animation: funnel-row-out ${ROW_EXIT_MS}ms ease ${ROW_SLIDE_MS}ms`)
  })

  it('gives the bar the time the CSS takes to slide it', () => {
    const fill = css.slice(css.indexOf('.funnel-fill {'), css.indexOf('.funnel-fill--brother'))
    expect(fill).toContain(`transform ${ROW_SLIDE_MS}ms`)
  })

  it('waits for the row to arrive before letting its bar move', () => {
    const row = css.slice(css.indexOf('.funnel-row {'), css.indexOf('@keyframes funnel-row-in'))
    expect(row).toContain(`animation: funnel-row-in ${ROW_ENTER_MS}ms`)
  })
})
