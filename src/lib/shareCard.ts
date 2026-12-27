import { buildField, PHONE_SPECKS, rgb, showSpecks } from '../components/MapDust'
import { LAYERS } from '../components/MapView'
import type { EstimateLevel } from '../data/estimates'
import { DOTS, MAP_HEIGHT, MAP_WIDTH, STATE_PATHS } from '../data/usMap'
import type { Filters, SexFilter } from './filterOptions'
import { totalPopulation } from './filters'
import { formatCount } from './format'
import { sexRanks } from './glassDots'
import { layoutMap, PHONE_DOTS } from './mapLayout'
import { filterWords, whoWasCounted } from './searchWords'
import { flowRows, mapDotRadius } from './shareCardLayout'

/**
 * The result as a picture to post: the count, who was counted, the filters in words, the map,
 * and where to find the site. Drawn here in the browser, because the site is static files and
 * there is no server to draw it.
 *
 * It is the size of a phone story, and everything that matters stays out of the top and bottom
 * strips where story apps put their own buttons. The map is the one a phone shows on the page:
 * same dots, same scale, same dust; see mapLayout.ts.
 */

export const CARD_WIDTH = 1080
export const CARD_HEIGHT = 1920

/** Story apps cover roughly this much of the top and the bottom with their own controls. */
const SAFE_TOP = 200
const SAFE_BOTTOM = 230
const MARGIN = 84
const INNER = CARD_WIDTH - MARGIN * 2
/** Wider than the text: the country's edges are ragged, so it can run nearer the card's. */
const MAP_MOST = 1010
/** At or below this many dots, each one glows so it can be found on a phone. */
const GLOW_UP_TO = 100
const NOBODY = 'Nobody left. Maybe lower those standards a little 😅'
const FONT = "Inter, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"

export interface CardSearch {
  filters: Filters
  estimate: EstimateLevel
  count: number
  maleShare: number
}

interface Palette {
  bg: string
  panel: string
  text: string
  muted: string
  soft: string
  gold: string
  brother: string
  sister: string
  line: string
}

type Context = CanvasRenderingContext2D

interface Box {
  x: number
  y: number
  width: number
  height: number
}

export async function renderShareCard(search: CardSearch): Promise<Blob> {
  await loadFonts()
  const canvas = document.createElement('canvas')
  canvas.width = CARD_WIDTH
  canvas.height = CARD_HEIGHT
  const context = canvas.getContext('2d')
  if (!context) throw new Error('No canvas to draw the card on')
  drawCard(context, search, readPalette())
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('The card came out empty'))), 'image/png'),
  )
}

/** Canvas doesn't wait for web fonts by itself. If they never come, the system face will do. */
async function loadFonts(): Promise<void> {
  if (!document.fonts) return
  const wanted = [400, 500, 600, 700].map((weight) => document.fonts.load(`${weight} 40px Inter`))
  const giveUp = new Promise((resolve) => setTimeout(resolve, 1500))
  await Promise.race([Promise.all(wanted).catch(() => undefined), giveUp])
}

/** The page's own colours, so the card can't drift from the site. */
function readPalette(): Palette {
  const styles = getComputedStyle(document.documentElement)
  const colour = (name: string) => styles.getPropertyValue(name).trim()
  return {
    bg: colour('--bg'),
    panel: colour('--panel'),
    text: colour('--text'),
    muted: colour('--muted'),
    soft: colour('--soft'),
    gold: colour('--gold'),
    brother: colour('--brother'),
    sister: colour('--sister'),
    line: colour('--chip-line'),
  }
}

