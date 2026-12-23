// Generates src/data/usMap.ts and src/data/usMapDesktop.ts: state outlines, and a fixed cloud of dots laid out across the
// country in proportion to where American Muslims actually live.
//
//   node scripts/build-map.mjs
//
// Run it only when the geography or the shares change. The output is committed, so the app
// never projects anything at runtime and ships no mapping library: this project has React and
// nothing else, and a dot map does not justify breaking that.
//
// Outlines come from us-atlas (US Census cartographic boundaries, public domain), fetched at
// generate time and never committed. Everything is projected with Albers USA, simplified with
// Douglas-Peucker, and rounded to whole units of a 975x610 viewBox, about 5km on the ground.
// Dots are kept to a sixth of a unit: at 25,000 of them, whole units would stack hundreds of
// dots on the same few spots in New York and hide most of what they are there to show.
//
// The dots are the interesting part. Each one is placed by rejection sampling inside a real
// state polygon, with the state's metro areas pulling dots towards themselves in proportion to
// the Muslims the 2020 Religion Census counts there. The list is then SHUFFLED, which is what
// makes it useful at runtime: taking the first N of a shuffled geographic sample is itself an
// unbiased geographic sample, so the app can draw 44 dots or 3,000 by slicing the array, and
// both land in the right places.

import { writeFileSync } from 'node:fs'

const TOPO_URL = 'https://cdn.jsdelivr.net/npm/us-atlas@3/states-10m.json'
const OUT = new URL('../src/data/usMap.ts', import.meta.url)
const OUT_DESKTOP = new URL('../src/data/usMapDesktop.ts', import.meta.url)
const WIDTH = 975
const HEIGHT = 610
const DOT_COUNT = 25000
/** How many of them a phone gets. The rest go in a file of their own, which only a desktop loads. */
const PHONE_DOT_COUNT = 12500
/** Steps per viewBox unit that a dot's position is rounded to. */
const DOT_PRECISION = 6
/** Printable ASCII from "(", minus the backslash, so a digit never needs escaping in quotes. */
const DIGITS = Array.from({ length: 87 }, (_, i) => String.fromCharCode(40 + i)).filter((c) => c !== '\\').join('')
if (WIDTH * DOT_PRECISION >= DIGITS.length ** 2) throw new Error('a coordinate no longer fits in two digits')
const encode = (value) => {
  const n = Math.round(value * DOT_PRECISION)
  return DIGITS[Math.floor(n / DIGITS.length)] + DIGITS[n % DIGITS.length]
}
const SIMPLIFY_TOLERANCE = 0.9

// ---------------------------------------------------------------- shares

// Share of each state's population counted as Muslim adherents by the 2020 US Religion Census,
// via the ARDA's state rankings. Percentages, exactly as published.
const STATE_PCT = {
  Illinois: 3.7, 'New York': 3.59, 'New Jersey': 3.46, Maryland: 3.06, Michigan: 2.4,
  Minnesota: 2.01, Virginia: 1.96, Massachusetts: 1.87, Arizona: 1.53, California: 1.27,
  'North Carolina': 1.25, Maine: 1.24, Connecticut: 1.22, Wisconsin: 1.17, Pennsylvania: 1.15,
  Georgia: 1.15, 'District of Columbia': 1.09, Texas: 1.07, Ohio: 1.02, Vermont: 0.96,
  Missouri: 0.87, Utah: 0.78, Iowa: 0.73, Delaware: 0.71, Indiana: 0.61, Florida: 0.59,
  Tennessee: 0.58, 'New Mexico': 0.57, Louisiana: 0.53, Alabama: 0.47, Kentucky: 0.4,
  Oklahoma: 0.39, Washington: 0.36, 'Rhode Island': 0.24, Nevada: 0.24, Arkansas: 0.22,
  Colorado: 0.19, Idaho: 0.14, 'South Carolina': 0.13, Nebraska: 0.12, Oregon: 0.12,
  Kansas: 0.12, Mississippi: 0.1, 'New Hampshire': 0.09, 'North Dakota': 0.07,
  'South Dakota': 0.06, Alaska: 0.05, 'West Virginia': 0.05, Wyoming: 0.04, Montana: 0.02,
  Hawaii: 0.01,
}

