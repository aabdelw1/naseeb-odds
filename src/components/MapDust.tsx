import { useEffect, useRef } from 'react'
import { MAP_HEIGHT, MAP_WIDTH } from '../data/usMap'

/**
 * Fine specks behind the map's dots, standing in for the people who do not get a dot.
 *
 * Above the maximum the dots cannot thin: there are always more people than dots. So the dust
 * does it instead, thickest with nobody filtered out and gone at one dot per person. It is an
 * impression, not a count, which is why the legend gives a unit for the dots and none for it.
 *
 * Built to cost nothing you would notice. The specks are scattered around the dots already
 * loaded, so there is nothing more to download. They sit on a canvas of their own, so dust never
 * redraws the dots, nor dots the dust. And a change only touches the specks that come or go:
 * each pixel keeps count of its specks, so taking one away does not mean redrawing the rest.
 */
const DESKTOP_SPECKS = 220_000
export const PHONE_SPECKS = 132_000
/** ViewBox units a speck strays from its dot. Half stay close, half spread out from the cities. */
const NEAR = 5
const FAR = 15
/** Opacity of one speck, and the most a pile of them reaches, out of 255. */
const SPECK_ALPHA = 105
const MAX_ALPHA = 200
/**
 * The widest the dust is drawn on a desktop; a bigger map stretches it. The number of specks is
 * fixed, so at full size they would thin out as the map grows and look like fewer people.
 */
const MAX_DESKTOP_WIDTH = 1000
const FADE_MS = 420
const RESIZE_SETTLE_MS = 150

interface Field {
  context: CanvasRenderingContext2D
  image: ImageData
  /** Which pixel each speck lands on, or -1 outside the country. */
  pixels: Int32Array
  /** How many specks sit on each pixel now. */
  piles: Uint16Array
  /** How many specks, from the start of the list, are drawn. */
  shown: number
}