function drawCard(context: Context, search: CardSearch, palette: Palette): void {
  const { filters, count } = search
  context.fillStyle = palette.bg
  context.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT)
  context.textBaseline = 'alphabetic'

  let y = SAFE_TOP + 44
  setFont(context, 400, 54)
  write(context, 'Naseeb ', MARGIN, y, palette.text)
  const nameWidth = context.measureText('Naseeb ').width
  setFont(context, 700, 54)
  write(context, 'Odds', MARGIN + nameWidth, y, palette.gold)

  const number = formatCount(count)
  const size = fitFont(context, number, 700, 230, INNER)
  // Digits stand about 0.73em tall, and nothing in a number hangs below the line.
  y += 76 + size * 0.73
  write(context, number, MARGIN - size * 0.04, y, palette.gold)

  const who = whoWasCounted(filters)
  fitFont(context, who, 400, 44, INNER)
  // Clear of the comma, which hangs below the line by about a fifth of its size.
  y += 54 + size * 0.2
  write(context, who, MARGIN, y, palette.soft)
  y += 34

  y = drawFilters(context, filterWords(filters), y, palette)

  const bottom = CARD_HEIGHT - SAFE_BOTTOM
  drawFooter(context, search, bottom, palette)

  const space: Box = { x: MARGIN, y: y + 34, width: INNER, height: bottom - 130 - (y + 34) }
  // The dots are the whole country, so they have nowhere honest to put a Bay Area search.
  if (filters.region === 'us') drawMap(context, search, space, palette)
}

function drawFooter(context: Context, { estimate }: CardSearch, bottom: number, palette: Palette): void {
  setFont(context, 700, 50)
  write(context, 'naseebodds.com', MARGIN, bottom - 46, palette.gold)
  setFont(context, 400, 28)
  const level = { conservative: 'Conservative', realistic: 'Realistic', generous: 'Generous' }[estimate]
  write(context, `${level} estimate. Just for fun.`, MARGIN, bottom, palette.muted)
}

/** One pill per filter, wrapped. Returns where the next thing may start. */
function drawFilters(context: Context, words: string[], top: number, palette: Palette): number {
  if (words.length === 0) return top
  // A search with everything on still has to leave room for the map.
  let size = 34
  let rows: number[][] = []
  const measure = () => {
    setFont(context, 500, size)
    const widths = words.map((word) => Math.min(INNER, context.measureText(word).width + size * 1.6))
    rows = flowRows(widths, INNER, size * 0.4)
    return widths
  }
  let widths = measure()
  while (rows.length > 4 && size > 26) {
    size -= 2
    widths = measure()
  }

  const height = size * 1.9
  let y = top
  for (const row of rows) {
    let x = MARGIN
    for (const index of row) {
      const width = widths[index]
      context.beginPath()
      context.roundRect(x + 1, y + 1, width - 2, height - 2, height / 2)
      context.fillStyle = palette.panel
      context.fill()
      context.lineWidth = 2
      context.strokeStyle = palette.line
      context.stroke()
      setFont(context, 500, size)
      // The third argument squeezes the rare phrase that is longer than the card is wide.
      context.fillStyle = palette.text
      context.fillText(words[index], x + size * 0.8, y + height / 2 + size * 0.35, width - size * 1.6)
      x += width + size * 0.4
    }
    y += height + size * 0.4
  }
  return y
}

