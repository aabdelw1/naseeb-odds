# Naseeb Odds

A just-for-fun calculator, inspired by the "Female Delusion Calculator": start with every Muslim in the United States, apply filters, and watch the circle of people shrink.

Each icon stands for a number of people (10,000, 1,000, 100, …). As filters narrow the pool, the circle shrinks and the unit steps down.

## Run it

```bash
npm install
npm run dev
```

## Data

The numbers are **estimates**, some researched and some approximated.

**How the numbers combine.** [`src/lib/model.ts`](src/lib/model.ts) builds a synthetic population of US Muslims out of ~37,000 cells, one per combination of age band, sex, ethnicity, generation, education, marital status and sect. Each cell also carries its odds of praying all five, going to mosque weekly, wearing hijab and being a convert, plus an earnings curve. The cell sizes and odds are then calibrated ("raked") until the whole population reproduces every published figure below at once. The filters add up the matching cells, so traits that go together in real life go together in the app. For example, $250k+ earners are mostly degree holders, immigrants are more often married, and converts are mostly US-born.

Researched:
- **Total:** ~4.5M Muslims of all ages, per the [US Religion Census 2020](https://www.usreligioncensus.org/node/1641). This is consistent with [Pew's 2023–24 finding](https://www.pewresearch.org/religious-landscape-study/religious-tradition/muslim/) that about 1% of US adults are Muslim. The age mix follows [Pew 2017](https://www.pewresearch.org/religion/2017/07/26/demographic-portrait-of-muslim-americans/).
- **Adult sex ratio:** [ISPU American Muslim Poll, 2025](https://ispu.org/poll/american-muslim-poll-2025-full-report-2/): 56% of adults are men.
- **Ethnicity:** Arab 23%, Black 23%, Desi 25%, White (non-Arab: Persian, Turkish, Afghan, Balkan, converts) 17%, Other 12%. No single survey measures Arab Muslims well, so this blends three estimates:
  - ISPU 2025 self-ID (Black 28%, Asian 24%, white 20%, Arab 12%). Its Arab figure is a floor, because many Arabs tick "white".
  - [Pew 2017](https://www.pewresearch.org/religion/2017/07/26/demographic-portrait-of-muslim-americans/) immigrant origins: 25% of immigrant Muslims come from the Middle East–North Africa, which works out to ~19% Arab and ~20% Black.
  - Top-down: [2.7–3.7M Arab Americans](https://en.wikipedia.org/wiki/Arab_Americans), 24–35% of them Muslim, is ~19–38% of US Muslims.
- **Height:** US-born Muslims use [CDC NHANES 2015–2018](https://www.cdc.gov/nchs/data/series/sr_03/sr03-046-508.pdf) averages for their race, since children of immigrants grow taller than their parents. Immigrants use [home-country averages](https://en.wikipedia.org/wiki/Human_height_by_country).
- **Education gaps between groups:** [ISPU 2025](https://ispu.org/poll/american-muslim-poll-2025-full-report-2/) found 35% of Black, 14% of White and 10% of Asian Muslims have a high school diploma or less.

- **Religion and background:** [Pew 2017 full report](https://www.pewresearch.org/wp-content/uploads/sites/7/2017/07/U.S.-MUSLIMS-FULL-REPORT.pdf):
  - Prays all 5 daily: 42% overall, 39% of men, 45% of women, rising from 33% at 18–29 to 53% at 55+.
  - Mosque weekly: 43% overall, 48% of men, 37% of women (Sunni 50%, Shia 17%).
  - Sect: Sunni 55%, Shia 16%, just Muslim 14%.
  - Education by birthplace: 38% of immigrants and 21% of US-born have a college degree or more. The model scales these up to [Pew's 2023–24 figures](https://www.pewresearch.org/short-reads/2025/06/18/how-us-muslims-compare-with-other-americans-religiously-and-demographically/) (44% college graduates, 26% postgraduate), keeping the gap between immigrants and US-born.
  - Degrees by age and sex follow the general US pattern ([Census CPS 2024](https://www.census.gov/data/tables/2024/demo/educational-attainment/cps-detailed-tables.html), [NCES](https://nces.ed.gov/programs/digest/d23/tables/dt23_104.20.asp)). For example, ages 25–29: women 45.5%, men 34.9%.
  - Generation: immigrant 58%, 2nd gen 18%, 3rd gen+ 24%. Converts: 23%.
  - By birthplace: immigrants are older and 70% married, while US-born adults are 45% under 30 and 29% married.
  - Prayer and mosque rates by sex, age, degree, birthplace, marriage, sect and origin.
  - Hijab: 38% of Muslim women always wear a headcover in public and 5% most of the time, so the filter counts 43%. The only split Pew gives is by education: 44% of women without a degree always cover against 24% of graduates. Muslim women hold degrees far more often now than in 2017, so those two rates no longer average to Pew's own overall rate; the model keeps the gap between them and moves both until they do.
- **In shape** ([`src/data/fitness.ts`](src/data/fitness.ts)) means not obese, a BMI under 30. That is a low bar: overweight people pass. No survey measures it for American Muslims, so each cell takes the rate for Americans of its own background and sex ([NHANES 2017–18](https://www.cdc.gov/nchs/products/databriefs/db360.htm)), moved by age ([NHANES 2021–23](https://www.cdc.gov/nchs/products/databriefs/db508.htm)) and by schooling and income within that background and sex ([NHANES 2011–14](https://www.cdc.gov/mmwr/volumes/66/wr/mm6650a1.htm)).
  - Immigrants are lighter: NHIS puts the odds of obesity at 0.81 for [Arab immigrants and 0.70 for Middle Eastern ones](https://pmc.ncbi.nlm.nih.gov/articles/PMC10703351) against US-born white adults, and at 0.30 for men and 0.52 for women among [African immigrants](https://pmc.ncbi.nlm.nih.gov/articles/PMC4544602) against US-born Black adults. The [second generation is heavier than the first](https://pmc.ncbi.nlm.nih.gov/articles/PMC8642640), not lighter.
  - Income is worth a lot to white and Asian women and next to nothing to men and Black women. Half of the published income gap is added on top of schooling, since high earners are mostly graduates; that half is a guess.
  - The estimate switch leaves these rates alone.
- **Earnings:**
  - Earnings by education: [BLS usual weekly earnings by education](https://www.bls.gov/charts/usual-weekly-earnings/usual-weekly-earnings-by-quartiles-and-selected-deciles-by-education.htm) (medians and spread). The income filter is personal earnings.
  - Self-employment: that BLS series covers wage and salary workers, so each cell splits its earners into three ([BLS Spotlight on Statistics](https://www.bls.gov/spotlight/2016/self-employment-in-the-united-states/home.htm), and see [`src/data/selfEmployment.ts`](src/data/selfEmployment.ts)). About 7% are unincorporated sole proprietors, on a median a third below an employee's with a much wider spread; about 4% own an incorporated business, on a median about a fifth above. The two rates move opposite ways with schooling — sole proprietorship is U-shaped and commonest with no diploma, while incorporated ownership climbs with every degree — so lumping them together would put the corner-shop owner and the surgeon with a practice at the same median. Together the three curves are wider than the single wage curve they replace, at the same median: thinner below it, fatter above.
  - The top of the distribution: above $300k each curve switches from a log-normal to a Pareto tail ([`src/data/earnings.ts`](src/data/earnings.ts)). Real top incomes thin by a constant factor for every doubling of income; a log-normal keeps getting steeper, and this model used to thin 8.4x from $250k to $500k, then 13.5x, 19x, 25x, which put far too few people at the top. The index is calibrated from [IRS SOI](https://www.irs.gov/pub/irs-pdf/p1304.pdf) tax-year 2023, where 1.6% of returns report $500k+ of AGI and 0.5% report $1M+: a ratio of 3.2 per doubling, or an index of 1.68. Earnings are given a steeper tail than that, because the people at the very top draw most of their income from capital and none of that is modelled here, and business income is given a fatter one than wages, because a salary is capped by what a firm will pay one person and a share of profit is not.
  - The income slider stops at **$500k**. That is the last stop with a published figure behind it; past it the answer would rest on the tail index alone, which is reasoned rather than sourced.
  - The **runs their own business** filter reads straight off those curves rather than multiplying two odds together. Asking for an owner *on* a wage is a joint question, and the naive product is wrong in both directions at once, because the two kinds of owner sit either side of the wage they replaced. For never-married brothers 25–40 on $250k+, the model finds about 1,100 business owners where the product of the two filters would say about 490.
  - Earnings by age: men 45–54 out-earn men 25–34 by 1.27× at the median ([BLS usual weekly earnings, Q3 2026](https://www.bls.gov/news.release/wkyeng.t03.htm): $1,563 against $1,228 a week), and the model's age curve in [`src/data/earnings.ts`](src/data/earnings.ts) is set to hit that ratio. The spread widens with age too, not just the median: a 25-year-old cohort has barely started to separate, while a 55-year-old one holds both the man who never left the shop floor and the man who owns the firm. Without that widening every age moves in lockstep and the top of the distribution comes out as young as the middle of it — $500k+ earners were 11.4% under 30, against 6.8% now, and a 50-year-old's edge over a 30-year-old stayed flat at about 1.3× no matter where the bar was set, where it now climbs 1.5× → 2.2× → 2.4× as the bar rises from $100k to $500k.
  - Employment: 60% of Muslim adults work (Pew). Degree holders are more likely to work, following [BLS employment rates by education](https://www.bls.gov/news.release/empsit.t04.htm).
  - US-born earnings by background: [Pew's second-generation Americans](https://www.pewresearch.org/social-trends/2013/02/07/chapter-2-demographic-portrait-of-adult-children-of-immigrants/) household incomes.
  - Relative standing by ethnicity: [ISPU 2025](https://ispu.org/poll/american-muslim-poll-2025-full-report-2/) household incomes of $100k+ (White 44%, Asian 34%, Arab 19%, Black 7%).

Guessed outright, and the only one in that category:
- **willingness to relocate for a marriage** ([`src/data/relocation.ts`](src/data/relocation.ts)). No survey of this exists for American Muslims, by sex or otherwise. The nearest published figures answer different questions: Census CPS ASEC has a marital-status change behind about 6% of all moves in 2022, which is moves made rather than willingness, and a Prudential/Morning Consult survey has about 6 in 10 willing to relocate for a *job*, which pays you to move. On two of the three shapes the model uses, the general-population evidence points the other way and is overridden deliberately: a 2020 Redfin survey found high earners had moved *more*, not less, and [Reuschke's](https://www.regionalstudies.org/wp-content/uploads/2018/07/reuschke.pdf) longitudinal work found the self-employed were *not* less mobile. The direction here is reasoned from the marriage context instead, where the ask is to give up a local income rather than relocate it, and where the expectation that the bride moves is close to a default. Levels: about 10% of brothers and 85% of sisters, falling with earnings (a brother asked for at $500k is near 2%) and falling again for anyone running their own business. First thing to replace if a real survey lands.

Approximated:
- the starting shape of marital status by age (general US pattern), later calibrated to Pew
- the share of divorced people with kids
- generation and sect mix within each ethnicity
- converts by generation and ethnicity
- how many young adults have finished degrees
- how far earnings spread out within an age group (the median by age is published, the widening spread is not), and earnings for women
- the spread of each kind of business income, the split between employees and incorporated owners inside the BLS median, and how self-employment rises with age (the rates carry no age profile, so they understate older business owners)
- the two Pareto indexes for the top tail: the IRS ratio they start from is published, the step from AGI to earnings and the gap between wages and business income are not
- how strongly religious practices overlap
- who wears hijab beyond Pew's two published rates (`HIJAB_TILTS`): more likely with prayer and mosque attendance, among immigrants, among Sunni women, with age, and among converts. The tilts decide who covers; the published rates still decide how many. The generation fade applies to women born into Islam, so the overall third-generation rate is higher rather than lower, since most third-generation Muslim women are Black American converts and their daughters.

Height depends on sex, ethnicity and birthplace. Improve these before quoting any result.

## Estimate

The Conservative / Realistic / Generous switch under the count sets how hopeful the count is. It moves the biggest uncertainties within plausible ranges:

| | Conservative | Realistic | Generous (default) |
| --- | --- | --- | --- |
| US Muslims | 3.45M (Pew 2017) | 4.5M (US Religion Census 2020) | 5.5M (a 2026 estimate) |
| Bay Area Muslims | 139k (US Religion Census 2020, nine counties) | 195k (in between) | 250k (Bay Area Muslim Study, 2013) |
| Prayer and mosque rates | ~6 points lower | as reported | ~6 points higher |
| Earnings | 10% lower | as reported | 10% higher |

The model is calibrated and tested at Realistic. Links that hold a search always name their estimate; one without it dates from when Realistic was the default, and opens at Realistic.

## Bay Area

The Bay Area option is hidden in the app for now (`SHOW_REGION_FILTER` in [`FilterPanel.tsx`](src/components/FilterPanel.tsx)). The model and tests still cover it.

Choosing **Bay Area** switches to a second set of population cells. They are re-weighted to [The Bay Area Muslim Study](https://ispu.org/research-areas/the-bay-area-muslim-study/) (ISPU / One Nation Bay Area, 2013, 1,100+ respondents), keeping the national age and sex mix:
- **Ethnicity:** South Asian 30%, Arab 23%, Afghan/White/Iranian 25%, African American 9%, other 13%.
- **Background:** 64% immigrants; married 59%, never married 33%; Sunni 75%, just Muslim 14%.
- **Education:** 60% have a bachelor's or higher (vs 31% of Muslims nationally), with the study's gaps between groups.
- **Earnings:** 1.3× the national level for the same education, age and sex. [BLS](https://www.bls.gov/regions/west/news-release/occupationalemploymentandwages_sanjose.htm) mean wages run 44–71% above the national average, part of which the Bay Area's education mix already explains. Income gaps by ethnicity follow the study's $100k+ households (South Asian 49% down to African American and Afghan 10%).

How many Bay Area Muslims there are is uncertain. [US Religion Census 2020](https://www.thearda.com/us-religion/census/congregational-membership?y=2020&t=0&c=06001) county counts add up to about 139k (Alameda 57k, Santa Clara 41k, San Mateo 11k, Contra Costa 11k, San Francisco 9k, Marin 7k, others 2k), while the Bay Area Muslim Study estimated 250k. The estimate switch covers that range.

The Bay Area is not modeled separately for heights, prayer or conversion; those follow the national cells. White Muslims there are mostly Afghan, so they earn less than White (mostly Iranian) Muslims nationally.

The result is drawn three ways, behind a **Map / People / Bars** switch. The page opens on the map. Bars shows what each filter cost; the other two draw the result itself:

- **People** is the crowd: the pool drawn as figures, with the ones who match lit and the rest
  left in slate. Picking brothers or sisters chooses *which* crowd you are looking at rather
  than greying out half of the one you had, so a search for brothers is a full field of brothers,
  all lit, and every other filter dims from there. A demanding search is a handful of lit figures among hundreds, which is
  the thing the old shrinking disc could not show: 276 people and 276,000 filled it identically
  and only the legend underneath said which you were looking at.
- **Map** is the same number put where the people actually are. Dot positions are generated at
  build time by [`scripts/build-map.mjs`](scripts/build-map.mjs) from the [2020 US Religion
  Census](https://www.usreligioncensus.org/) via the ARDA: every state gets its published
  share of Muslim adherents, and within a state the dots are pulled towards the metro areas
  the census's metro table reaches. Multiplying those published shares by census population
  reproduces the ARDA's own adherent counts (Chicago 454,946; New York 906,604; Washington
  212,671; Detroit 196,878), which is the check that it is the right denominator. Everything
  the metro table does not reach stays in its state, spread evenly, rather than being given an
  invented city.
- The cloud is **shuffled**, which is what lets one list serve every search: lighting the first
  N dots is an unbiased sample of the country, so the lit dots fall where that many people would.
- **The crowd's scale is the pool's**, in [`src/lib/crowdScale.ts`](src/lib/crowdScale.ts): the
  coarsest unit that fits the whole pool in frame, held still while you filter, so the lit share
  is the real share. When a result is smaller than one figure, that figure is opened up beside
  the crowd at one dot per person.
- **The map is full until everyone fits, then one dot per person**, in
  [`src/lib/mapLayout.ts`](src/lib/mapLayout.ts). It holds 25,000 dots on a desktop and 12,500 on
  a phone. Above that the dots stay full, the people per dot in the legend falls, and fine dust
  behind them ([`src/components/MapDust.tsx`](src/components/MapDust.tsx)) thins to suggest the
  people who do not get a dot; from there down the dots empty exactly as the search does. It draws the matches alone and leaves "out of how many"
  to the crowd.
- **The map does not reshape with the filters.** Narrowing to Arab, or to $250k, thins every
  city by the same proportion, because the model has no geography in it beyond a US / Bay Area
  switch. Lighting up Dearborn for Arab and Minneapolis for Somali would mean ethnicity-by-metro
  numbers that are mostly not published, so the map says what it is doing underneath it instead.
- It is ~80KB of generated geography in its own chunk, and ~50KB more that only a desktop loads. The page opens on the map, so every
  visit fetches it, but the count and the filters are usable before it arrives.
- **It draws on a `<canvas>`, not as SVG**, and the fade is hand-rolled rather than CSS. The
  first version was 5,500 `<circle>` elements with a transition on each, which measured badly:
  changing a filter gave 26 frames in 1.8s with 375ms stalls, against a steady 8.3ms per frame
  in the people view. Animating a class across thousands of SVG nodes means style recalculation
  and paint on all of them at once. On canvas the same change holds 8.3ms with no frame over
  10ms. Dot alphas are rounded into 16 buckets so a frame is a few hundred fills at most rather than 25,000.

**Need ideas?**, a small link beside Reset, opens a row of named one-tap searches ("The aunty's list", "MSA president"), listed in [`src/lib/presets.ts`](src/lib/presets.ts). Each is an ordinary set of filters: tapping one replaces the current search, and it stays lit only while the search is exactly that preset. One that doesn't name a gender keeps whoever is being looked for. Add or rename them there; the tests check each still finds someone and survives a shared link.

Filters, in three tabs. Chip groups start on **Any**; tapping chips narrows to just those, and removing them all goes back to Any.
- **Basics:** gender, age range, ethnicity (Arab / Black / Desi / White / Other), and born in the US (FOB, meaning immigrant / 2nd gen / 3rd gen+).
- **Life:** marital status (never married / divorced, no kids / divorced with kids / widowed / married), height range, minimum education, minimum income (up to $500k), runs their own business, willing to relocate, and in shape (not obese).
- **Deen:** prays all 5 daily, goes to mosque weekly, wears hijab (narrows the sisters and leaves the brothers alone; greyed out only when the search is for brothers), sect (Sunni / Shia / Just Muslim / Other), and convert (born Muslim / convert).

## Tests

```bash
npm test
```

- [`invariants.test.ts`](src/test/invariants.test.ts) checks the basic rules:
  - Counts are whole, never negative, and never above the total.
  - Adding a filter never raises the count.
  - A filter's options add up to the whole.
  - Raising minimum income or education only shrinks the pool.

  It covers every pair of filter values and 300 random combinations of all filters.
- [`calibration.test.ts`](src/test/calibration.test.ts) checks that the model reproduces each published figure it is built from.
- [`plausibility.test.ts`](src/test/plausibility.test.ts) checks relationships that must hold for combinations to make sense. For example, each step up in education raises every income tier, and immigrants are more often married at every age.

```bash
npm run report
```

Prints cross-tabs (earnings by degree, marriage by age and birthplace, converts by ethnicity and generation, and more) and shows how much linked traits differ from simply multiplying their shares.

```bash
npx vite-node scripts/funnel.ts
```

Breaks one search down step by step. For each filter it shows the share of people it keeps and what the final count would be without it, at every estimate level. Edit the steps at the top of the script to try your own search.

## Debugging

When running locally, or on the deployed site with `?debug` in the URL, the footer shows a **Copy debug info** button. It copies the current search as JSON (and logs it to the console):
- the estimate level, count and total
- only the filters that differ from the defaults
- a step-by-step breakdown: the count after each filter, the share it kept, and the final count without it

Spreading `changed` over `DEFAULT_FILTERS` reproduces the count.

## SEO and sharing

- **Tags:** `index.html` has the title, meta description, canonical URL, Open Graph and Twitter preview tags, a web app manifest, and JSON-LD structured data (`WebApplication` and `FAQPage`).
- **Readable content:** a plain-HTML "What is Naseeb Odds?" section with an FAQ sits below the app, so search engines can read it without running JavaScript. [`src/test/seo.test.ts`](src/test/seo.test.ts) keeps the FAQ structured data in sync with it.
- **Crawlers:** `public/robots.txt` and `public/sitemap.xml` point them at https://naseebodds.com/.
- **Shareable searches:** the page address holds the search (e.g. `?sex=female&age=23-28&prays=1`), and the gold **Share my odds** button (also in the phone count bar) sends that link, so every share opens the same search. The address is rewritten only once the search has been still for `URL_UPDATE_DELAY_MS`: Safari refuses more than about 100 history writes in 30 seconds, and a dragged slider changes the search on every frame.
- **How rare am I:** a second calculator at `/how-rare-am-i/`, where a man enters his own stats instead of what he's looking for. It counts either Muslim men, through the model above, or every adult man in America, through the coarser national figures in [`src/data/usMen.ts`](src/data/usMen.ts). Deen is greyed out for the national count, since it says nothing about men at large. Trait rates beyond the model are estimates, documented one by one in [`src/data/rarity.ts`](src/data/rarity.ts).
- **The readout under the count:** one line naming who was counted, such as "Muslim men in the US, aged 26–30". It used to be three: a pool line ("of 353,807 Muslim men..."), the count, and a rate ("1 in 1,300 match the rest of your search"). All of it was arithmetic restating what the picture already shows — the crowd *is* the pool, and the lit share *is* the rate — and three stacked lines of it buried the figure people came for. The age range stays, because the crowd cannot say it.
- **The sliding highlight:** the filter tabs and every segmented row share one highlight that travels between choices rather than blinking off one and on at the next. It is placed entirely in CSS from `--slide-index` and `--slide-count`, so nothing is measured and it stays in step at any width, and it moves with a transform so the browser never lays the row out again mid-animation. It holds still for anyone who asked for less motion. A row that forgets to set those two variables would park its highlight over the first column and look fine while being wrong, so [`src/test/slidingHighlight.test.ts`](src/test/slidingHighlight.test.ts) checks every row sets them.
- **Search guides:** plain HTML pages in `public/` that answer the questions people actually search for, each with its own title, description, canonical, FAQ structured data and links back to the calculator: `/muslims-in-america/`, `/single-muslims/`, `/divorce-and-remarriage/`, `/why-am-i-not-married/`, `/why-am-i-still-single/` and `/dua-for-marriage/`. The last three are the naseeb pages: two answer the question people actually type at 2am, one for sisters and one for brothers, pairing tawakkul with the arithmetic of a long list of criteria; the third collects duas for marriage. Scripture on them is quoted only with a source and, for hadith, a grading — Qur'an text is Uthmani script from the Quran.com API with Saheeh International translations, and hadith come from sunnah.com. Two of the most widely shared marriage hadith (Jami` at-Tirmidhi 1084 and 1085) are graded da'if by Darussalam and are deliberately not used. They are served as-is by GitHub Pages, share `public/article.css`, and are checked by [`src/test/articles.test.ts`](src/test/articles.test.ts). Add a page by dropping a folder in `public/` and listing it in `public/sitemap.xml`; the test fails until both are done.
- **Search log:** an anonymous record of settled searches, kept in Cloudflare D1 by a small Worker, for seeing what brothers and sisters actually search for. What it stores, what it never stores, and how to query it: [`worker/README.md`](worker/README.md).
- **Learn more page:** the about and FAQ text stays as plain HTML in `index.html`, where crawlers read it without running the app, and [`src/lib/aboutPage.ts`](src/lib/aboutPage.ts) turns it into a second view at `#about` with a back button. It is only hidden once the app has started, so with no JavaScript the text still renders under the calculator.
- **Icons and preview card:** generated with `swift scripts/generate-icons.swift public`, then `node scripts/make-favicon-ico.mjs public/favicon-48.png public/favicon.ico` for the `.ico`. Google Search only shows a favicon that is square and a multiple of 48px, and also looks for `/favicon.ico`, so both ship.

To get indexed:
1. Add the site to [Google Search Console](https://search.google.com/search-console), verifying with a DNS TXT record at the registrar.
2. Submit `https://naseebodds.com/sitemap.xml`.
3. Do the same in [Bing Webmaster Tools](https://www.bing.com/webmasters).

## Analytics

Anonymous usage stats go to [Umami Cloud](https://cloud.umami.is) (cookie-free, so no consent banner). The script in `index.html` only counts `naseebodds.com`, so local development isn't tracked, and it leaves the search out of page-view URLs.

- **Page views:** automatic, with visitor counts, countries, devices and referrers.
- **Events** (sent through [`src/lib/analytics.ts`](src/lib/analytics.ts)):

| Event | Data | When |
| --- | --- | --- |
| `filter` | `setting`, `value` (as in the link, or `default`) | A filter or the estimate changes; sliders report once they settle |
| `search` | `result` (size range, e.g. `100–999`), `filters` (how many are on) | Two seconds after the search stops changing |
| `tab` | `tab` | A filter tab is opened |
| `preset` | `preset` (its id) | A search idea is applied; the filters it changes are also reported as `filter` |
| `reset` | none | Reset filters is clicked |
| `share` | `method` (`share sheet` or `copied link` for the link, `image share sheet` or `image download` for the card), `placement` (`results` or `count bar`) | A search is shared |
| `shared-link-open` | `settings` (how many are in the link) | Someone opens a shared search link |

When running locally, events are logged to the console instead.

## Deploy

The site deploys to GitHub Pages at https://naseebodds.com via [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml). Every push to `main`:
1. installs dependencies
2. runs the tests
3. builds the site (served from the domain root, so `vite.config.ts` sets no base path)
4. publishes `dist`

One-time setup:
- In the repo, go to **Settings → Pages → Build and deployment** and set **Source** to **GitHub Actions**.
- Under **Custom domain**, enter `naseebodds.com`. A custom Actions workflow doesn't need a `CNAME` file.
- At the domain registrar (Squarespace), remove the default website records and add these:

| Type | Name | Data |
| --- | --- | --- |
| A | @ | 185.199.108.153 |
| A | @ | 185.199.109.153 |
| A | @ | 185.199.110.153 |
| A | @ | 185.199.111.153 |
| AAAA | @ | 2606:50c0:8000::153 |
| AAAA | @ | 2606:50c0:8001::153 |
| AAAA | @ | 2606:50c0:8002::153 |
| AAAA | @ | 2606:50c0:8003::153 |
| CNAME | www | aabdelw1.github.io |

- Once GitHub's DNS check passes and the certificate is issued, tick **Enforce HTTPS**.

The social preview tags in `index.html` use absolute `https://naseebodds.com/` URLs; update them if the domain changes.

## Stack

React 18 + TypeScript + Vite.