// 2020 census resident population, in thousands. Turns the shares above into counts.
const STATE_POP = {
  California: 39538, Texas: 29146, Florida: 21538, 'New York': 20201, Pennsylvania: 13003,
  Illinois: 12813, Ohio: 11799, Georgia: 10712, 'North Carolina': 10439, Michigan: 10077,
  'New Jersey': 9289, Virginia: 8631, Washington: 7706, Arizona: 7152, Massachusetts: 7030,
  Tennessee: 6911, Indiana: 6786, Maryland: 6177, Missouri: 6155, Wisconsin: 5894,
  Colorado: 5774, Minnesota: 5706, 'South Carolina': 5119, Alabama: 5024, Louisiana: 4658,
  Kentucky: 4506, Oregon: 4237, Oklahoma: 3959, Connecticut: 3606, Utah: 3272, Iowa: 3190,
  Nevada: 3105, Arkansas: 3011, Mississippi: 2961, Kansas: 2938, 'New Mexico': 2117,
  Nebraska: 1961, Idaho: 1839, 'West Virginia': 1794, Hawaii: 1455, 'New Hampshire': 1378,
  Maine: 1362, Montana: 1084, 'Rhode Island': 1097, Delaware: 989, 'South Dakota': 887,
  'North Dakota': 779, Alaska: 733, 'District of Columbia': 689, Vermont: 643, Wyoming: 577,
}

// Metro areas the ARDA's metro rankings put on the board, with 2020 CBSA population in
// thousands and a centre to pull dots towards. Share x population reproduces the Religion
// Census's own published adherent counts for the metros where it prints them (Chicago 454,946;
// New York 906,604; Washington 212,671; Detroit 196,878), which is the check that this is the
// right denominator.
//
// Anything the metro rankings do not reach stays in its state as the remainder below, spread
// evenly. That is the honest treatment: the state totals are sourced, these metro pulls are
// sourced, and nothing in between is invented to make the picture prettier.
const METROS = [
  // name, state, pct, pop (thousands), lat, lon
  ['New York', 'New York', 4.5, 20140, 40.71, -74.01],
  ['Chicago', 'Illinois', 4.73, 9619, 41.88, -87.63],
  ['Washington', 'District of Columbia', 3.33, 6385, 38.91, -77.04],
  ['Detroit', 'Michigan', 4.48, 4392, 42.33, -83.05],
  ['Los Angeles', 'California', 1.35, 13201, 34.05, -118.24],
  ['Philadelphia', 'Pennsylvania', 2.58, 6245, 39.95, -75.17],
  ['Dallas', 'Texas', 1.82, 7638, 32.78, -96.8],
  ['Houston', 'Texas', 1.73, 7122, 29.76, -95.37],
  ['Atlanta', 'Georgia', 1.9, 6089, 33.75, -84.39],
  ['Boston', 'Massachusetts', 2.21, 4941, 42.36, -71.06],
  ['Minneapolis', 'Minnesota', 2.89, 3691, 44.98, -93.27],
  ['Baltimore', 'Maryland', 3.28, 2844, 39.29, -76.61],
  ['San Francisco', 'California', 2.02, 4749, 37.77, -122.42],
  ['Phoenix', 'Arizona', 1.95, 4846, 33.45, -112.07],
  ['Riverside', 'California', 1.15, 4599, 33.95, -117.4],
  ['San Diego', 'California', 1.54, 3298, 32.72, -117.16],
  ['Sacramento', 'California', 1.92, 2397, 38.58, -121.49],
  ['Charlotte', 'North Carolina', 1.74, 2660, 35.23, -80.84],
  ['Raleigh', 'North Carolina', 3.2, 1413, 35.78, -78.64],
  ['Milwaukee', 'Wisconsin', 2.79, 1575, 43.04, -87.91],
  ['Columbus', 'Ohio', 2.07, 2139, 39.96, -83.0],
  ['St. Louis', 'Missouri', 1.31, 2820, 38.63, -90.2],
  ['San Jose', 'California', 2.03, 2000, 37.34, -121.89],
  ['Orlando', 'Florida', 1.26, 2673, 28.54, -81.38],
  ['Buffalo', 'New York', 2.63, 1166, 42.89, -78.88],
  ['Hartford', 'Connecticut', 2.34, 1213, 41.76, -72.69],
  ['Richmond', 'Virginia', 2.12, 1314, 37.54, -77.44],
  ['Cleveland', 'Ohio', 1.14, 2088, 41.5, -81.69],
  ['Rochester', 'New York', 2.09, 1090, 43.16, -77.61],
  ['Salt Lake City', 'Utah', 1.58, 1258, 40.76, -111.89],
  ['Memphis', 'Tennessee', 1.27, 1337, 35.15, -90.05],
  ['New Orleans', 'Louisiana', 1.39, 1272, 29.95, -90.07],
  ['Stockton', 'California', 1.51, 779, 37.96, -121.29],
  ['Greensboro', 'North Carolina', 1.48, 776, 36.07, -79.79],
  ['Des Moines', 'Iowa', 1.58, 710, 41.59, -93.62],
  ['Durham', 'North Carolina', 1.54, 649, 35.99, -78.9],
  ['Albany', 'New York', 1.15, 899, 42.65, -73.76],
  ['Syracuse', 'New York', 1.3, 663, 43.05, -76.15],
  ['Lansing', 'Michigan', 1.78, 542, 42.73, -84.56],
  ['Flint', 'Michigan', 2.44, 406, 43.01, -83.69],
  ['Ann Arbor', 'Michigan', 2.23, 373, 42.28, -83.74],
  ['Toledo', 'Ohio', 1.29, 646, 41.65, -83.54],
  ['Madison', 'Wisconsin', 1.24, 680, 43.07, -89.4],
  ['Springfield', 'Massachusetts', 1.35, 700, 42.1, -72.59],
  ['Portland', 'Maine', 2.02, 551, 43.66, -70.26],
  ['Trenton', 'New Jersey', 1.35, 387, 40.22, -74.76],
  ['Burlington', 'Vermont', 1.83, 225, 44.48, -73.21],
  ['Kalamazoo', 'Michigan', 1.32, 262, 42.29, -85.59],
  ['Lewiston', 'Maine', 3.33, 111, 44.1, -70.21],
]

