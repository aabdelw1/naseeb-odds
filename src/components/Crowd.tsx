import { useMemo } from 'react'
import type { SexFilter } from '../lib/filters'
import { crowdBox, crowdFigures, FIGURE_SIZE, isSparse, SPOTS } from '../lib/crowdFigures'
import { scaleFor, type Scale } from '../lib/crowdScale'

/**
 * The pool as a crowd, with the people who match lit up.
 *
 * This replaced a disc that drew only the matching people and shrank as they thinned. The disc
 * could not show rarity: 276 people and 276,000 people both filled it, and only the legend
 * underneath said which you were looking at. Here the field is the whole pool at a fixed
 * figures-per-person, so a narrow search is a handful of lit figures in a crowd of hundreds and
 * you can see the answer before you read it. See src/lib/crowdScale.ts for the scale itself.
 * Where the figures stand and which of them light is in src/lib/crowdFigures.ts.
 */

/** Comfortably past the 550 the generous estimate asks for, inside the 805 spots that exist. */
export const MAX_FIGURES = 760

export function layoutCrowd(count: number, population: number): Scale {
  return scaleFor(count, population, MAX_FIGURES)
}

export function PersonIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="-0.5 -0.5 1 1" className={className} aria-hidden="true">
      <use href="#person" x={-0.5} y={-0.5} width={1} height={1} />
    </svg>
  )
}

/** Shared symbol; render once near the root so every <use href="#person"> resolves. */
export function PersonSymbol() {
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
      <symbol id="person" viewBox="-0.5 -0.5 1 1">
        <circle cx="0" cy="-0.24" r="0.17" fill="currentColor" />
        <path d="M-0.33 0.47 C-0.33 0.08 -0.2 -0.01 0 -0.01 C0.2 -0.01 0.33 0.08 0.33 0.47 Z" fill="currentColor" />
      </symbol>
    </svg>
  )
}

interface Props {
  layout: Scale
  sex: SexFilter
  /** Share of the pool that is men, so the crowd's mix is the real one. */
  maleShare: number
  /**
   * Calls out the single figure being opened up beside it. SPOTS is sorted outwards from the
   * middle, so index 0 is dead centre: the beam to the glass can then be drawn from half way
   * down the panel without measuring anything.
   */
  marked?: boolean
}

export function Crowd({ layout, sex, maleShare, marked = false }: Props) {
  const { total, lit, unit } = layout

  const figures = useMemo(
    () => crowdFigures(total, lit, sex, maleShare),
    [total, lit, sex, maleShare],
  )
  const { minX, minY, width, height } = crowdBox(total)
  const used = SPOTS.slice(0, total)

  return (
    <svg
      viewBox={`${minX} ${minY} ${width} ${height}`}
      className={isSparse(layout) ? 'crowd crowd--sparse' : 'crowd'}
      role="img"
      aria-label={`A crowd of ${total} figures, each ${unit} people, with ${lit} lit for the people who match`}
    >
      {used.map(([x, y], index) => {
        const who = figures[index]
        const className =
          marked && index === 0
            ? 'person person--marked'
            : who === 'dim'
              ? 'person'
              : `person person--${who} is-on`
        return (
          <use
            key={index}
            href="#person"
            x={-0.5}
            y={-0.5}
            width={1}
            height={1}
            className={className}
            style={{ transform: `translate(${x}px, ${y}px) scale(${FIGURE_SIZE})` }}
          />
        )
      })}
    </svg>
  )
}
