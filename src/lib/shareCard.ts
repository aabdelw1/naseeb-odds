import type { EstimateLevel } from '../data/estimates'
import { crowdBox, crowdFigures, FIGURE_SIZE, isSparse, SPOTS } from './crowdFigures'
import type { Scale, Zoom } from './crowdScale'
import type { Filters, SexFilter } from './filterOptions'
import { formatCount } from './format'
import { DOT_RADIUS, LIT_RADIUS, litRanks, sexRanks } from './glassDots'
import { filterWords, GROUP, placeName, whoWasCounted } from './searchWords'
import { flowRows, glassGrid } from './shareCardLayout'

/**
 * The result as a picture to post: the count, who was counted, the filters in words, the crowd,
 * and where to find the site. Drawn here in the browser, because the site is static files and
 * there is no server to draw it.
 *
 * It is the size of a phone story, and everything that matters stays out of the top and bottom
 * strips where story apps put their own buttons. The crowd is the page's People view: same
 * figures, same ones lit, same scale. See crowdScale.ts for why the picture may not flatter.
 */

export const CARD_WIDTH = 1080
export const CARD_HEIGHT = 1920

/** Story apps cover roughly this much of the top and the bottom with their own controls. */
const SAFE_TOP = 200
const SAFE_BOTTOM = 230
const MARGIN = 84
const INNER = CARD_WIDTH - MARGIN * 2
/** Space between the opened-up figure's dots and the frame around them. */
const GLASS_PAD = 14
/** Stronger than the page's, because a story is looked at a third of this size. */
const GLASS_POOL_ALPHA = 0.65
/** At or below this many matches, each gets a halo so it can be found at all. */
const HALO_UP_TO = 100
const FONT = "Inter, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"

export interface CardSearch {
  filters: Filters
  estimate: EstimateLevel
  count: number
  layout: Scale
  maleShare: number
}

interface Palette {
  bg: string
  panel: string
  border: string
  text: string
  muted: string
  soft: string
  gold: string
  brother: string
  sister: string
  dim: string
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
    border: colour('--panel-border'),
    text: colour('--text'),
    muted: colour('--muted'),
    soft: colour('--soft'),
    gold: colour('--gold'),
    brother: colour('--brother'),
    sister: colour('--sister'),
    dim: colour('--dim'),
    line: colour('--chip-line'),
  }
}