// ---------------------------------------------------------------- topojson

function decodeArcs(topology) {
  const { scale, translate } = topology.transform
  return topology.arcs.map((arc) => {
    let x = 0
    let y = 0
    return arc.map(([dx, dy]) => {
      x += dx
      y += dy
      return [x * scale[0] + translate[0], y * scale[1] + translate[1]]
    })
  })
}

/** A topology arc index: negative means walk that arc backwards. */
function ring(arcs, indexes) {
  const points = []
  for (const index of indexes) {
    const arc = index < 0 ? arcs[~index].slice().reverse() : arcs[index]
    points.push(...(points.length ? arc.slice(1) : arc))
  }
  return points
}

function polygonsOf(geometry, arcs) {
  if (geometry.type === 'Polygon') return [geometry.arcs.map((r) => ring(arcs, r))]
  if (geometry.type === 'MultiPolygon') return geometry.arcs.map((p) => p.map((r) => ring(arcs, r)))
  return []
}

// ---------------------------------------------------------------- albers usa

const RADIANS = Math.PI / 180

/**
 * Conic equal-area at unit scale, the projection Albers USA is built from. Scale and offset
 * are fitted afterwards rather than hardcoded: copying d3's magic constants without d3 means
 * guessing at numbers that have to agree with a viewBox, and the first guess here put dots
 * 33 units below the bottom edge. Fitting measures the country and makes it land.
 */
function rawConic({ parallels, rotateLon, centerLat }) {
  const [p0, p1] = parallels.map((d) => d * RADIANS)
  const sinP0 = Math.sin(p0)
  const n = Math.abs(sinP0 + Math.sin(p1)) < 1e-10 ? sinP0 : (sinP0 + Math.sin(p1)) / 2
  const c = 1 + sinP0 * (2 * n - sinP0)
  const r0 = Math.sqrt(c - 2 * n * Math.sin(centerLat * RADIANS)) / n
  return ([lon, lat]) => {
    const l = (lon + rotateLon) * RADIANS
    const r = Math.sqrt(c - 2 * n * Math.sin(lat * RADIANS)) / n
    const t = n * l
    // Negated: the conic's y grows northward, SVG's grows downward.
    return [r * Math.sin(t), -(r0 - r * Math.cos(t))]
  }
}

