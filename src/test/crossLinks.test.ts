import { describe, expect, it } from 'vitest'
import app from '../App.tsx?raw'
import rarityApp from '../rare/RarityApp.tsx?raw'

// The two calculators are separate pages in the same build, and neither is reachable from the
// other except by these links. Nothing else in the suite would notice if one went missing: the
// pages render fine on their own, so a dropped link is silent.

describe('the two calculators', () => {
  it('sends people from the odds calculator across to the rarity one', () => {
    expect(app).toContain('href="/how-rare-am-i/"')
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

  it('no longer links the about page, which is now reachable only at #about', () => {
    // Deliberate: the "What is this? Learn more" pill was removed from the footer row. The
    // panel still exists and still renders at #about, and its text is still in index.html for
    // crawlers, but nothing on the page points at it any more. This assertion is here so that
    // is a recorded decision rather than something that looks like an accident later.
    expect(app).not.toContain('ABOUT_HASH')
  })
})