function drawCard(context: Context, search: CardSearch, palette: Palette): void {
  const { filters, count, layout } = search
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
  if (layout.zoom) drawZoom(context, search, layout.zoom, space, palette)
  else drawPool(context, search, space, palette)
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
  // A search with everything on still has to leave room for the crowd.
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

/** The whole pool with the matches lit, for a search the crowd can carry by itself. */
function drawPool(context: Context, search: CardSearch, space: Box, palette: Palette): void {
  const { layout, filters, maleShare, count } = search
  if (layout.total === 0) return
  const keyHeight = 84
  const crowd = fitCrowd(layout.total, { ...space, height: space.height - keyHeight })
  // Centred in what is left, so a search with no filters isn't a crowd hung from the top.
  crowd.y = space.y + (space.height - keyHeight - crowd.height) / 2
  drawCrowd(context, layout, filters.sex, maleShare, crowd, palette)

  const y = crowd.y + crowd.height + 60
  if (count === 0) {
    setFont(context, 500, 36)
    write(context, 'Nobody left. Maybe lower those standards a little 😅', MARGIN, y, palette.soft)
    return
  }
  const lead = `1 figure = ${formatCount(layout.unit)} ${layout.unit === 1 ? 'person' : 'people'}`
  drawKey(context, lead, filters.sex, layout.lit < layout.total, y, palette)
}

/**
 * The page's zoom, stood on end: the pool small at the top with one figure called out, and that
 * figure opened up under it at one dot per person. Side by side, as the page has it, would
 * leave the dots too small to see on a phone.
 */
function drawZoom(context: Context, search: CardSearch, zoom: Zoom, space: Box, palette: Palette): void {
  const { layout, filters, maleShare } = search
  const poolHeight = Math.min(250, space.height * 0.3)
  const gap = 44
  const keyHeight = 84
  const glassSpace = space.height - poolHeight - gap - keyHeight
  const { columns, rows, cell } = glassGrid(zoom.dots, INNER, glassSpace)
  const glass: Box = { x: MARGIN, y: 0, width: INNER, height: rows * cell }
  const top = space.y + (glassSpace - glass.height) / 2
  glass.y = top + poolHeight + gap

  const crowd = fitCrowd(layout.total, { x: MARGIN, y: top, width: INNER * 0.45, height: poolHeight })
  crowd.x = MARGIN
  // SPOTS starts in the middle of the field, so the called-out figure is the first of them.
  const box = crowdBox(layout.total)
  const scale = crowd.width / box.width
  const from = { x: crowd.x - box.minX * scale, y: crowd.y - box.minY * scale }

  // From under the crowd rather than across it, as the page has the beam start beside it.
  context.save()
  context.beginPath()
  context.rect(0, crowd.y + crowd.height, CARD_WIDTH, glass.y - GLASS_PAD - crowd.y - crowd.height)
  context.rect(crowd.x + crowd.width, crowd.y, CARD_WIDTH, crowd.height)
  context.clip()
  context.beginPath()
  context.moveTo(from.x, from.y)
  context.lineTo(glass.x, glass.y - GLASS_PAD)
  context.moveTo(from.x, from.y)
  context.lineTo(glass.x + glass.width, glass.y - GLASS_PAD)
  context.lineWidth = 2
  context.strokeStyle = palette.line
  context.stroke()
  context.restore()

  drawCrowd(context, layout, filters.sex, maleShare, crowd, palette, true)
  const textX = crowd.x + crowd.width + 32
  const textWidth = CARD_WIDTH - MARGIN - textX
  const everyone = `All ${GROUP[filters.sex].full} in ${placeName(filters)}`
  fitFont(context, everyone, 500, 32, textWidth)
  write(context, everyone, textX, from.y - 46, palette.soft)
  setFont(context, 400, 28)
  write(context, `1 figure = ${formatCount(layout.unit)} people`, textX, from.y - 4, palette.muted)

  drawGlass(context, zoom, filters.sex, maleShare, glass, columns, cell, palette)
  const lead = 'One figure, opened up. 1 dot = 1 person'
  drawKey(context, lead, filters.sex, false, glass.y + glass.height + 60, palette)
}

/** The largest box of the crowd's own shape that fits the space, centred across it. */
function fitCrowd(total: number, space: Box): Box {
  const { width, height } = crowdBox(total)
  const scale = Math.min(space.width / width, space.height / height)
  return {
    x: space.x + (space.width - width * scale) / 2,
    y: space.y,
    width: width * scale,
    height: height * scale,
  }
}

function drawCrowd(
  context: Context,
  layout: Scale,
  sex: SexFilter,
  maleShare: number,
  at: Box,
  palette: Palette,
  marked = false,
): void {
  const box = crowdBox(layout.total)
  const scale = at.width / box.width
  const size = FIGURE_SIZE * scale
  const paths = { dim: new Path2D(), male: new Path2D(), female: new Path2D(), marked: new Path2D() }
  crowdFigures(layout.total, layout.lit, sex, maleShare).forEach((who, index) => {
    const [x, y] = SPOTS[index]
    const path = marked && index === 0 ? paths.marked : paths[who]
    addPerson(path, at.x + (x - box.minX) * scale, at.y + (y - box.minY) * scale, size)
  })
  context.fillStyle = palette.dim
  context.fill(paths.dim)
  const glow = isSparse(layout) ? size * 0.5 : 0
  fillGlowing(context, paths.male, palette.brother, glow)
  fillGlowing(context, paths.female, palette.sister, glow)
  fillGlowing(context, paths.marked, palette.text, size * 0.5)
}

/** The same head and shoulders as PersonSymbol in Crowd.tsx, which is a unit square. */
function addPerson(path: Path2D, x: number, y: number, size: number): void {
  const at = (px: number, py: number): [number, number] => [x + px * size, y + py * size]
  path.moveTo(...at(0.17, -0.24))
  path.arc(...at(0, -0.24), 0.17 * size, 0, Math.PI * 2)
  path.moveTo(...at(-0.33, 0.47))
  path.bezierCurveTo(...at(-0.33, 0.08), ...at(-0.2, -0.01), ...at(0, -0.01))
  path.bezierCurveTo(...at(0.2, -0.01), ...at(0.33, 0.08), ...at(0.33, 0.47))
  path.closePath()
}

function drawGlass(
  context: Context,
  zoom: Zoom,
  sex: SexFilter,
  maleShare: number,
  at: Box,
  columns: number,
  cell: number,
  palette: Palette,
): void {
  const pad = GLASS_PAD
  context.beginPath()
  context.roundRect(at.x - pad, at.y - pad, at.width + pad * 2, at.height + pad * 2, 20)
  context.fillStyle = 'rgba(255, 255, 255, 0.015)'
  context.fill()
  context.lineWidth = 2
  context.strokeStyle = palette.border
  context.stroke()

  const ranks = litRanks(zoom.dots)
  const sexes = sexRanks(zoom.dots)
  const pool = new Path2D()
  const male = new Path2D()
  const female = new Path2D()
  const halos = { male: new Path2D(), female: new Path2D() }
  const left = at.x + (at.width - columns * cell) / 2
  for (let i = 0; i < zoom.dots; i++) {
    const x = left + ((i % columns) + 0.5) * cell
    const y = at.y + (Math.floor(i / columns) + 0.5) * cell
    const lit = ranks[i] < zoom.lit
    const isMale = sex === 'any' ? sexes[i] < maleShare : sex === 'male'
    const path = !lit ? pool : isMale ? male : female
    const radius = (lit ? LIT_RADIUS : DOT_RADIUS) * cell
    path.moveTo(x + radius, y)
    path.arc(x, y, radius, 0, Math.PI * 2)
    if (lit && zoom.lit <= HALO_UP_TO) {
      const halo = isMale ? halos.male : halos.female
      halo.moveTo(x + 15, y)
      halo.arc(x, y, 15, 0, Math.PI * 2)
    }
  }
  context.globalAlpha = GLASS_POOL_ALPHA
  context.fillStyle = palette.dim
  context.fill(pool)
  // A handful in ten thousand is a few pixels on a phone. The halo and the glow help the eye
  // find them, while the dot itself stays one person's size.
  context.globalAlpha = 0.28
  context.fillStyle = palette.brother
  context.fill(halos.male)
  context.fillStyle = palette.sister
  context.fill(halos.female)
  context.globalAlpha = 1
  const glow = zoom.lit / zoom.dots < 0.04 ? 16 : 0
  fillGlowing(context, male, palette.brother, glow)
  fillGlowing(context, female, palette.sister, glow)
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

/** What a figure stands for, then only the colours that are actually in the picture. */
function drawKey(
  context: Context,
  lead: string,
  sex: SexFilter,
  showDim: boolean,
  y: number,
  palette: Palette,
): void {
  const items: [string, string][] = []
  if (sex !== 'female') items.push([palette.brother, 'Brothers'])
  if (sex !== 'male') items.push([palette.sister, 'Sisters'])
  if (showDim) items.push([palette.line, 'Outside your filters'])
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
