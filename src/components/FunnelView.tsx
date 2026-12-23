import type { SexFilter } from '../lib/filters'
import { biggestCut, type FunnelStep } from '../lib/funnel'
import { useFunnelRows } from '../lib/funnelRows'
import { formatCount, formatOneIn } from '../lib/format'

/**
 * The search as a funnel, one row per filter, in the order they were applied.
 *
 * The crowd and the map both answer "how rare is this". Neither answers "which of my filters
 * did that", and that is often the more useful question: a search can lose nine tenths of its
 * people to one unremarkable-looking toggle and nothing else on the page says which.
 *
 * Each bar is the share KEPT FROM THE ROW ABOVE. Against the whole population every row after
 * the first two would be a stub and the one thing worth seeing would be invisible.
 *
 * Rows are plain divs with a transform on the fill, so a changed search animates by moving the
 * bars that are still there rather than by rebuilding the list. Keying each row on its filter
 * means React keeps a row that survived a change and only animates the ones that did not.
 *
 * Arriving and leaving are staged, a row at a time; see src/lib/funnelRows.ts for why.
 */

interface Props {
  steps: FunnelStep[]
  sex: SexFilter
}

export function FunnelView({ steps, sex }: Props) {
  const rows = useFunnelRows(steps)
  const worst = biggestCut(steps)
  const colour = sex === 'female' ? 'sister' : 'brother'
  const start = steps[0]?.count ?? 0
  const end = steps[steps.length - 1]?.count ?? 0

  return (
    <div className="funnel">
      <ol className="funnel-rows">
        {rows.map((row, index) => {
          const step = row.step
          const cut = worst !== null && step.key === worst.key
          return (
            <li
              key={step.key}
              className={`funnel-row${cut ? ' funnel-row--cut' : ''}${
                row.leaving ? ' funnel-row--leaving' : ''
              }`}
              // Each row arrives a beat after the one above, so adding a filter reads as the
              // list growing downwards rather than as the whole chart flashing.
              style={{ '--row': index } as React.CSSProperties}
            >
              <span className="funnel-label">{step.label}</span>
              <span className="funnel-track">
                <span
                  className={`funnel-fill funnel-fill--${cut ? 'cut' : colour}`}
                  // scaleX rather than width: it is composited, so a dozen bars moving at once
                  // costs no layout, and it slides from wherever it was to wherever it goes.
                  // A sliver at the floor, so a brutal filter still leaves something to see -
                  // but a true nothing when the row is arriving or on its way out.
                  style={{ transform: `scaleX(${row.fill === 0 ? 0 : Math.max(row.fill, 0.004)})` }}
                />
              </span>
              <span className="funnel-count">{formatCount(step.count)}</span>
            </li>
          )
        })}
      </ol>

      <p className="funnel-note">
        Each bar is the share kept from the row above.{' '}
        {worst ? (
          <>
            <strong>{worst.label}</strong> cuts the most: about {formatOneIn(worst.kept)} remain.
          </>
        ) : (
          'Nothing is filtered yet, so nothing has been cut.'
        )}
        {start > 0 && end > 0 && steps.length > 1 && (
          <> Everything together leaves {formatOneIn(end / start)}.</>
        )}
      </p>
    </div>
  )
}