// Three frames: the lower 48, then Alaska and Hawaii as insets at the bottom left, which is
// how every US choropleth has been drawn for fifty years. Each is fitted into its own box.
const FRAMES = {
  lower48: {
    conic: rawConic({ parallels: [29.5, 45.5], rotateLon: 96, centerLat: 37.5 }),
    box: { x0: 14, y0: 14, x1: 961, y1: 500 },
  },
  alaska: {
    conic: rawConic({ parallels: [55, 65], rotateLon: 154, centerLat: 50 }),
    box: { x0: 20, y0: 405, x1: 190, y1: 585 },
  },
  hawaii: {
    conic: rawConic({ parallels: [8, 18], rotateLon: 157, centerLat: 13 }),
    box: { x0: 225, y0: 500, x1: 330, y1: 575 },
  },
}

const frameOf = (stateName) =>
  stateName === 'Alaska' ? 'alaska' : stateName === 'Hawaii' ? 'hawaii' : 'lower48'

/** Scale and offset that drop `bounds` into `box` without distorting it. */
function fitInto(bounds, box) {
  const scale = Math.min(
    (box.x1 - box.x0) / (bounds.maxX - bounds.minX),
    (box.y1 - box.y0) / (bounds.maxY - bounds.minY),
  )
  return {
    scale,
    dx: box.x0 + ((box.x1 - box.x0) - (bounds.maxX - bounds.minX) * scale) / 2 - bounds.minX * scale,
    dy: box.y0 + ((box.y1 - box.y0) - (bounds.maxY - bounds.minY) * scale) / 2 - bounds.minY * scale,
  }
}

// ---------------------------------------------------------------- geometry

/** Douglas-Peucker: drops points that sit within `tolerance` of the line they lie on. */
function simplify(points, tolerance) {
  if (points.length < 3) return points
  let worst = 0
  let index = 0
  const [ax, ay] = points[0]
  const [bx, by] = points[points.length - 1]
  const dx = bx - ax
  const dy = by - ay
  const lengthSq = dx * dx + dy * dy
  for (let i = 1; i < points.length - 1; i++) {
    const [px, py] = points[i]
    let t = lengthSq === 0 ? 0 : ((px - ax) * dx + (py - ay) * dy) / lengthSq
    t = Math.max(0, Math.min(1, t))
    const ox = ax + t * dx - px
    const oy = ay + t * dy - py
    const distance = ox * ox + oy * oy
    if (distance > worst) {
      worst = distance
      index = i
    }
  }
  if (Math.sqrt(worst) <= tolerance) return [points[0], points[points.length - 1]]
  return [
    ...simplify(points.slice(0, index + 1), tolerance).slice(0, -1),
    ...simplify(points.slice(index), tolerance),
  ]
}

function pointInRing([x, y], ring) {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i]
    const [xj, yj] = ring[j]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside
  }
  return inside
}

/** Inside the state's outer ring and outside its holes. */
function pointInPolygons(point, polygons) {
  for (const rings of polygons) {
    if (!pointInRing(point, rings[0])) continue
    if (rings.slice(1).some((hole) => pointInRing(point, hole))) continue
    return true
  }
  return false
}

function boundsOf(polygons) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
  for (const rings of polygons) {
    for (const [x, y] of rings[0]) {
      if (x < minX) minX = x
      if (y < minY) minY = y
      if (x > maxX) maxX = x
      if (y > maxY) maxY = y
    }
  }
  return { minX, minY, maxX, maxY }
}

// ---------------------------------------------------------------- random

