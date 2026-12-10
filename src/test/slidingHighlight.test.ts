import { describe, expect, it } from 'vitest'
import filterPanel from '../components/FilterPanel.tsx?raw'
import estimateSwitch from '../components/EstimateSwitch.tsx?raw'
import rarityApp from '../rare/RarityApp.tsx?raw'
import styles from '../styles.css?raw'

// The highlight that slides along the tabs and the segmented rows is positioned entirely in CSS,
// from --slide-index and --slide-count. Nothing measures the layout, which is what keeps it in
// step at every width, but it also means a row that forgets to set those variables silently
// parks its highlight over the first column and never moves it. Rendering would not catch it
// either: the page looks fine, just wrong. So check every row sets them.

const SOURCES: [string, string][] = [
  ['FilterPanel', filterPanel],
  ['EstimateSwitch', estimateSwitch],
  ['RarityApp', rarityApp],
]

/** Every element whose className mentions `tabs` or `segmented`, with the JSX that follows it. */
function rows(source: string): string[] {
  const found: string[] = []
  const opening = /className=(?:"([^"]*)"|\{[^}]*\})/g
  for (let match = opening.exec(source); match !== null; match = opening.exec(source)) {
    const classes = match[1] ?? source.slice(match.index, opening.lastIndex)
    if (!/\b(tabs|segmented)\b/.test(classes)) continue
    // The attributes of this element: up to the end of its opening tag.
    found.push(source.slice(match.index, source.indexOf('>', match.index)))
  }
  return found
}

describe('the sliding highlight', () => {
  it('is set up on every tab row and segmented control', () => {
    for (const [name, source] of SOURCES) {
      const found = rows(source)
      expect(found.length, `${name} has no tabs or segmented rows`).toBeGreaterThan(0)
      for (const row of found) {
        expect(row, `${name}: a row sets no --slide-index`).toContain('--slide-index')
      }
    }
  })

  it('tells a row with more or fewer than three columns how many it has', () => {
    // Three is the default in the stylesheet, so only the others have to say.
    expect(estimateSwitch).toContain('--slide-count')
    expect(filterPanel).toContain('--slide-count')
    expect(rarityApp).toContain('--slide-count')
    expect(styles).toContain('--slide-count: 5')
  })

  it('keeps the highlight inside its column', () => {
    // Pseudo-elements are not covered by the `*` box-sizing reset, so without this the border
    // of the tabs' highlight sits outside its width and it drifts 2px further along every step.
    const pill = styles.slice(styles.indexOf('.tabs::before,'), styles.indexOf('.tabs[data-pill'))
    expect(pill).toContain('box-sizing: border-box')
    expect(pill).toContain('translateX')
  })

  it('stops the animation for anyone who asked for less motion', () => {
    const reduced = styles.slice(styles.indexOf('@media (prefers-reduced-motion: reduce)'))
    expect(reduced).toContain('.segmented::before')
    expect(reduced).toContain('.tabs::before')
  })
})
