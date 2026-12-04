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

  it('still offers the about page from the odds calculator', () => {
    // The new link sits beside this one; it must not have replaced it.
    expect(app).toContain('href={ABOUT_HASH}')
  })
})
