import { useEffect, useRef, useState } from 'react'

/**
 * How long the legend marks a change for. One burst, then back to normal. Long enough to
 * actually catch the eye: at 560ms it was over before you had looked down at the legend.
 */
export const BURST_MS = 840

export interface ScaleMoment {
  unit: number
  scope: string
}

/**
 * The token to show next, or null to stay quiet.
 *
 * It is a counter rather than a flag or a direction, and that is the whole point. Setting a
 * flag that is already set changes no state, so React does not re-render, so a CSS animation
 * mid-flight does not restart: stepping 10,000 to 1,000 to 100 animated once instead of twice,
 * and while the flag stayed up every later change looked like nothing had happened at all.
 * A fresh token every time means the caller can key off it and always replay from the start.
 *
 * Both directions count. Coarser is just as confusing as finer, because the crowd thins out at
 * the moment a filter was removed.
 *
 * Scope is the picture the unit belongs to. Switching between people and map changes the unit
 * legitimately, and marking that as a rescale would be crying wolf.
 */
export function nextToken(before: ScaleMoment, now: ScaleMoment, fired: number): number | null {
  if (before.scope !== now.scope) return null
  if (before.unit === now.unit) return null
  return fired + 1
}

/**
 * Flags a change of unit for one short burst.
 *
 * Without it the crowd gets suddenly fuller right after a filter made the search narrower, and
 * the only hint is a number in the legend quietly going from 10,000 to 1,000. Read at a glance
 * that is "more people matched", which is backwards.
 */
export function useScaleShift(unit: number, scope: string, burstMs = BURST_MS): number | null {
  const previous = useRef<ScaleMoment>({ unit, scope })
  const fired = useRef(0)
  const [token, setToken] = useState<number | null>(null)

  useEffect(() => {
    const before = previous.current
    previous.current = { unit, scope }
    const next = nextToken(before, { unit, scope }, fired.current)
    if (next === null) return
    fired.current = next
    setToken(next)
    const timer = setTimeout(() => setToken(null), burstMs)
    return () => clearTimeout(timer)
  }, [unit, scope, burstMs])

  return token
}
