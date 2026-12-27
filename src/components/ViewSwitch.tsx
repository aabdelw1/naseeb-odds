import type { CSSProperties, ReactNode } from 'react'

export type ViewMode = 'map' | 'people' | 'bars'

/** People is hidden while its design is rethought. It still works: add it back here to show it. */
const MODES: ViewMode[] = ['map', 'bars']
const LABELS: Record<ViewMode, string> = { map: 'Map', people: 'People', bars: 'Bars' }

/** Shown on phones only, where the switch is a full-width bar with room for them. */
const ICONS: Record<ViewMode, ReactNode> = {
  map: (
    <>
      <path d="M12 21s7-6.2 7-11.5a7 7 0 0 0-14 0C5 14.8 12 21 12 21z" />
      <circle cx="12" cy="9.5" r="2.5" />
    </>
  ),
  people: (
    <>
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6" />
      <path d="M16 4.8a3.5 3.5 0 0 1 0 6.4M18.5 14.6c1.9.9 3 2.8 3 5.4" />
    </>
  ),
  bars: <path d="M4 6h16M4 12h11M4 18h6" />,
}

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
          <svg
            className="view-icon"
            viewBox="0 0 24 24"
            width="17"
            height="17"
            aria-hidden="true"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            {ICONS[mode]}
          </svg>
          {LABELS[mode]}
        </button>
      ))}
    </div>
  )
}
