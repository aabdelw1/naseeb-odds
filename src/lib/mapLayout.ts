/**
 * Kept apart from src/data/usMap.ts on purpose: App.tsx needs the legend's unit on first
 * paint, and importing it from the map component would pull 80KB of geography into the
 * opening bundle for the sake of one number.
 */

/** Positions in the generated cloud, laid out from the 2020 US Religion Census. */
export const MAP_DOTS = 12500

/**
 * People per dot, and the search size each one takes over above. Anything the cloud can hold
 * one for one is drawn that way, so from MAP_DOTS down every dot is a person.
 *
 * Within a step the unit holds still and the map visibly thins, so the steps are few and each
 * runs until the map is sparse. The 500, 200, 100, 50 ... 1 ladder before this refilled so often
 * that two million people and three thousand drew the same picture, and adding a 10 between 100
 * and 1 brings that straight back.
 *
 * The cost is the last change: 12,501 people are 125 dots and 12,500 are 12,500. That is the
 * moment the map stops standing for people and starts showing them, and the legend announces it
 * like any other change of unit; see useScaleShift.ts.
 */
const STEPS = [
  { above: 500_000, unit: 1000 },
  { above: 100_000, unit: 500 },
  { above: MAP_DOTS, unit: 100 },
]

export interface MapScale {
  /** People per dot. */
  unit: number
  /** Dots drawn, all of them matches. */
  lit: number
}

export function layoutMap(count: number): MapScale {
  const unit = STEPS.find((step) => count > step.above)?.unit ?? 1
  return { unit, lit: Math.min(MAP_DOTS, Math.max(0, Math.round(count / unit))) }
}
