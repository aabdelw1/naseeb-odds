import type { CSSProperties } from 'react'

export type ViewMode = 'people' | 'map'

const MODES: ViewMode[] = ['people', 'map']
const LABELS: Record<ViewMode, string> = { people: 'People', map: 'Map' }

/** How many, or where. Same result either way; the dots just stop being abstract. */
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
