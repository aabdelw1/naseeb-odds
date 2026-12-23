import { describe, expect, it } from 'vitest'
import css from '../styles.css?raw'
import articleCss from '../../public/article.css?raw'

// A stray closing brace in CSS is silent: the parser discards it AND swallows the rule that
// follows, so one declaration quietly stops applying and nothing errors, nothing fails to
// build, and the only symptom is a margin that looks wrong. That is exactly what happened to
// .view-switch, which sat directly after an extra "}" and lost its spacing on production.

const sheets: [string, string][] = [
  ['src/styles.css', css],
  ['public/article.css', articleCss],
]

/** Braces outside comments and strings; a bare count would trip over content: "}". */
function braceBalance(source: string): number {
  const withoutComments = source.replace(/\/\*[\s\S]*?\*\//g, '')
  const withoutStrings = withoutComments.replace(/"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'/g, '""')
  let depth = 0
  let lowest = 0
  for (const character of withoutStrings) {
    if (character === '{') depth++
    else if (character === '}') depth--
    if (depth < lowest) lowest = depth
  }
  // A negative low-water mark means a "}" arrived with nothing open: the stray-brace bug.
  expect(lowest).toBe(0)
  return depth
}

describe('the stylesheets', () => {
  for (const [name, source] of sheets) {
    it(`${name} closes every block it opens`, () => {
      expect(braceBalance(source)).toBe(0)
    })
  }

  it('still carries the rule that the stray brace used to swallow', () => {
    expect(css).toMatch(/\.view-switch\s*\{[^}]*margin:/)
  })
})
