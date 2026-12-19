import { useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { RARITY_TRAITS, TRAIT_GROUPS, type TraitGroup } from '../data/rarity'
import { AGE_MAX, HEIGHT_MAX, HEIGHT_MIN, type MaritalStatus } from '../data/population'
import { track } from '../lib/analytics'
import { EDUCATION_STEPS, INCOME_STEPS, type MinEducation } from '../lib/filterOptions'
import { formatCount, formatIncome } from '../lib/format'
import {
  computeRarity,
  EMPTY_PROFILE,
  type Audience,
  formatFeet,
  formatOneIn,
  formatRarity,
  type CompareWith,
  type RarityProfile,
} from '../lib/rarity'
import { useIsVisible } from '../lib/useIsVisible'
import { useTweenedNumber } from '../lib/useTweenedNumber'
import { EstimateSwitch } from '../components/EstimateSwitch'
import { ShareButton } from '../components/ShareButton'

// "How rare am I": he fills in his own stats, the model counts how many men his age clear every
// bar he set. Everything here only ever narrows upward, so a man who ticks nothing is told he
// is everyone. See src/lib/rarity.ts for why that matters.

/** Youngest and oldest the form offers; the model thins out past this. */
const AGE_FLOOR = 18
const AGE_CEILING = 70

const EDUCATION_LABELS: Record<MinEducation, string> = {
  any: 'Rather not say',
  highSchool: 'High school',
  someCollege: 'Some college',
  bachelors: "Bachelor's",
  graduate: 'Graduate',
}

const MARITAL_LABELS: { value: MaritalStatus | 'any'; label: string }[] = [
  { value: 'any', label: 'Rather not say' },
  { value: 'neverMarried', label: 'Never married' },
  { value: 'divorcedNoKids', label: 'Divorced' },
  { value: 'divorcedWithKids', label: 'Divorced, kids' },
  { value: 'married', label: 'Married' },
]

type Tab = 'you' | TraitGroup

const TABS: { id: Tab; label: string }[] = [{ id: 'you', label: 'You' }, ...TRAIT_GROUPS]

export default function RarityApp() {
  const [profile, setProfile] = useState<RarityProfile>({ ...EMPTY_PROFILE, age: 27 })
  const [tab, setTab] = useState<Tab>('you')
  // On phones the result sits below the form, so keep the number on screen while he fills it in.
  const countRef = useRef<HTMLDivElement>(null)
  const countVisible = useIsVisible(countRef)
  const result = useMemo(() => computeRarity(profile), [profile])
  // Count the pool down rather than snapping to it, the way the calculator does.
  const tweened = useTweenedNumber(result.count)
  const update = (change: Partial<RarityProfile>) => setProfile((current) => ({ ...current, ...change }))

  const everyone = profile.audience === 'everyone'
  const setAudience = (audience: Audience) => {
    update({ audience })
    if (audience === 'everyone' && tab === 'deen') setTab('you')
  }

  const toggleTrait = (id: string) => {
    setProfile((current) => {
      const has = current.traits.includes(id)
      if (!has) track('rarity-trait', { trait: id })
      return { ...current, traits: has ? current.traits.filter((trait) => trait !== id) : [...current.traits, id] }
    })
  }

  const population = profile.audience === 'muslim' ? 'Muslim men' : 'men'
  const peerLabel = profile.compareWith === 'age' ? `${population} your age` : `${population} in America`

  // How much he has answered on each tab, so a long form shows its own progress.
  const answered: Record<Tab, number> = {
    you: [
      profile.height !== null,
      profile.minEducation !== 'any',
      profile.income > 0,
      profile.marital !== null,
      profile.praysFiveDaily,
      profile.mosqueWeekly,
    ].filter(Boolean).length,
    ...(Object.fromEntries(
      TRAIT_GROUPS.map((group) => [
        group.id,
        profile.traits.filter((id) => RARITY_TRAITS.find((trait) => trait.id === id)?.group === group.id).length,
      ]),
    ) as Record<TraitGroup, number>),
  }

  const headline = result.claimedNothing
    ? 'Go on then'
    : tweened < 1
      ? 'Nobody'
      : formatCount(Math.round(tweened))

  const shareText = result.claimedNothing
    ? 'How rare am I? Find out where you land among men in America.'
    : result.aloneInTheCountry
      ? `Apparently there is nobody else like me in America. ${result.verdict}.`
      : `There are about ${formatCount(Math.round(result.count))} ${population.toLowerCase()} in America like me. ${result.verdict}.`

  return (
    <div className="app rare">
      <header className="header">
        <h1>
          How rare <span>am I?</span>
        </h1>
        <p>Your stats against every {everyone ? 'man' : 'Muslim man'} in America. Just for fun.</p>
      </header>

      <main className="layout">
        <aside className="panel">
          {/* --slide-index tells the sliding highlight in styles.css which column to sit over. */}
          <div
            className="tabs tabs--five"
            role="tablist"
            aria-label="What to tell it"
            style={{ '--slide-index': TABS.findIndex((o) => o.id === tab) } as CSSProperties}
          >
            {TABS.map((option) => (
              <button
                key={option.id}
                type="button"
                role="tab"
                id={`tab-${option.id}`}
                aria-selected={tab === option.id}
                aria-controls={`panel-${option.id}`}
                tabIndex={tab === option.id ? 0 : -1}
                className={everyone && option.id === 'deen' ? 'tab is-disabled' : 'tab'}
                disabled={everyone && option.id === 'deen'}
                title={everyone && option.id === 'deen' ? 'Deen only applies to the Muslim count' : undefined}
                onClick={() => setTab(option.id)}
              >
                {option.label}
                {answered[option.id] > 0 && <span className="badge">{answered[option.id]}</span>}
              </button>
            ))}
          </div>

          <TabPanel id="you" current={tab}>
          <Field label="Out of">
            <div
              className="segmented"
              role="radiogroup"
              aria-label="Which men to count"
              style={
                { '--slide-count': 2, '--slide-index': profile.audience === 'muslim' ? 0 : 1 } as CSSProperties
              }
            >
              {([
                ['muslim', 'Muslim men'],
                ['everyone', 'All men'],
              ] as [Audience, string][]).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={profile.audience === value}
                  className={profile.audience === value ? 'is-active' : undefined}
                  onClick={() => setAudience(value)}
                >
                  {label}
                </button>
              ))}
            </div>
          </Field>

          <Field label="Age" value={`${profile.age}`}>
            <Slider
              label="Age"
              min={AGE_FLOOR}
              max={AGE_CEILING}
              value={profile.age}
              onChange={(age) => update({ age })}
            />
          </Field>

          <Field
            label="Height"
            value={profile.height === null ? 'Rather not say' : formatFeet(profile.height)}
          >
            <Slider
              label="Height"
              min={HEIGHT_MIN - 1}
              max={HEIGHT_MAX}
              value={profile.height ?? HEIGHT_MIN - 1}
              format={(inches) => (inches < HEIGHT_MIN ? 'Rather not say' : formatFeet(inches))}
              onChange={(inches) => update({ height: inches < HEIGHT_MIN ? null : inches })}
            />
          </Field>

          <Field label="Education" value={EDUCATION_LABELS[profile.minEducation]}>
            <Steps
              label="Education"
              steps={EDUCATION_STEPS}
              value={profile.minEducation}
              format={(level) => EDUCATION_LABELS[level]}
              onChange={(minEducation) => update({ minEducation })}
            />
          </Field>

          <Field label="Income" value={profile.income === 0 ? 'Rather not say' : formatIncome(profile.income)}>
            <Steps
              label="Income"
              steps={INCOME_STEPS}
              value={profile.income}
              format={(income) => (income === 0 ? 'Rather not say' : formatIncome(income))}
              onChange={(income) => update({ income })}
            />
          </Field>

          <Field label="Status">
            <div className="chips">
              {MARITAL_LABELS.map((option) => {
                const active = (profile.marital ?? 'any') === option.value
                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={active}
                    className={active ? 'chip is-active' : 'chip'}
                    onClick={() => update({ marital: option.value === 'any' ? null : (option.value as MaritalStatus) })}
                  >
                    {option.label}
                  </button>
                )
              })}
            </div>
          </Field>

          <p className="hint">Age and status pick who you're measured against. They don't make you rare.</p>

          <Field label="Practice">
            <div className="toggles">
              <Toggle
                label="Pray all five daily"
                checked={profile.praysFiveDaily && !everyone}
                disabled={everyone}
                onChange={(praysFiveDaily) => update({ praysFiveDaily })}
              />
              <Toggle
                label="At the masjid weekly"
                checked={profile.mosqueWeekly && !everyone}
                disabled={everyone}
                onChange={(mosqueWeekly) => update({ mosqueWeekly })}
              />
            </div>
            {everyone && <p className="hint">Deen only counts when you're counting Muslim men.</p>}
          </Field>

          </TabPanel>

          {TRAIT_GROUPS.map((group) => (
            <TabPanel key={group.id} id={group.id} current={tab}>
              <TraitChips group={group.id} chosen={profile.traits} onToggle={toggleTrait} />
            </TabPanel>
          ))}

          <button
            type="button"
            className="reset"
            onClick={() => {
              track('rarity-reset')
              setProfile({ ...EMPTY_PROFILE, age: profile.age })
            }}
          >
            Start over
          </button>
        </aside>

        <section className="results" aria-live="polite">
          <div className="count" ref={countRef}>
            {headline}
          </div>
          <div className="count-caption">
            {result.claimedNothing ? (
              <>Tell it something about yourself</>
            ) : result.aloneInTheCountry ? (
              <>fewer than one man left standing</>
            ) : (
              <>
                {population} in America like you · <strong>{formatOneIn(result.share)}</strong>
              </>
            )}
          </div>

          <div className="verdict">{result.verdict}</div>

          {!result.claimedNothing && (
            <p className="rarity-line">
              Rarer than <strong>{formatRarity(result.rarerThan)}</strong> of {peerLabel}
            </p>
          )}

          <div className="compare" role="radiogroup" aria-label="Who to compare with">
            {([
              ['all', 'All ages'],
              ['age', 'My age'],
            ] as [CompareWith, string][]).map(([value, label]) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={profile.compareWith === value}
                className={profile.compareWith === value ? 'is-active' : undefined}
                onClick={() => update({ compareWith: value })}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="result-actions">
            <ShareButton text={shareText} placement="rarity" nudgeKey={Math.round(result.count)} />
          </div>

          {result.steps.length > 0 && (
            <ol className="working">
              <li>
                <span>{peerLabel}</span>
                <strong>{formatCount(result.peers)}</strong>
              </li>
              {result.steps.map((step, index) => {
                const before = index === 0 ? result.peers : result.steps[index - 1].count
                const kept = before > 0 ? step.count / before : 0
                return (
                  <li key={step.label}>
                    <span>{step.label}</span>
                    {/* The share kept, so it's clear each step is judged on the men still
                        standing rather than on everyone. */}
                    <em>{kept >= 0.995 ? 'most men' : `${(kept * 100).toFixed(kept < 0.1 ? 1 : 0)}%`}</em>
                    <strong>{step.count >= 1 ? formatCount(Math.round(step.count)) : step.count.toFixed(2)}</strong>
                  </li>
                )
              })}
            </ol>
          )}

          {!everyone && (
            <EstimateSwitch value={profile.estimate} onChange={(estimate) => update({ estimate })} bayArea={false} />
          )}
        </section>
      </main>

      {/* On phones the result sits below the form, so keep it in view. */}
      <div className="count-bar" hidden={countVisible}>
        <strong aria-hidden="true">{headline}</strong>
        <span aria-hidden="true">{result.claimedNothing ? 'so far' : result.verdict}</span>
        <ShareButton text={shareText} placement="count bar" />
      </div>

      <footer className="footer">
        {/* This page is the brothers' side, so it offers the brothers' page. */}
        <nav className="footer-links">
          <a className="learn-more" href="/why-am-i-still-single/">
            Why am I still single?
          </a>
          <a className="learn-more" href="/dua-for-marriage/">
            Duas for marriage
          </a>
          <a className="learn-more learn-more--aside" href="/">
            Try the marriage calculator
          </a>
        </nav>
        <span>
          Counts come from the same model behind Naseeb Odds. Estimates, for fun, and not about any real person.
        </span>
      </footer>
    </div>
  )
}

function TabPanel({ id, current, children }: { id: Tab; current: Tab; children: ReactNode }) {
  return (
    <div
      className="tab-panel"
      role="tabpanel"
      id={`panel-${id}`}
      aria-labelledby={`tab-${id}`}
      hidden={id !== current}
    >
      {children}
    </div>
  )
}

function TraitChips({ group, chosen, onToggle }: { group: TraitGroup; chosen: string[]; onToggle: (id: string) => void }) {
  return (
    <div className="chips">
      {RARITY_TRAITS.filter((trait) => trait.group === group).map((trait) => {
        const active = chosen.includes(trait.id)
        return (
          <button
            key={trait.id}
            type="button"
            aria-pressed={active}
            className={active ? 'chip is-active' : 'chip'}
            onClick={() => onToggle(trait.id)}
          >
            {trait.label}
          </button>
        )
      })}
    </div>
  )
}

function Field({ label, value, children }: { label: string; value?: string; children: ReactNode }) {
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

interface SliderProps {
  label: string
  min: number
  max: number
  value: number
  format?: (value: number) => string
  onChange: (value: number) => void
}

function Slider({ label, min, max, value, format = String, onChange }: SliderProps) {
  const percent = `${((value - min) / (max - min)) * 100}%`
  return (
    <div className="range" style={{ '--lo': '0%', '--hi': percent } as CSSProperties}>
      <div className="range-track" />
      <div className="range-fill" />
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        aria-label={label}
        aria-valuetext={format(value)}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </div>
  )
}

interface StepsProps<T> {
  label: string
  steps: T[]
  value: T
  format: (value: T) => string
  onChange: (value: T) => void
}

function Steps<T>({ label, steps, value, format, onChange }: StepsProps<T>) {
  const index = Math.max(0, steps.indexOf(value))
  const percent = `${(index / (steps.length - 1)) * 100}%`
  return (
    <div className="range" style={{ '--lo': '0%', '--hi': percent } as CSSProperties}>
      <div className="range-track" />
      <div className="range-fill" />
      <input
        type="range"
        min={0}
        max={steps.length - 1}
        value={index}
        aria-label={label}
        aria-valuetext={format(value)}
        onChange={(event) => onChange(steps[Number(event.target.value)])}
      />
    </div>
  )
}

function Toggle({
  label,
  checked,
  disabled = false,
  onChange,
}: {
  label: string
  checked: boolean
  disabled?: boolean
  onChange: (checked: boolean) => void
}) {
  return (
    <label className={disabled ? 'toggle is-disabled' : 'toggle'}>
      <span>{label}</span>
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
      />
    </label>
  )
}

export { AGE_CEILING, AGE_FLOOR, AGE_MAX }