/** Seeded, so regenerating does not reshuffle every dot and produce a noisy diff. */
function makeRandom(seed) {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

// ---------------------------------------------------------------- build

const response = await fetch(TOPO_URL)
if (!response.ok) throw new Error('could not fetch ' + TOPO_URL + ': ' + response.status)
const topology = await response.json()
const arcs = decodeArcs(topology)

// Pass one: project each state at unit scale, in its own frame.
const raw = new Map()
for (const geometry of topology.objects.states.geometries) {
  const name = geometry.properties.name
  if (!(name in STATE_PCT)) continue // territories: the Religion Census table has no row for them
  const { conic } = FRAMES[frameOf(name)]
  raw.set(name, polygonsOf(geometry, arcs).map((rings) => rings.map((r) => r.map(conic))))
}

// Pass two: measure each frame and fit it into its box.
for (const [key, frame] of Object.entries(FRAMES)) {
  const members = [...raw].filter(([name]) => frameOf(name) === key)
  let bounds = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity }
  for (const [, polygons] of members) {
    const b = boundsOf(polygons)
    bounds = {
      minX: Math.min(bounds.minX, b.minX), minY: Math.min(bounds.minY, b.minY),
      maxX: Math.max(bounds.maxX, b.maxX), maxY: Math.max(bounds.maxY, b.maxY),
    }
  }
  frame.fit = fitInto(bounds, frame.box)
}

const applyFit = (point, frameKey) => {
  const { scale, dx, dy } = FRAMES[frameKey].fit
  return [point[0] * scale + dx, point[1] * scale + dy]
}

/** Longitude and latitude straight to viewBox units, for the metro centres. */
function project(point, stateName) {
  const key = frameOf(stateName)
  return applyFit(FRAMES[key].conic(point), key)
}

const states = new Map()
for (const [name, polygons] of raw) {
  const key = frameOf(name)
  states.set(name, polygons.map((rings) => rings.map((r) => r.map((pt) => applyFit(pt, key)))))
}

const missing = Object.keys(STATE_PCT).filter((name) => !states.has(name))
if (missing.length) throw new Error('no outline for: ' + missing.join(', '))

// Paths, simplified and rounded.
const paths = []
for (const [name, polygons] of states) {
  const d = polygons
    .map((rings) =>
      rings
        .map((r) => {
          const simple = simplify(r, SIMPLIFY_TOLERANCE).map(([x, y]) => [Math.round(x), Math.round(y)])
          if (simple.length < 3) return ''
          return 'M' + simple.map(([x, y]) => x + ' ' + y).join('L') + 'Z'
        })
        .join(''),
    )
    .join('')
  paths.push([name, d])
}

// How many Muslims each state and each metro holds, and what is left over for the rest of
// the state once its metros are taken out.
const stateTotal = new Map()
for (const [name, pct] of Object.entries(STATE_PCT)) {
  stateTotal.set(name, (pct / 100) * STATE_POP[name] * 1000)
}

const metrosByState = new Map()
for (const [metro, state, pct, pop, lat, lon] of METROS) {
  const weight = (pct / 100) * pop * 1000
  const [x, y] = project([lon, lat], state)
  if (!metrosByState.has(state)) metrosByState.set(state, [])
  metrosByState.get(state).push({ metro, weight, x, y })
}

// Metros straddle state lines, and the rankings credit the whole metro to the state it is
// named for. Capping at 92% keeps every state with at least a little life outside its cities
// rather than letting a metro eat its state whole.
const buckets = []
for (const [name, total] of stateTotal) {
  const metros = metrosByState.get(name) ?? []
  const metroSum = metros.reduce((sum, m) => sum + m.weight, 0)
  const cap = total * 0.92
  const factor = metroSum > cap ? cap / metroSum : 1
  for (const m of metros) buckets.push({ state: name, weight: m.weight * factor, spot: m })
  const rest = total - metroSum * factor
  if (rest > 0) buckets.push({ state: name, weight: rest, spot: null })
}

// Where the big metros landed, so a change in the projection is visible in the diff of this
// script's output rather than only in a picture.
const anchors = [...metrosByState.values()].flat().sort((a, b) => b.weight - a.weight).slice(0, 6)
console.log('metro anchors (viewBox units):')
for (const a of anchors) {
  console.log('  ' + a.metro.padEnd(16), Math.round(a.x) + ',' + Math.round(a.y), Math.round(a.weight).toLocaleString())
}

const totalWeight = buckets.reduce((sum, b) => sum + b.weight, 0)
const random = makeRandom(20201218)

const geometryOf = new Map()
for (const [name, polygons] of states) geometryOf.set(name, { polygons, bounds: boundsOf(polygons) })

