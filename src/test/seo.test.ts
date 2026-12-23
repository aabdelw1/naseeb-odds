import { describe, expect, it } from 'vitest'
import divorce from '../../public/divorce-and-remarriage/index.html?raw'
import dua from '../../public/dua-for-marriage/index.html?raw'
import muslims from '../../public/muslims-in-america/index.html?raw'
import single from '../../public/single-muslims/index.html?raw'
import notMarried from '../../public/why-am-i-not-married/index.html?raw'
import stillSingle from '../../public/why-am-i-still-single/index.html?raw'
import sitemap from '../../public/sitemap.xml?raw'
import robots from '../../public/robots.txt?raw'
import indexHtml from '../../index.html?raw'

// These pages are served straight out of public/ and never go through the build, so nothing
// else in the suite reads them. A broken anchor or a canonical pointing at the wrong URL would
// render perfectly and fail silently, which is the whole reason this file exists.
const PAGES: [string, string][] = [
  ['divorce-and-remarriage', divorce],
  ['dua-for-marriage', dua],
  ['muslims-in-america', muslims],
  ['single-muslims', single],
  ['why-am-i-not-married', notMarried],
  ['why-am-i-still-single', stillSingle],
]
const bySlug = new Map(PAGES)

describe('every article page', () => {
  for (const [slug, html] of PAGES) {
    it(`${slug} names itself once, and consistently`, () => {
      const canonical = html.match(/<link rel="canonical" href="([^"]+)"/)
      expect(canonical, 'canonical').not.toBeNull()
      expect(canonical![1]).toBe(`https://naseebodds.com/${slug}/`)
      // A canonical and an og:url that disagree is the standard way to split a page's own ranking.
      expect(html).toContain(`<meta property="og:url" content="https://naseebodds.com/${slug}/" />`)
      const description = html.match(/<meta\s+name="description"\s+content="([^"]+)"/s)
      expect(description, 'description').not.toBeNull()
      expect(description![1].length).toBeGreaterThan(50)
      expect(description![1].length).toBeLessThan(200)
    })

    it(`${slug} carries structured data with dates and a trail`, () => {
      const block = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)
      expect(block, 'ld+json').not.toBeNull()
      const graph = JSON.parse(block![1])['@graph'] as Record<string, string>[]
      const types = graph.map((node) => node['@type'])
      expect(types).toContain('Article')
      expect(types).toContain('BreadcrumbList')

      const article = graph.find((node) => node['@type'] === 'Article')!
      for (const field of ['datePublished', 'dateModified'] as const) {
        expect(article[field], field).toMatch(/^\d{4}-\d{2}-\d{2}$/)
        // A date in the future is the one that quietly discredits all the others.
        expect(new Date(article[field]).getTime(), field).toBeLessThanOrEqual(Date.now())
      }
      expect(new Date(article.dateModified).getTime()).toBeGreaterThanOrEqual(
        new Date(article.datePublished).getTime(),
      )
    })

    it(`${slug} gives every section an anchor to link to`, () => {
      const sections = [...html.matchAll(/^ {6}<h2(?: id="([^"]+)")?>/gm)]
      expect(sections.length).toBeGreaterThan(0)
      for (const [, id] of sections) expect(id, `${slug} has an h2 with no id`).toBeTruthy()
      const ids = sections.map(([, id]) => id)
      expect(new Set(ids).size, `${slug} repeats an anchor`).toBe(ids.length)
    })

    it(`${slug} only links to anchors that exist`, () => {
      for (const [, path, anchor] of html.matchAll(/href="(\/[a-z-]*\/)#([a-z-]+)"/g)) {
        const target = path === '/' ? indexHtml : bySlug.get(path.split('/').join(''))
        expect(target, `${slug} links to ${path}, which is not a page`).toBeTruthy()
        expect(target!, `${slug} -> ${path}#${anchor} is a dead anchor`).toContain(`id="${anchor}"`)
      }
    })
  }
})

describe('the sitemap', () => {
  it('lists every article, each with a date that has already happened', () => {
    for (const [slug] of PAGES) expect(sitemap).toContain(`https://naseebodds.com/${slug}/`)
    const locations = [...sitemap.matchAll(/<loc>/g)].length
    const dates = [...sitemap.matchAll(/<lastmod>([\d-]+)<\/lastmod>/g)].map(([, date]) => date)
    expect(dates.length, 'every url needs a lastmod').toBe(locations)
    for (const date of dates) expect(new Date(date).getTime()).toBeLessThanOrEqual(Date.now())
    // The two app pages sit alongside the articles; a new page must be added here too.
    expect(locations).toBe(PAGES.length + 2)
  })

  it('is reachable, and nothing is blocked', () => {
    expect(robots).toContain('Sitemap: https://naseebodds.com/sitemap.xml')
    expect(robots).not.toMatch(/^Disallow: \/\s*$/m)
  })
})

describe('the istikhara section', () => {
  it('is linkable, and headed with what people actually search', () => {
    expect(dua).toContain('<h2 id="istikhara">Dua al-istikhara for marriage</h2>')
    expect(dua).toContain('id="how-to-pray-istikhara"')
    // Arabic, a transliteration and a translation, or it is not usable by whoever came for it.
    const section = dua.slice(dua.indexOf('id="istikhara"'), dua.indexOf('id="asking-for-years"'))
    for (const part of ['class="ar"', 'class="tr"', 'class="en"', 'sunnah.com/bukhari:1166']) {
      expect(section, part).toContain(part)
    }
  })

  it('is linked to by name from everywhere else', () => {
    const linking = PAGES.filter(([, html]) => html.includes('/dua-for-marriage/#istikhara'))
    expect(linking.length).toBe(PAGES.length - 1)
    expect(indexHtml).toContain('/dua-for-marriage/#istikhara')
  })
})

describe('transliteration', () => {
  it('uses dotted letters rather than the look-alikes that render wrong', () => {
    // h-circumflex, t-cedilla and an IPA fricative once stood in for h, t and z with dots.
    for (const [slug, html] of PAGES) {
      for (const wrong of ['&#293;', '&#355;', '&#657;', '&#655;']) {
        expect(html, `${slug} still has ${wrong}`).not.toContain(wrong)
      }
    }
  })
})