export const rgb = (css: string): [number, number, number] => {
  const n = parseInt(css.trim().slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

export function buildField(
  canvas: HTMLCanvasElement,
  width: number,
  dots: [number, number][],
  outlines: Path2D[],
  specks: number,
): Field | null {
  const context = canvas.getContext('2d', { willReadFrequently: true })
  if (!context) return null
  const height = Math.round((width * MAP_HEIGHT) / MAP_WIDTH)
  canvas.width = width
  canvas.height = height
  const scale = width / MAP_WIDTH

  // Drawn once and read back, so keeping dust out of the sea costs one lookup a speck.
  context.scale(scale, scale)
  for (const path of outlines) context.fill(path)
  const image = context.getImageData(0, 0, width, height)
  context.setTransform(1, 0, 0, 1, 0, 0)
  context.clearRect(0, 0, width, height)

  // Seeded, so a resize puts every speck back where it was.
  let state = 7
  const random = () => (state = (state * 1664525 + 1013904223) >>> 0) / 4294967296
  const pixels = new Int32Array(specks)
  for (let i = 0; i < specks; i++) {
    const [x, y] = dots[i % dots.length]
    const spread = (random() < 0.5 ? NEAR : FAR) * Math.sqrt(-2 * Math.log(1 - random()))
    const angle = random() * Math.PI * 2
    const px = Math.floor((x + Math.cos(angle) * spread) * scale)
    const py = Math.floor((y + Math.sin(angle) * spread) * scale)
    const at = py * width + px
    pixels[i] = px >= 0 && px < width && py >= 0 && py < height && image.data[at * 4 + 3] > 127 ? at : -1
  }
  image.data.fill(0)
  return { context, image, pixels, piles: new Uint16Array(width * height), shown: 0 }
}

/** Adds or removes specks from the end of the list until `count` are drawn. */
export function showSpecks(field: Field, count: number, maleShare: number, male: number[], female: number[]) {
  const { image, pixels, piles } = field
  const data = image.data
  for (; field.shown < count; field.shown++) {
    const at = pixels[field.shown]
    if (at < 0) continue
    if (piles[at] === 0) {
      // The first speck colours the pixel. Specks leave in reverse, so it is also the last to go.
      const colour = (field.shown * 0.618034) % 1 < maleShare ? male : female
      data[at * 4] = colour[0]
      data[at * 4 + 1] = colour[1]
      data[at * 4 + 2] = colour[2]
    }
    data[at * 4 + 3] = Math.min(MAX_ALPHA, ++piles[at] * SPECK_ALPHA)
  }
  while (field.shown > count) {
    const at = pixels[--field.shown]
    if (at >= 0) data[at * 4 + 3] = Math.min(MAX_ALPHA, --piles[at] * SPECK_ALPHA)
  }
  field.context.putImageData(image, 0, 0)
}

interface Props {
  dots: [number, number][]
  outlines: Path2D[]
  /** How much of the dust to show, from 0 to 1. */
  amount: number
  maleShare: number
  /** Phones get fewer specks, drawn finer because the map is smaller. */
  phone: boolean
}

export function MapDust({ dots, outlines, amount, maleShare, phone }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const field = useRef<Field | null>(null)
  const drawnShare = useRef(maleShare)
  const specks = phone ? PHONE_SPECKS : DESKTOP_SPECKS

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const target = Math.round(amount * specks)
    // A search that never needs dust never pays for building it.
    if (target === 0 && !field.current) return
    const styles = getComputedStyle(canvas)
    const male = rgb(styles.getPropertyValue('--brother'))
    const female = rgb(styles.getPropertyValue('--sister'))
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    /** Rebuilds only when the map has changed size, and keeps as much dust as was showing. */
    const fit = () => {
      const width = Math.round(phone ? canvas.clientWidth * Math.min(window.devicePixelRatio || 1, 1.5) : Math.min(canvas.clientWidth, MAX_DESKTOP_WIDTH))
      if (width === 0 || canvas.width === width && field.current) return
      const shown = field.current?.shown ?? 0
      field.current = buildField(canvas, width, dots, outlines, specks)
      if (field.current && shown > 0) showSpecks(field.current, shown, maleShare, male, female)
    }

    let frame = 0
    const run = () => {
      fit()
      if (!field.current) return
      const from = field.current.shown
      if (drawnShare.current !== maleShare) {
        // Every speck may change colour, so this is the one change that starts over.
        field.current.image.data.fill(0)
        field.current.piles.fill(0)
        field.current.shown = 0
        drawnShare.current = maleShare
        showSpecks(field.current, from, maleShare, male, female)
      }
      if (from === target) return
      const start = performance.now()
      const step = (now: number) => {
        if (!field.current) return
        const t = reduced ? 1 : Math.min(1, Math.max(0, (now - start) / FADE_MS))
        const eased = 1 - Math.pow(1 - t, 3)
        showSpecks(field.current, Math.round(from + (target - from) * eased), maleShare, male, female)
        if (t < 1) frame = requestAnimationFrame(step)
      }
      frame = requestAnimationFrame(step)
    }
    // Building waits for the page to be up: the dots and the filters matter more than the dust.
    const timer = field.current ? (run(), 0) : window.setTimeout(run, 150)

    // Once the size settles. Until then the old dust is stretched to fit, which looks the same,
    // and rebuilding it for every pixel of a window being dragged would stutter.
    let resized = 0
    const observer = new ResizeObserver(() => {
      clearTimeout(resized)
      resized = window.setTimeout(() => field.current && fit(), RESIZE_SETTLE_MS)
    })
    observer.observe(canvas)
    return () => {
      clearTimeout(timer)
      clearTimeout(resized)
      cancelAnimationFrame(frame)
      observer.disconnect()
    }
  }, [amount, maleShare, dots, outlines, specks, phone])

  return <canvas ref={canvasRef} className="us-map-dust" aria-hidden="true" />
}
