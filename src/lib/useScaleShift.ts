import { useEffect, useRef, useState } from 'react'

export type ScaleShift = 'in' | 'out' | null

/**
 * Flags a change of unit for a moment, so the legend can say so and then go quiet.
 *
 * Without this the crowd gets suddenly fuller right after a filter made the search narrower,
 * and the only hint is a number in the legend quietly changing from 10,000 to 1,000. Read at a
 * glance that is "more people matched", which is backwards.
 *
 * `scope` is the picture the unit belongs to. Switching between people and map changes the
 * unit legitimately, and announcing that as a rescale would be crying wolf.
 */
export function useScaleShift(unit: number, scope: string, holdMs = 2400): ScaleShift {
  const previous = useRef({ unit, scope })
  const [shift, setShift] = useState<ScaleShift>(null)

  useEffect(() => {
    const before = previous.current
    previous.current = { unit, scope }
    if (before.scope !== scope || before.unit === unit) return
    setShift(unit < before.unit ? 'in' : 'out')
    const timer = setTimeout(() => setShift(null), holdMs)
    return () => clearTimeout(timer)
  }, [unit, scope, holdMs])

  return shift
}
