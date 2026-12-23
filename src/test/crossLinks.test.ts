import { describe, expect, it } from 'vitest'
import app from '../App.tsx?raw'
import rarityApp from '../rare/RarityApp.tsx?raw'
import indexHtml from '../../index.html?raw'

// The two calculators are separate pages in the same build, and neither is reachable from the
// other except by these links. Nothing else in the suite would notice if one went missing: the
// pages render fine on their own, so a dropped link is silent.

describe('the two calculators', () => {
  it('sends people from the odds calculator across to the rarity one', () => {
    // The footer row used to carry this link directly. It now goes through the about panel's
    // "Read more" list, so the guard checks the whole chain rather than one href: the footer
    // has to open #about, and #about has to list the rarity page. Either half breaking leaves
    // the brothers' calculator with nothing pointing at it from the front page.
    expect(app).toContain('ABOUT_HASH')
    expect(indexHtml).toContain('id="about"')
    expect(indexHtml).toContain('href="/how-rare-am-i/"')
  })

  it('sends them back again', () => {
    expect(rarityApp).toContain('href="/"')
  })

  it('offers the naseeb pages and the duas from both calculators', () => {
    // These sit in the footer row. Same hazard as the links above: the pages render fine
    // without them, so losing one is silent.
    expect(app).toContain("'/why-am-i-not-married/'")
    expect(app).toContain("'/why-am-i-still-single/'")
    expect(app).toContain('href="/dua-for-marriage/"')
    expect(rarityApp).toContain('href="/why-am-i-still-single/"')
    expect(rarityApp).toContain('href="/dua-for-marriage/"')
  })

  it('leads the footer row with the about panel', () => {
    // Order is the point of this one: "What is this?" is meant to come before the two reading
    // links, so a first-time reader meets the explanation before the essays. Comparing
    // positions in the source keeps that from drifting silently in a later edit.
    const about = app.indexOf('What is this?')
    const single = app.indexOf('Why am I still single?')
    const duas = app.indexOf('Duas for marriage')
    expect(about).toBeGreaterThan(-1)
    expect(about).toBeLessThan(single)
    expect(single).toBeLessThan(duas)
  })

  it('no longer sends people to the rarity page from the footer row itself', () => {
    // Deliberate: "For the boys" was dropped from the row to make space for "What is this?".
    // The page is still linked from the about panel and from the brothers' guide, so it is a
    // click further away rather than orphaned. Recorded here so it reads as a decision.
    expect(app).not.toContain('href="/how-rare-am-i/"')
  })
})
