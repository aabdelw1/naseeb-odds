import { useEffect, useRef, useState } from 'react'
import type { FunnelStep } from './funnel'

/**
 * Which funnel rows are on screen, including ones that have been filtered away but have not
 * finished leaving.
 *
 * A row that simply vanishes the moment its filter is turned off takes its answer with it:
 * the list jumps, everything below shifts up, and the one thing you wanted to know - how much
 * that filter was costing - is gone before you can read it. So a row leaves in two beats. Its
 * bar runs down to nothing first, which is the filter giving its people back, and only then
 * does the row itself fold away.
 *
 * Arriving is the same sentence the other way round: the row opens and fades in, and once it
 * is there its bar runs out to where it belongs. A bar that slid in while the row was still
 * sliding down would be two movements at once and read as neither.
 *
 * React unmounts a row as soon as it leaves the list, so the leaving ones are kept here until
 * their animation is done. These are kept in step with the CSS by a test.
 */
export interface FunnelRow {
  step: FunnelStep
  leaving: boolean
}

export interface LiveRow extends FunnelRow {
  /** The bar's width right now, 0 to 1. Zero until the row is in, and again once it leaves. */
  fill: number
}

/** The row opening and fading in, before its bar is allowed to move. */
export const ROW_ENTER_MS = 380
/** The bar running to its place, or back to nothing. */
export const ROW_SLIDE_MS = 620
/** The row folding away, once its bar has gone. */
export const ROW_EXIT_MS = 300
/** Each row a beat after the one above it. */
export const ROW_STAGGER_MS = 45

/**
 * The rows to draw, given the rows already drawn and the search as it now stands.
 *
 * A row that has gone is put back where it was rather than at the end, so the list folds up
 * from the place the filter actually sat.
 */
export function mergeRows(previous: FunnelRow[], steps: FunnelStep[]): FunnelRow[] {
  const wanted = new Set(steps.map((step) => step.key))
  const rows: FunnelRow[] = steps.map((step) => ({ step, leaving: false }))
  previous.forEach((row, index) => {
    if (wanted.has(row.step.key)) return
    rows.splice(Math.min(index, rows.length), 0, { step: row.step, leaving: true })
  })
  return rows
}

export function useFunnelRows(steps: FunnelStep[]): LiveRow[] {
  const [rows, setRows] = useState<FunnelRow[]>(() =>
    steps.map((step) => ({ step, leaving: false })),
  )
  // The rows that have finished arriving and may move their bars.
  const [ready, setReady] = useState<string[]>([])
  const timers = useRef(new Map<string, number>())

  useEffect(() => {
    setRows((current) => mergeRows(current, steps))
  }, [steps])

  // Hold a row that has gone until its bar has run down and the row has folded away.
  useEffect(() => {
    if (!rows.some((row) => row.leaving)) return
    const timer = setTimeout(() => {
      setRows((current) => current.filter((row) => !row.leaving))
      // Forget it, so turning the same filter back on plays the arrival again.
      setReady((current) =>
        current.filter((key) => rows.some((row) => row.step.key === key && !row.leaving)),
      )
    }, ROW_SLIDE_MS + ROW_EXIT_MS)
    return () => clearTimeout(timer)
  }, [rows])

  // One timer per row, kept outside React's state so a re-render cannot restart it. Clearing
  // these on every render is what would stall the arrival: each new row's own update would
  // cancel the timers of the rows after it and set them going again from the top.
  useEffect(() => {
    rows.forEach((row, index) => {
      const key = row.step.key
      if (row.leaving || ready.includes(key) || timers.current.has(key)) return
      const id = window.setTimeout(() => {
        timers.current.delete(key)
        setReady((current) => (current.includes(key) ? current : [...current, key]))
      }, ROW_ENTER_MS + index * ROW_STAGGER_MS)
      timers.current.set(key, id)
    })
  })

  useEffect(() => {
    const pending = timers.current
    return () => {
      pending.forEach((id) => clearTimeout(id))
      pending.clear()
    }
  }, [])

  return rows.map((row) => ({
    ...row,
    fill: row.leaving || !ready.includes(row.step.key) ? 0 : row.step.kept,
  }))
}
