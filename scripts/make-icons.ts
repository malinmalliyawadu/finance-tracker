/*
 * Draws the home-screen icons into `public/icons`.
 *
 * The icons are committed, so this only needs running when the mark or the
 * palette changes - the same arrangement as `src/fonts`, and for the same
 * reason: a production build should not depend on anything it has to generate.
 *
 *   node scripts/make-icons.ts
 *
 * Everything here is stdlib. An icon this simple is two stroked curves, and a
 * PNG is a header plus one deflate stream, so a rasteriser and an image library
 * would both be dependencies bought for one afternoon's work. The strokes are
 * drawn from a distance field, which is what keeps them smooth at every size.
 */

import { deflateSync } from 'node:zlib'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'icons')

type RGB = [number, number, number]
type Point = [number, number]

/** --terrain-2, from globals.css: the tile the mark sits on. */
const GROUND: RGB = [0x17, 0x35, 0x28]

/** --mint. */
const MINT: RGB = [0x9b, 0xe3, 0xc0]

/**
 * The mark from `src/components/icons.tsx`: two contour lines climbing left to
 * right, the nearer one solid and the further one faded. Each is a run of
 * cubic Béziers in the SVG's 24-unit space, written as absolute points so the
 * two drawings can be checked against each other by eye.
 */
const LINES: { curves: Point[][]; width: number; opacity: number }[] = [
  {
    width: 1.8,
    opacity: 1,
    curves: [
      [[4, 18], [7, 17.6], [8.4, 15], [10.4, 12.7]],
      [[10.4, 12.7], [12.2, 10.7], [13.7, 10.4], [15.1, 11.8]],
      [[15.1, 11.8], [16.4, 13.1], [17.5, 13], [20, 9]],
    ],
  },
  {
    width: 1.4,
    opacity: 0.45,
    curves: [
      [[4, 20.5], [7.4, 20.2], [9, 18.1], [11.2, 16.1]],
      [[11.2, 16.1], [13.2, 14.3], [14.8, 14.2], [16.4, 15.3]],
      [[16.4, 15.3], [17.6, 16.1], [18.7, 15.9], [20, 14]],
    ],
  },
]

/** The lines span x 4 to 20 and y 9 to 20.5; this is the middle of that. */
const CENTRE: Point = [12, 14.75]
const SPAN = 16

function icon(size: number, markScale: number): Buffer {
  const px = new Uint8Array(size * size * 4)
  const unit = (size * markScale) / SPAN
  const toCanvas = ([x, y]: Point): Point => [
    size / 2 + (x - CENTRE[0]) * unit,
    size / 2 + (y - CENTRE[1]) * unit,
  ]

  // Each curve flattened into short straight segments, in canvas pixels. At
  // 32 segments a curve the error is far under a pixel even at 512.
  const strokes = LINES.map((line) => ({
    half: (line.width * unit) / 2,
    opacity: line.opacity,
    segments: line.curves.flatMap((curve) => flatten(curve.map(toCanvas) as Point[], 32)),
  }))

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      // Ground is opaque everywhere: iOS masks the apple-touch-icon itself and
      // the maskable variant is cropped by the launcher, so a transparent
      // corner would only ever show as a hole.
      let [r, g, b] = GROUND
      const cx = x + 0.5
      const cy = y + 0.5

      // Further line first, so the nearer one paints over where they meet.
      for (const stroke of [...strokes].reverse()) {
        let d = Infinity
        for (const [a, c] of stroke.segments) d = Math.min(d, distance(cx, cy, a, c))
        // Coverage from the distance field: a pixel-wide ramp at the edge,
        // which is the antialiasing, with no supersampling needed.
        const cov = Math.min(Math.max(stroke.half - d + 0.5, 0), 1) * stroke.opacity
        if (cov > 0) {
          r = Math.round(r + (MINT[0] - r) * cov)
          g = Math.round(g + (MINT[1] - g) * cov)
          b = Math.round(b + (MINT[2] - b) * cov)
        }
      }

      const o = (y * size + x) * 4
      px[o] = r
      px[o + 1] = g
      px[o + 2] = b
      px[o + 3] = 255
    }
  }

  return png(size, size, px)
}

function flatten([p0, p1, p2, p3]: Point[], steps: number): [Point, Point][] {
  const at = (t: number): Point => {
    const u = 1 - t
    return [
      u * u * u * p0![0] + 3 * u * u * t * p1![0] + 3 * u * t * t * p2![0] + t * t * t * p3![0],
      u * u * u * p0![1] + 3 * u * u * t * p1![1] + 3 * u * t * t * p2![1] + t * t * t * p3![1],
    ]
  }
  const out: [Point, Point][] = []
  for (let i = 0; i < steps; i++) out.push([at(i / steps), at((i + 1) / steps)])
  return out
}

/** Distance from (px, py) to the segment a-b. Round caps come for free. */
function distance(px: number, py: number, [ax, ay]: Point, [bx, by]: Point): number {
  const dx = bx - ax
  const dy = by - ay
  const len = dx * dx + dy * dy
  const t = len === 0 ? 0 : Math.min(Math.max(((px - ax) * dx + (py - ay) * dy) / len, 0), 1)
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy))
}

/* ------------------------------------------------------------------ png -- */

function png(width: number, height: number, rgba: Uint8Array): Buffer {
  // One filter byte per scanline. Filter 0 (none) costs a few kilobytes over a
  // proper adaptive filter and saves implementing four of them.
  const raw = Buffer.alloc(height * (width * 4 + 1))
  for (let y = 0; y < height; y++) {
    const row = y * (width * 4 + 1)
    raw[row] = 0
    Buffer.from(rgba.buffer, y * width * 4, width * 4).copy(raw, row + 1)
  }

  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr[8] = 8 // bit depth
  ihdr[9] = 6 // truecolour with alpha
  ihdr[10] = 0 // deflate
  ihdr[11] = 0 // adaptive filtering
  ihdr[12] = 0 // no interlace

  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

function chunk(type: string, data: Buffer): Buffer {
  const out = Buffer.alloc(data.length + 12)
  out.writeUInt32BE(data.length, 0)
  out.write(type, 4, 'ascii')
  data.copy(out, 8)
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length)
  return out
}

const CRC_TABLE = Uint32Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})

function crc32(buf: Buffer): number {
  let c = 0xffffffff
  for (const byte of buf) c = CRC_TABLE[(c ^ byte) & 0xff]! ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

/* ----------------------------------------------------------------- main -- */

mkdirSync(OUT, { recursive: true })

// `any` icons fill the tile; `maskable` ones keep the mark inside the safe
// circle, because Android crops the corners off to whatever shape the launcher
// uses and a full-bleed mark loses its ends.
const FILES = [
  { name: 'icon-192.png', size: 192, scale: 0.62 },
  { name: 'icon-512.png', size: 512, scale: 0.62 },
  { name: 'icon-maskable-512.png', size: 512, scale: 0.42 },
  { name: 'apple-touch-icon.png', size: 180, scale: 0.62 },
]

for (const { name, size, scale } of FILES) {
  writeFileSync(join(OUT, name), icon(size, scale))
  console.log(`${name}  ${size}x${size}`)
}
