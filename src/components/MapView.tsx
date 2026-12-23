import { memo, type CSSProperties } from 'react'
import { DOTS, MAP_HEIGHT, MAP_WIDTH, STATE_PATHS } from '../data/usMap'
import type { MapLayout } from '../lib/mapLayout'

/**
 * The same result as the people circle, put where the people actually are.
 *
 * DOTS is a fixed cloud laid out from the 2020 US Religion Census, state by state and pulled
 * towards each state's metro areas, then shuffled (see scripts/build-map.mjs). Shuffling is
 * what makes a slice of it honest: lighting the first N dots is an unbiased sample of the
 * whole country, so 44 people scatter the way 44 people would and 4.5M fill it in.
 *
 * Nothing here reshapes with the search. Filtering to Arab or to $250k thins every city by the
 * same proportion, because the model behind this site has no geography in it beyond a US / Bay
 * Area switch. Making Dearborn light up for Arab and Minneapolis for Somali would mean
 * ethnicity-by-metro numbers that are mostly not published, which would be inventing the most
 * eye-catching part of the picture. The caption says so rather than letting the map imply it.
 */

const RADIUS = 2.3
/** Dots are shuffled, so a repeating stagger reads as a scatter rather than a sweep. */
const STAGGER = 90
const CHUNK = 100

/**
 * A hundred dots that only re-render when their own share of the count changes. The whole
 * cloud stays mounted so CSS can fade dots out as well as in; without that, narrowing a search
 * would unmount them and they would simply vanish.
 */
const DotChunk = memo(function DotChunk({ start, lit }: { start: number; lit: number }) {
  return (
    <>
      {DOTS.slice(start, start + CHUNK).map(([x, y], k) => (
        <circle
          key={k}
          cx={x}
          cy={y}
          r={RADIUS}
          className={k < lit ? 'dot is-on' : 'dot'}
          style={{ '--i': (start + k) % STAGGER } as CSSProperties}
        />
      ))}
    </>
  )
})

const CHUNK_STARTS = Array.from({ length: Math.ceil(DOTS.length / CHUNK) }, (_, i) => i * CHUNK)

export function MapView({ layout }: { layout: MapLayout }) {
  const { dots, unit } = layout
  return (
    <svg
      viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`}
      className="us-map"
      role="img"
      aria-label={`Map of the United States, ${dots} dots, each representing ${unit} people`}
    >
      <g className="states">
        {STATE_PATHS.map(([name, d]) => (
          <path key={name} d={d} />
        ))}
      </g>
      <g className="dots">
        {CHUNK_STARTS.map((start) => (
          <DotChunk key={start} start={start} lit={Math.max(0, Math.min(CHUNK, dots - start))} />
        ))}
      </g>
    </svg>
  )
}