/** A point inside the state, pulled towards a metro centre when there is one. */
function sample(bucket) {
  const { polygons, bounds } = geometryOf.get(bucket.state)
  for (let tries = 0; tries < 400; tries++) {
    let point
    if (bucket.spot) {
      // Gaussian around the centre: tight enough to read as a city at this scale.
      const angle = random() * Math.PI * 2
      const radius = Math.sqrt(-2 * Math.log(1 - random())) * 7
      point = [bucket.spot.x + Math.cos(angle) * radius, bucket.spot.y + Math.sin(angle) * radius]
    } else {
      point = [
        bounds.minX + random() * (bounds.maxX - bounds.minX),
        bounds.minY + random() * (bounds.maxY - bounds.minY),
      ]
    }
    if (pointInPolygons(point, polygons)) return point
  }
  // A metro whose jitter keeps landing offshore (Boston, San Francisco) falls back to its centre.
  return bucket.spot ? [bucket.spot.x, bucket.spot.y] : null
}

const dots = []
for (let i = 0; i < DOT_COUNT; i++) {
  let pick = random() * totalWeight
  let bucket = buckets[buckets.length - 1]
  for (const candidate of buckets) {
    pick -= candidate.weight
    if (pick <= 0) {
      bucket = candidate
      break
    }
  }
  const point = sample(bucket)
  if (point) dots.push(point)
}

// Shuffle, so that taking the first N is a fair geographic sample.
for (let i = dots.length - 1; i > 0; i--) {
  const j = Math.floor(random() * (i + 1))
  ;[dots[i], dots[j]] = [dots[j], dots[i]]
}

const pack = (list) => list.map(([x, y]) => encode(x) + encode(y)).join('')

const file = `// GENERATED by scripts/build-map.mjs. Do not edit by hand; run the script instead.
//
// Outlines: us-atlas (US Census cartographic boundaries, public domain), projected with
// Albers USA into a ${WIDTH}x${HEIGHT} viewBox and simplified to ${SIMPLIFY_TOLERANCE} units.
//
// DOTS: ${PHONE_DOT_COUNT} positions, laid out in proportion to where the 2020 US Religion Census
// counts Muslim adherents - by state, and pulled towards the metro areas within each state.
// The list is shuffled, so the first N of it is an unbiased sample of the whole country: the
// map draws 44 dots or all of them by slicing, and both land in the right places. A desktop
// adds the ${dots.length - PHONE_DOT_COUNT} in usMapDesktop.ts, which carry on the same shuffled list.

export const MAP_WIDTH = ${WIDTH}
export const MAP_HEIGHT = ${HEIGHT}

/** One SVG path per state, in the viewBox above. */
export const STATE_PATHS: [string, string][] = [
${paths.map(([name, d]) => '  [' + JSON.stringify(name) + ', ' + JSON.stringify(d) + '],').join('\n')}
]

/**
 * Four characters a dot, two each for x and y in ${DOT_PRECISION}ths of a unit, to keep the bundle
 * small; unpacked once at load.
 */
const DIGITS = '${DIGITS}'
const PACKED =
  '${pack(dots.slice(0, PHONE_DOT_COUNT))}'

export function unpackDots(packed: string): [number, number][] {
  const decode = (at: number) =>
    (DIGITS.indexOf(packed[at]) * DIGITS.length + DIGITS.indexOf(packed[at + 1])) / ${DOT_PRECISION}
  return Array.from({ length: packed.length / 4 }, (_, i) => [decode(i * 4), decode(i * 4 + 2)])
}

export const DOTS = unpackDots(PACKED)
`

const desktopFile = `// GENERATED by scripts/build-map.mjs. Do not edit by hand; run the script instead.
//
// The ${dots.length - PHONE_DOT_COUNT} dots a desktop draws on top of the ones in usMap.ts. Kept apart so a phone
// never downloads them.
import { unpackDots } from './usMap'

export const DESKTOP_DOTS = unpackDots(
  '${pack(dots.slice(PHONE_DOT_COUNT))}',
)
`

writeFileSync(OUT, file)
writeFileSync(OUT_DESKTOP, desktopFile)
const bytes = Buffer.byteLength(file)
console.log('wrote src/data/usMap.ts:', (bytes / 1024).toFixed(1) + 'KB,', paths.length, 'states,', dots.length, 'dots')
