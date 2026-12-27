import { useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react'
import type { Nativity } from '../data/background'
import { AGE_MAX, AGE_MIN, HEIGHT_MAX, HEIGHT_MIN, type Ethnicity } from '../data/population'
import type { Sect } from '../data/religion'
import {
  countActive,
  DEFAULT_FILTERS,
  EDUCATION_STEPS,
  INCOME_STEPS,
  type ConvertFilter,
  type FilterTab,
  type Filters,
  type MaritalStatus,
  type Region,
  type SexFilter,
} from '../lib/filters'
import {
  ALL_ETHNICITIES,
  ALL_MARITAL_STATUSES,
  ALL_NATIVITIES,
  ALL_SECTS,
} from '../lib/filterOptions'
import {
  CONVERT_LABELS,
  EDUCATION_LABELS,
  ETHNICITY_LABELS,
  MARITAL_LABELS,
  NATIVITY_LABELS,
  REGION_LABELS,
  SECT_LABELS,
  SEX_LABELS,
} from '../lib/filterLabels'
import { track } from '../lib/analytics'
import { pickChip } from '../lib/chips'
import { formatHeight, formatHeightRange, formatIncome } from '../lib/format'
import { isPresetActive, PRESETS, togglePreset, type Preset } from '../lib/presets'

interface Option<T> {
  value: T
  label: string
}

const TABS: Option<FilterTab>[] = [
  { value: 'basics', label: 'Basics' },
  { value: 'life', label: 'Life' },
  { value: 'deen', label: 'Deen' },
]

/** Where the button at the end of a tab leads, and what is waiting there. Deen is the last. */
const NEXT_TAB: Partial<Record<FilterTab, { tab: FilterTab; label: string; holds: string }>> = {
  basics: { tab: 'life', label: 'Life', holds: 'Marital status, height, income' },
  life: { tab: 'deen', label: 'Deen', holds: 'Prayer, hijab, sect' },
}

/** Options in a given order, named from the shared table so the funnel cannot disagree. */
function toOptions<T extends string>(labels: Record<T, string>, order: readonly T[]): Option<T>[] {
  return order.map((value) => ({ value, label: labels[value] }))
}

/** The Bay Area option is hidden for now; the model and tests still cover it. */
const SHOW_REGION_FILTER = false

const REGION_OPTIONS: Option<Region>[] = toOptions(REGION_LABELS, ['us', 'bayArea'])
const SEX_OPTIONS: Option<SexFilter>[] = toOptions(SEX_LABELS, ['any', 'male', 'female'])
const ETHNICITY_OPTIONS: Option<Ethnicity>[] = toOptions(ETHNICITY_LABELS, ALL_ETHNICITIES)
const MARITAL_OPTIONS: Option<MaritalStatus>[] = toOptions(MARITAL_LABELS, ALL_MARITAL_STATUSES)
const SECT_OPTIONS: Option<Sect>[] = toOptions(SECT_LABELS, ALL_SECTS)
const NATIVITY_OPTIONS: Option<Nativity>[] = toOptions(NATIVITY_LABELS, ALL_NATIVITIES)
const CONVERT_OPTIONS: Option<ConvertFilter>[] = toOptions(CONVERT_LABELS, ['any', 'bornMuslim', 'convert'])

interface Props {
  filters: Filters
  onChange: (filters: Filters) => void
  /** The estimate switch, which sits at the foot of the panel. */
  children?: ReactNode
}

export function FilterPanel({ filters, onChange, children }: Props) {
  const [tab, setTab] = useState<FilterTab>('basics')
  const [showIdeas, setShowIdeas] = useState(false)
  const update = (patch: Partial<Filters>) => onChange({ ...filters, ...patch })
  const active = countActive(filters)
  const nextTab = NEXT_TAB[tab]

  const openTab = (next: FilterTab) => {
    setTab(next)
    track('tab', { tab: next })
  }

  // The button sits at the end of a tab, so go back up to the start of the one it opens.
  const openNextTab = (next: FilterTab) => {
    openTab(next)
    const button = document.getElementById(`tab-${next}`)
    button?.focus({ preventScroll: true })
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    button?.parentElement?.scrollIntoView({ block: 'start', behavior: still ? 'auto' : 'smooth' })
  }

  // Arrow keys move between tabs, per the ARIA tabs pattern.
  const onTabKeyDown = (e: KeyboardEvent) => {
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    if (step === 0) return
    const index = TABS.findIndex((t) => t.value === tab)
    const next = TABS[(index + step + TABS.length) % TABS.length].value
    openTab(next)
    document.getElementById(`tab-${next}`)?.focus()
  }

  const tapPreset = (preset: Preset) => {
    if (!isPresetActive(preset, filters)) track('preset', { preset: preset.id })
    onChange(togglePreset(preset, filters))
  }

  return (
    <aside className="panel">
      {/* --slide-index tells the sliding highlight in styles.css which column to sit over. */}
      <div
        className="tabs tabs--filters"
        role="tablist"
        aria-label="Filters"
        onKeyDown={onTabKeyDown}
        style={{ '--slide-index': TABS.findIndex((t) => t.value === tab) } as CSSProperties}
      >
        {TABS.map((t) => (
          <button
            key={t.value}
            type="button"
            role="tab"
            id={`tab-${t.value}`}
            aria-selected={tab === t.value}
            aria-controls={`panel-${t.value}`}
            tabIndex={tab === t.value ? 0 : -1}
            className="tab"
            onClick={() => openTab(t.value)}
          >
            {t.label}
            {active[t.value] > 0 && <span className="badge">{active[t.value]}</span>}
          </button>
        ))}
      </div>

      <TabPanel id="basics" current={tab}>
        <Field label="Looking for">
          <Segmented
            label="Looking for"
            options={SEX_OPTIONS}
            value={filters.sex}
            // Hijab never applies to a search for brothers, so don't leave it switched on
            // behind a greyed-out toggle.
            onChange={(sex) => update(sex === 'male' ? { sex, wearsHijab: false } : { sex })}
          />
        </Field>

        {SHOW_REGION_FILTER && (
          <Field label="Where">
            <Segmented
              label="Where"
              options={REGION_OPTIONS}
              value={filters.region}
              onChange={(region) => update({ region })}
            />
          </Field>
        )}

        <Field label="Age" value={`${filters.ageMin} – ${filters.ageMax}${filters.ageMax === AGE_MAX ? '+' : ''}`}>
          <RangeSlider
            label="age"
            min={AGE_MIN}
            max={AGE_MAX}
            low={filters.ageMin}
            high={filters.ageMax}
            onChange={(ageMin, ageMax) => update({ ageMin, ageMax })}
          />
        </Field>

        <Field label="Ethnicity">
          <ChipGroup
            label="Ethnicity"
            options={ETHNICITY_OPTIONS}
            selected={filters.ethnicities}
            onChange={(ethnicities) => update({ ethnicities })}
          />
        </Field>

        <Field label="Born in the US?">
          <ChipGroup
            label="Born in the US?"
            options={NATIVITY_OPTIONS}
            selected={filters.nativity}
            onChange={(nativity) => update({ nativity })}
          />
        </Field>
      </TabPanel>

      <TabPanel id="life" current={tab}>
        <Field label="Marital status">
          <ChipGroup
            label="Marital status"
            options={MARITAL_OPTIONS}
            selected={filters.marital}
            onChange={(marital) => update({ marital })}
          />
        </Field>

        <Field label="Height" value={formatHeightRange(filters.heightMin, filters.heightMax, HEIGHT_MIN, HEIGHT_MAX)}>
          <RangeSlider
            label="height"
            min={HEIGHT_MIN}
            max={HEIGHT_MAX}
            low={filters.heightMin}
            high={filters.heightMax}
            formatValue={formatHeight}
            onChange={(heightMin, heightMax) => update({ heightMin, heightMax })}
          />
        </Field>

        <Field label="Education" value={EDUCATION_LABELS[filters.minEducation]}>
          <StepSlider
            label="Minimum education"
            steps={EDUCATION_STEPS}
            value={filters.minEducation}
            format={(level) => EDUCATION_LABELS[level]}
            onChange={(minEducation) => update({ minEducation })}
          />
        </Field>

        <Field label="Min. income" value={formatIncome(filters.minIncome)}>
          <StepSlider
            label="Minimum income"
            steps={INCOME_STEPS}
            value={filters.minIncome}
            format={formatIncome}
            onChange={(minIncome) => update({ minIncome })}
          />
        </Field>

        <Field label="Lifestyle">
          <div className="toggles">
            <Toggle
              label="Runs their own business"
              checked={filters.ownsBusiness}
              onChange={(ownsBusiness) => update({ ownsBusiness })}
            />
            <Toggle
              label="Willing to relocate"
              checked={filters.willingToRelocate}
              onChange={(willingToRelocate) => update({ willingToRelocate })}
            />
            <Toggle label="In shape" checked={filters.inShape} onChange={(inShape) => update({ inShape })} />
          </div>
        </Field>

        <p className="hint">In shape means not obese (BMI under 30). Height, education and lifestyle filters only count adults.</p>
      </TabPanel>

      <TabPanel id="deen" current={tab}>
        <Field label="Practice">
          <div className="toggles">
            <Toggle
              label="Prays all 5 daily"
              checked={filters.praysFiveDaily}
              onChange={(praysFiveDaily) => update({ praysFiveDaily })}
            />
            <Toggle
              label="Goes to mosque weekly"
              checked={filters.mosqueWeekly}
              onChange={(mosqueWeekly) => update({ mosqueWeekly })}
            />
            <Toggle
              label="Wears hijab"
              checked={filters.wearsHijab}
              disabled={filters.sex === 'male'}
              onChange={(wearsHijab) => update({ wearsHijab })}
            />
          </div>
        </Field>

        <Field label="Sect">
          <ChipGroup
            label="Sect"
            options={SECT_OPTIONS}
            selected={filters.sects}
            onChange={(sects) => update({ sects })}
          />
        </Field>

        <Field label="Convert">
          <Segmented
            label="Convert"
            options={CONVERT_OPTIONS}
            value={filters.convert}
            onChange={(convert) => update({ convert })}
          />
        </Field>

        <p className="hint">
          {filters.sex === 'male'
            ? 'Hijab only applies to sisters. Prayer and mosque filters only count adults.'
            : filters.sex === 'any'
              ? 'Hijab narrows the sisters and leaves the brothers. These filters only count adults.'
              : 'Prayer, mosque and hijab filters only count adults.'}
        </p>
      </TabPanel>

      {/* Phones only: people reach the end of a tab and forget there are others. */}
      {nextTab && (
        <button type="button" className="next-tab" onClick={() => openNextTab(nextTab.tab)}>
          <span>
            <strong>Next: {nextTab.label}</strong>
            <small>{nextTab.holds}</small>
          </span>
          <svg
            viewBox="0 0 24 24"
            width="20"
            height="20"
            aria-hidden="true"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M5 12h14M13 6l6 6-6 6" />
          </svg>
        </button>
      )}

      <div className="panel-links">
        <button
          type="button"
          className="reset"
          onClick={() => {
            track('reset')
            onChange(DEFAULT_FILTERS)
          }}
        >
          Reset filters
        </button>
        <button
          type="button"
          className="reset"
          aria-expanded={showIdeas}
          aria-controls="ideas"
          onClick={() => setShowIdeas(!showIdeas)}
        >
          {showIdeas ? 'Hide ideas' : 'Need ideas?'}
        </button>
      </div>

      {/* Extras, not a filter: closed until asked for, so the panel opens on the real controls. */}
      <div className="chips" role="group" aria-label="Search ideas" id="ideas" hidden={!showIdeas}>
        {PRESETS.map((preset) => {
          const on = isPresetActive(preset, filters)
          return (
            <button
              key={preset.id}
              type="button"
              aria-pressed={on}
              className={on ? 'chip chip--preset is-active' : 'chip chip--preset'}
              onClick={() => tapPreset(preset)}
            >
              {preset.label}
            </button>
          )
        })}
      </div>

      {children && (
        <div className="panel-foot">
          <h2>How we count</h2>
          {children}
        </div>
      )}
    </aside>
  )
}

interface TabPanelProps {
  id: FilterTab
  current: FilterTab
  children: ReactNode
}

function TabPanel({ id, current, children }: TabPanelProps) {
  return (
    <div className="tab-panel" role="tabpanel" id={`panel-${id}`} aria-labelledby={`tab-${id}`} hidden={id !== current}>
      {children}
    </div>
  )
}

interface FieldProps {
  label: string
  /** Current value shown beside the label. */
  value?: string
  children: ReactNode
}

function Field({ label, value, children }: FieldProps) {
  return (
    <div className="field">
      {value === undefined ? (
        <div className="field-label">{label}</div>
      ) : (
        <div className="field-head">
          <div className="field-label">{label}</div>
          <span className="field-value">{value}</span>
        </div>
      )}
      {children}
    </div>
  )
}

interface SegmentedProps<T> {
  label: string
  options: Option<T>[]
  value: T
  onChange: (value: T) => void
}

function Segmented<T extends string>({ label, options, value, onChange }: SegmentedProps<T>) {
  // Where the sliding highlight sits, and how many columns it divides the row into. A value
  // that matches no option would put it off the left end, so the row hides it instead.
  const index = options.findIndex((option) => option.value === value)
  return (
    <div
      className="segmented"
      role="radiogroup"
      aria-label={label}
      data-pill={index < 0 ? 'off' : undefined}
      style={{ '--slide-count': options.length, '--slide-index': Math.max(index, 0) } as CSSProperties}
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={value === option.value}
          className={value === option.value ? 'is-active' : undefined}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}

interface ChipGroupProps<T> {
  label: string
  options: Option<T>[]
  selected: T[]
  onChange: (selected: T[]) => void
}

/** "Any" plus one chip per option: tap the options you want, or Any to clear them. */
function ChipGroup<T extends string>({ label, options, selected, onChange }: ChipGroupProps<T>) {
  const all = options.map((option) => option.value)
  const isAny = all.every((value) => selected.includes(value))

  return (
    <div className="chips" role="group" aria-label={label}>
      <button type="button" aria-pressed={isAny} className={isAny ? 'chip is-active' : 'chip'} onClick={() => onChange(all)}>
        Any
      </button>
      {options.map((option) => {
        const active = !isAny && selected.includes(option.value)
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            className={active ? 'chip is-active' : 'chip'}
            onClick={() => onChange(pickChip(selected, all, option.value))}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}

interface ToggleProps {
  label: string
  checked: boolean
  /** Shown greyed out rather than removed, so the option is still discoverable. */
  disabled?: boolean
  onChange: (checked: boolean) => void
}

function Toggle({ label, checked, disabled = false, onChange }: ToggleProps) {
  return (
    <label className={disabled ? 'toggle is-disabled' : 'toggle'}>
      <span>{label}</span>
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
      />
    </label>
  )
}

interface RangeSliderProps {
  /** Lowercase noun for accessible names, e.g. "age" gives "Minimum age". */
  label: string
  min: number
  max: number
  low: number
  high: number
  formatValue?: (value: number) => string
  onChange: (low: number, high: number) => void
}

function RangeSlider({ label, min, max, low, high, formatValue = String, onChange }: RangeSliderProps) {
  const toPercent = (value: number) => `${((value - min) / (max - min)) * 100}%`
  // The thumbs can sit on top of each other, so put the one that can still move on top: the
  // high thumb in the lower half (it can be dragged up), the low thumb in the upper half (it
  // can be dragged down). Both need a z-index; one left at "auto" would sit below the other.
  const lowOnTop = low > (min + max) / 2

  return (
    <div className="range" style={{ '--lo': toPercent(low), '--hi': toPercent(high) } as CSSProperties}>
      <div className="range-track" />
      <div className="range-fill" />
      <input
        type="range"
        min={min}
        max={max}
        value={low}
        aria-label={`Minimum ${label}`}
        aria-valuetext={formatValue(low)}
        style={{ zIndex: lowOnTop ? 3 : 1 }}
        onChange={(e) => onChange(Math.min(Number(e.target.value), high), high)}
      />
      <input
        type="range"
        min={min}
        max={max}
        value={high}
        aria-label={`Maximum ${label}`}
        aria-valuetext={formatValue(high)}
        style={{ zIndex: 2 }}
        onChange={(e) => onChange(low, Math.max(Number(e.target.value), low))}
      />
    </div>
  )
}

interface StepSliderProps<T> {
  label: string
  steps: T[]
  value: T
  format: (value: T) => string
  onChange: (value: T) => void
}

/** A "this much or more" slider over fixed steps; the fill runs from the value to the top. */
function StepSlider<T>({ label, steps, value, format, onChange }: StepSliderProps<T>) {
  const index = Math.max(0, steps.indexOf(value))
  const percent = `${(index / (steps.length - 1)) * 100}%`

  return (
    <div className="range" style={{ '--lo': percent, '--hi': '100%' } as CSSProperties}>
      <div className="range-track" />
      <div className="range-fill" />
      <input
        type="range"
        min={0}
        max={steps.length - 1}
        value={index}
        aria-label={label}
        aria-valuetext={format(value)}
        onChange={(e) => onChange(steps[Number(e.target.value)])}
      />
    </div>
  )
}