function drawMap(context: Context, search: CardSearch, space: Box, palette: Palette): void {
  const { filters, count, estimate, maleShare } = search
  const map = layoutMap(count, PHONE_DOTS, totalPopulation(estimate, filters.region))
  const keyHeight = 84
  const scale = Math.min(MAP_MOST / MAP_WIDTH, (space.height - keyHeight) / MAP_HEIGHT)
  const width = MAP_WIDTH * scale
  const height = MAP_HEIGHT * scale
  const left = (CARD_WIDTH - width) / 2
  // Centred in what is left, so a search with no filters isn't a map hung from the top.
  const top = space.y + (space.height - keyHeight - height) / 2
  const outlines = STATE_PATHS.map(([, d]) => new Path2D(d))

  if (map.dust > 0) {
    const canvas = document.createElement('canvas')
    const field = buildField(canvas, Math.round(width), DOTS, outlines, PHONE_SPECKS)
    if (field) {
      showSpecks(field, Math.round(map.dust * PHONE_SPECKS), maleShare, rgb(palette.brother), rgb(palette.sister))
      context.drawImage(canvas, left, top)
    }
  }

  context.save()
  context.translate(left, top)
  context.scale(scale, scale)
  // A little firmer than on the page, because three dots need a country to be in.
  context.lineWidth = 1.2
  context.strokeStyle = 'rgba(255, 255, 255, 0.16)'
  context.fillStyle = 'rgba(255, 255, 255, 0.035)'
  for (const path of outlines) {
    context.fill(path)
    context.stroke(path)
  }

  const radius = mapDotRadius(map.lit, PHONE_DOTS)
  const glow = map.lit <= GLOW_UP_TO ? 16 : 0
  const sexes = sexRanks(DOTS.length)
  // In alternating layers for the same reason as on the page; see MapView.
  for (let layer = 0; layer < LAYERS; layer++) {
    const male = new Path2D()
    const female = new Path2D()
    for (let i = layer; i < map.lit; i += LAYERS) {
      const [x, y] = DOTS[i]
      const path = sexes[i] < maleShare ? male : female
      path.moveTo(x + radius, y)
      path.arc(x, y, radius, 0, Math.PI * 2)
    }
    fillGlowing(context, male, palette.brother, glow)
    fillGlowing(context, female, palette.sister, glow)
  }
  context.restore()

  const y = top + height + 56
  if (count === 0) {
    fitFont(context, NOBODY, 500, 36, INNER)
    write(context, NOBODY, MARGIN, y, palette.soft)
    return
  }
  // The dots follow where Muslims live, not where these matches do, so the card says so.
  const unit = map.unit === 1 ? '= 1 person' : `≈ ${formatCount(map.unit)} people`
  drawKey(context, `1 dot ${unit}, placed by the 2020 US Religion Census`, filters.sex, y, palette)
}

function fillGlowing(context: Context, path: Path2D, colour: string, blur: number): void {
  context.save()
  context.fillStyle = colour
  context.shadowColor = colour
  context.shadowBlur = blur
  context.fill(path)
  // Twice, because one pass of a soft shadow around something this small barely shows.
  if (blur > 0) context.fill(path)
  context.restore()
}

/** What a dot stands for, then only the colours that are actually in the picture. */
function drawKey(
  context: Context,
  lead: string,
  sex: SexFilter,
  y: number,
  palette: Palette,
): void {
  const items: [string, string][] = []
  if (sex !== 'female') items.push([palette.brother, 'Brothers'])
  if (sex !== 'male') items.push([palette.sister, 'Sisters'])
  const dot = 9
  const beside = dot * 2 + 12
  const space = 34
  const measure = () =>
    context.measureText(lead).width +
    items.reduce((sum, [, label]) => sum + space + beside + context.measureText(label).width, 0)
  let size = 29
  setFont(context, 400, size)
  while (measure() > INNER && size > 20) setFont(context, 400, --size)

  write(context, lead, MARGIN, y, palette.muted)
  let x = MARGIN + context.measureText(lead).width
  for (const [colour, label] of items) {
    x += space
    context.beginPath()
    context.arc(x + dot, y - size * 0.35, dot, 0, Math.PI * 2)
    context.fillStyle = colour
    context.fill()
    write(context, label, x + beside, y, palette.muted)
    x += beside + context.measureText(label).width
  }
}

function setFont(context: Context, weight: number, size: number): void {
  context.font = `${weight} ${size}px ${FONT}`
}

/** Sets the largest size, up to `most`, at which the text fits the width, and returns it. */
function fitFont(context: Context, text: string, weight: number, most: number, width: number): number {
  setFont(context, weight, most)
  const size = Math.min(most, (most * width) / context.measureText(text).width)
  setFont(context, weight, size)
  return size
}

function write(context: Context, text: string, x: number, y: number, colour: string): void {
  context.fillStyle = colour
  context.fillText(text, x, y)
}
