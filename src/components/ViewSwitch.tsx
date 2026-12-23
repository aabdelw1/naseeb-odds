import type { CSSProperties } from 'react'

export type ViewMode = 'map' | 'people' | 'bars'

const MODES: ViewMode[] = ['map', 'people', 'bars']
const LABELS: Record<ViewMode, string> = { map: 'Map', people: 'People', bars: 'Bars' }

/**
 * Where, how many, or what it cost. The first two are the same result drawn differently; the
 * third answers a question neither of them can, which is which filter did the damage.
 */
export function ViewSwitch({ value, onChange }: { value: ViewMode; onChange: (value: ViewMode) => void }) {
  return (
    <div
      className="segmented segmented--compact view-switch"
      role="radiogroup"
      aria-label="View"
      style={{ '--slide-count': MODES.length, '--slide-index': MODES.indexOf(value) } as CSSProperties}
    >
      {MODES.map((mode) => (
        <button
          key={mode}
          type="button"
          role="radio"
          aria-checked={value === mode}
          className={value === mode ? 'is-active' : undefined}
          onClick={() => onChange(mode)}
          data-umami-event={`view-${mode}`}
        >
          {LABELS[mode]}
        </button>
      ))}
    </div>
  )
}
