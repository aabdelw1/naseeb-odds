import { describe, expect, it } from 'vitest'
import css from '../styles.css?raw'
import {
  afterTimer,
  durationOf,
  HIDE_MS,
  isGlassIn,
  isLit,
  isMounted,
  isWide,
  onWant,
  REVEAL_MS,
  SHIFT_MS,
  type ZoomPhase,
} from '../lib/zoomPhase'

/** The whole sequence, as it runs when nothing interrupts it. */
function play(from: ZoomPhase, want: boolean): ZoomPhase[] {
  let phase = onWant(from, want)
  const seen: ZoomPhase[] = [phase]
  for (let step = 0; step < 10; step++) {
    const next = afterTimer(phase)
    if (next === null) break
    phase = next
    seen.push(phase)
  }
  return seen
}

describe('the zoom opening and closing', () => {
  it('moves the crowd aside first and only then brings the glass in', () => {
    expect(play('closed', true)).toEqual(['shifting', 'revealing', 'open'])
  })

  it('takes the glass away before giving the space back', () => {
    expect(play('open', false)).toEqual(['hiding', 'restoring', 'closed'])
  })

  it('shows no glass while the crowd is still moving', () => {
    expect(isGlassIn('shifting')).toBe(false)
    expect(isGlassIn('restoring')).toBe(false)
    expect(isGlassIn('revealing')).toBe(true)
    expect(isGlassIn('open')).toBe(true)
  })

  it('keeps the room open for the whole of the glass, including it leaving', () => {
    for (const phase of ['shifting', 'revealing', 'open', 'hiding'] as ZoomPhase[]) {
      expect(isWide(phase), phase).toBe(true)
    }
    expect(isWide('restoring')).toBe(false)
    expect(isWide('closed')).toBe(false)
  })

  it('keeps a glass to draw until it has finished leaving', () => {
    // Unmounting with the answer would leave the panel fading out over nothing.
    expect(isMounted('hiding')).toBe(true)
    expect(isMounted('restoring')).toBe(true)
    expect(isMounted('closed')).toBe(false)
  })

  it('lights the matches last, and does not put them out on the way back', () => {
    expect(isLit('revealing')).toBe(false)
    expect(isLit('open')).toBe(true)
    // Unlighting them half way through a fade is a second thing happening for no reason.
    expect(isLit('hiding')).toBe(true)
  })

  it('rejoins the sequence rather than starting over when the answer turns back', () => {
    // Still wide, so there is nothing to slide: go straight back to the glass.
    expect(onWant('hiding', true)).toBe('revealing')
    expect(onWant('restoring', true)).toBe('shifting')
    expect(onWant('shifting', false)).toBe('restoring')
    expect(onWant('revealing', false)).toBe('hiding')
  })

  it('does nothing when the answer has not changed its mind', () => {
    expect(onWant('open', true)).toBe('open')
    expect(onWant('closed', false)).toBe('closed')
    expect(onWant('shifting', true)).toBe('shifting')
    expect(onWant('hiding', false)).toBe('hiding')
  })

  it('always settles, from anywhere, either way', () => {
    const all: ZoomPhase[] = ['closed', 'shifting', 'revealing', 'open', 'hiding', 'restoring']
    const settles = (phases: ZoomPhase[]) => phases[phases.length - 1]
    for (const from of all) {
      expect(settles(play(from, true)), `${from} -> open`).toBe('open')
      expect(settles(play(from, false)), `${from} -> closed`).toBe('closed')
    }
  })

  it('rests only where there is something to look at', () => {
    for (const phase of ['closed', 'open'] as ZoomPhase[]) {
      expect(afterTimer(phase)).toBeNull()
      expect(durationOf(phase)).toBe(0)
    }
    for (const phase of ['shifting', 'revealing', 'hiding', 'restoring'] as ZoomPhase[]) {
      expect(afterTimer(phase), phase).not.toBeNull()
      expect(durationOf(phase), phase).toBeGreaterThan(0)
    }
  })

  it('gives the move more time than the fade, and leaving less than arriving', () => {
    expect(SHIFT_MS).toBeGreaterThan(REVEAL_MS)
    expect(REVEAL_MS).toBeGreaterThan(HIDE_MS)
  })

  /*
   * The JS runs the stages and the CSS runs the movement inside each one, so a stage that is
   * shorter than its own animation cuts it off and one that is longer leaves a pause. Nothing
   * fails when they drift - it just stops looking composed - so it is checked here.
   */
  it('gives the crowd exactly as long to move as the CSS takes to move it', () => {
    const picture = css.slice(css.indexOf('.picture {'), css.indexOf('.picture--wide'))
    expect(picture).toContain(`grid-template-columns ${SHIFT_MS}ms`)
  })

  it('fades the glass in over the time it is given, and out over the time it is given', () => {
    const start = css.indexOf('.picture-beam,\n.picture-glass,')
    const block = css.slice(start, css.indexOf('.picture-beam {', start))
    expect(block).toContain(`opacity ${HIDE_MS}ms`)
    expect(block).toContain(`opacity ${REVEAL_MS}ms`)
  })
})
