import { useEffect, useState } from 'react'

/**
 * The zoom opens and closes in stages rather than all at once.
 *
 * Done simultaneously it reads as a glitch: the crowd is still sliding and shrinking while a
 * second panel fades in over the top of it, and the eye cannot tell which of the two things
 * moving is the one to follow. Staged, it is a sentence: the crowd moves aside, and only once
 * it has settled does the glass arrive to fill the space it left.
 *
 * The matches light up last of all, after the glass is fully there. The glass is a claim about
 * what is inside one figure, and the claim is easier to read once you have seen the figure it
 * is about - so the pool of dots arrives first and the matches are picked out of it after.
 *
 * Closing runs the sentence backwards: the glass goes before the space it occupied does.
 *
 * These are kept in step with the CSS by a test; see src/test/zoomPhase.test.ts.
 */
export type ZoomPhase = 'closed' | 'shifting' | 'revealing' | 'open' | 'hiding' | 'restoring'

/** The crowd sliding and shrinking to one side. The slowest step: it is the one being read. */
export const SHIFT_MS = 700
/** The glass fading in once the crowd has settled. */
export const REVEAL_MS = 560
/** The glass fading out again, quicker: leaving needs less time than arriving. */
export const HIDE_MS = 420

/** Where a phase goes once it has had its time, or null if it is somewhere to rest. */
export function afterTimer(phase: ZoomPhase): ZoomPhase | null {
  switch (phase) {
    case 'shifting':
      return 'revealing'
    case 'revealing':
      return 'open'
    case 'hiding':
      return 'restoring'
    case 'restoring':
      return 'closed'
    default:
      return null
  }
}

/** How long a phase lasts. Resting phases last until the answer changes. */
export function durationOf(phase: ZoomPhase): number {
  switch (phase) {
    case 'shifting':
    case 'restoring':
      return SHIFT_MS
    case 'revealing':
      return REVEAL_MS
    case 'hiding':
      return HIDE_MS
    default:
      return 0
  }
}

/**
 * Where a phase goes when the answer starts or stops wanting a zoom.
 *
 * Turning back mid-sequence rejoins it at the matching point rather than starting over, so
 * flicking a filter on and off does not queue up a backlog of animations to sit through.
 */
export function onWant(phase: ZoomPhase, want: boolean): ZoomPhase {
  if (want) {
    if (phase === 'closed' || phase === 'restoring') return 'shifting'
    // Still wide, so there is nothing to slide: just bring the glass back.
    if (phase === 'hiding') return 'revealing'
    return phase
  }
  if (phase === 'shifting') return 'restoring'
  if (phase === 'revealing' || phase === 'open') return 'hiding'
  return phase
}

/** Is the crowd moved aside, with room beside it? True from the first step to the last. */
export function isWide(phase: ZoomPhase): boolean {
  return phase === 'shifting' || phase === 'revealing' || phase === 'open' || phase === 'hiding'
}

/** Is the glass showing? Not while the crowd is still moving. */
export function isGlassIn(phase: ZoomPhase): boolean {
  return phase === 'revealing' || phase === 'open'
}

/** Is there a glass to draw at all? It outlives the answer, so it can be seen leaving. */
export function isMounted(phase: ZoomPhase): boolean {
  return phase !== 'closed'
}

/**
 * Are the matches picked out? Last to arrive, and they stay lit on the way out: unlighting
 * them half way through a fade would be a second thing happening for no reason.
 */
export function isLit(phase: ZoomPhase): boolean {
  return phase === 'open' || phase === 'hiding'
}

export function useZoomPhase(want: boolean): ZoomPhase {
  // Already small when the view opens means there was no transition to watch, so start there.
  const [phase, setPhase] = useState<ZoomPhase>(want ? 'open' : 'closed')

  useEffect(() => {
    setPhase((current) => onWant(current, want))
  }, [want])

  useEffect(() => {
    const next = afterTimer(phase)
    if (next === null) return
    const timer = setTimeout(() => {
      // Only if nothing has moved it on in the meantime.
      setPhase((current) => (current === phase ? next : current))
    }, durationOf(phase))
    return () => clearTimeout(timer)
  }, [phase])

  return phase
}
