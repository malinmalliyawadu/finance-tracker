'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useId, useRef, useState } from 'react'

import { money, moneyCompact, moneyWhole, monthYear, periodLabel, periodTick } from '../lib/format.ts'
import { TooltipBubble } from './tooltip.tsx'

/**
 * Getting ahead, drawn as elevation.
 *
 * The terrain is the running total of what came in less what was lived on,
 * period after period, starting from nothing at the left edge. Its height is
 * how far ahead the window has put me; its slope is how fast. The bands are
 * hypsometric tints, one step lighter per contour interval, so "how high" can
 * be read off the colour as well as the axis, and the contour lines are the
 * gridlines. The terrain is two layers: what was put away, from the ground up
 * to the dashed line, and what was kept as cash above it. Put away more than
 * was gained and the dashed line climbs past the crest; the gap between them is
 * hatched, because it is money that came out of cash already held.
 *
 * Under the terrain, one column per period: what that period added (mint) or
 * took away (amber). The terrain is those columns, summed.
 *
 * Drawn at the container's real pixel width rather than scaled from a fixed
 * viewBox, so the labels stay the size they were set at on every screen.
 */

export type ContourPoint = {
  periodStart: string
  periodEnd: string
  income: number
  living: number
  putAway: number
  /** Still running: its figures are not final, so its edge is drawn dashed. */
  partial: boolean
}

const TERRAIN_H = 248
const GAP = 16
const BARS_H = 46
const AXIS_H = 26
const HEIGHT = TERRAIN_H + GAP + BARS_H + AXIS_H
const PAD_X = 0

/** Lowest to highest. Each contour interval is one step lighter. */
const TINTS = [
  '#0f1f19',
  '#12271f',
  '#163026',
  '#1a3a2d',
  '#1e4434',
  '#224e3c',
  '#275944',
  '#2c644d',
  '#327056',
  '#387c60',
]

export function Contour({
  points,
  selected,
  label,
}: {
  points: ContourPoint[]
  /** The period the page is reading, marked on the chart. */
  selected: string
  /** For screen readers: what the overlay above the chart says. */
  label: string
}) {
  const router = useRouter()
  const wrap = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  const [hover, setHover] = useState<number | null>(null)
  const [tip, setTip] = useState<{ x: number; y: number } | null>(null)
  const clip = useId().replace(/:/g, '')
  const tipId = useId()

  useEffect(() => {
    const node = wrap.current
    if (!node) return
    const observer = new ResizeObserver(([entry]) => setWidth(Math.round(entry!.contentRect.width)))
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  const n = points.length
  const gains = points.map((p) => p.income - p.living)
  const cumulative = running(gains)
  const putAway = running(points.map((p) => p.putAway))

  const plotW = Math.max(width - PAD_X * 2, 1)
  const slot = plotW / Math.max(n, 1)
  const boundary = (j: number) => PAD_X + j * slot

  // Fine contour intervals, so the terrain reads as bands of elevation rather
  // than one fill, with an axis label on every few of them.
  const top = Math.max(...cumulative, ...putAway, 1)
  const bottom = Math.min(0, ...cumulative, ...putAway)
  const step = niceStep(top - bottom, 12)
  const ceiling = Math.ceil((top * 1.04) / step) * step
  const floor = Math.floor(bottom / step) * step
  const y = (value: number) => TERRAIN_H - ((value - floor) / (ceiling - floor || 1)) * (TERRAIN_H - 8)
  const zero = y(0)

  const terrainPoints: [number, number][] = [[boundary(0), zero]]
  cumulative.forEach((value, i) => terrainPoints.push([boundary(i + 1), y(value)]))
  const putPoints: [number, number][] = [[boundary(0), zero]]
  putAway.forEach((value, i) => putPoints.push([boundary(i + 1), y(value)]))

  const edge = monotonePath(terrainPoints)
  const area = `${edge} L${boundary(n)},${zero} L${boundary(0)},${zero} Z`
  const putEdge = monotonePath(putPoints)
  const putArea = `${putEdge} L${boundary(n)},${zero} L${boundary(0)},${zero} Z`
  const drawnFromCash = putAway.some((value, i) => value > cumulative[i]! + 0.5)
  const partialFrom = points.findIndex((p) => p.partial)
  const solidEdge = monotonePath(partialFrom > 0 ? terrainPoints.slice(0, partialFrom + 1) : terrainPoints)
  const dashedEdge = partialFrom >= 0 ? monotonePath(terrainPoints.slice(Math.max(partialFrom, 0))) : null

  const levels: number[] = []
  for (let level = floor; level <= ceiling + 0.5; level += step) levels.push(level)
  const labelEvery = Math.max(1, Math.ceil(levels.length / 5))
  const labelled = levels.filter((level) => level !== 0 && Math.round(level / step) % labelEvery === 0)

  const maxGain = Math.max(1, ...gains.map(Math.abs))
  const anyLoss = gains.some((g) => g < 0)
  const barsTop = TERRAIN_H + GAP
  const barsBase = anyLoss ? barsTop + BARS_H * 0.62 : barsTop + BARS_H
  const barScale = (anyLoss ? BARS_H * 0.62 : BARS_H) / maxGain
  const barW = Math.max(4, Math.min(28, slot * 0.38))

  const selectedIndex = points.findIndex((p) => p.periodStart === selected)
  const focus = hover ?? null

  const openAt = (index: number) => {
    setHover(index)
    const rect = wrap.current?.getBoundingClientRect()
    if (!rect) return
    setTip({ x: rect.left + boundary(index + 1) - slot / 2, y: rect.top + y(cumulative[index]!) })
  }
  const close = () => {
    setHover(null)
    setTip(null)
  }

  const indexAt = (clientX: number) => {
    const rect = wrap.current?.getBoundingClientRect()
    if (!rect) return null
    const index = Math.floor((clientX - rect.left - PAD_X) / slot)
    return Math.min(Math.max(index, 0), n - 1)
  }

  const onKeyDown = (event: React.KeyboardEvent) => {
    const from = focus ?? (selectedIndex >= 0 ? selectedIndex : n - 1)
    let next: number | null = null
    if (event.key === 'ArrowRight') next = Math.min(from + 1, n - 1)
    else if (event.key === 'ArrowLeft') next = Math.max(from - 1, 0)
    else if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = n - 1
    else if (event.key === 'Enter' && focus !== null) {
      router.push(`/?period=${points[focus]!.periodStart}`)
      return
    }
    if (next === null) return
    event.preventDefault()
    openAt(next)
  }

  const tickEvery = slot >= 44 ? 1 : slot >= 24 ? 2 : 3
  const active = focus ?? selectedIndex

  return (
    <div
      ref={wrap}
      className="contour"
      style={{ height: HEIGHT }}
      role="img"
      tabIndex={0}
      aria-label={label}
      aria-describedby={tip ? tipId : undefined}
      onKeyDown={onKeyDown}
      onBlur={close}
      onPointerMove={(event) => {
        const index = indexAt(event.clientX)
        if (index !== null && index !== hover) openAt(index)
      }}
      onPointerLeave={close}
      onClick={(event) => {
        const index = indexAt(event.clientX)
        if (index !== null) router.push(`/?period=${points[index]!.periodStart}`)
      }}
    >
      {width > 0 && n > 0 && (
        <svg width={width} height={HEIGHT} aria-hidden>
          <defs>
            <clipPath id={`terrain-${clip}`}>
              <path d={area} />
            </clipPath>
            {/* Everything but the terrain, for the part of the put-away layer
                that rises above it. */}
            <mask id={`above-${clip}`} maskUnits="userSpaceOnUse" x={0} y={0} width={width} height={TERRAIN_H}>
              <rect x={0} y={0} width={width} height={TERRAIN_H} fill="white" />
              <path d={area} fill="black" />
            </mask>
            <pattern
              id={`hatch-${clip}`}
              width={5}
              height={5}
              patternUnits="userSpaceOnUse"
              patternTransform="rotate(45)"
            >
              <line x1={0} y1={0} x2={0} y2={5} className="contour-hatch" />
            </pattern>
          </defs>

          {/* Contour intervals outside the terrain: the faint grid of the sheet. */}
          {levels.map((level) => (
            <line
              key={`grid-${level}`}
              x1={0}
              x2={width}
              y1={y(level)}
              y2={y(level)}
              className={level === 0 ? 'contour-zero' : 'contour-grid'}
            />
          ))}

          {/* Hypsometric tints, then the contour lines inside the terrain. */}
          <g clipPath={`url(#terrain-${clip})`}>
            {levels.slice(0, -1).map((level) => (
              <rect
                key={`band-${level}`}
                x={0}
                width={width}
                y={y(level + step)}
                height={y(level) - y(level + step)}
                fill={level < 0 ? '#2a1714' : TINTS[Math.min(Math.round(level / step), TINTS.length - 1)]}
              />
            ))}
            {putAway[n - 1]! > 0 && <path d={putArea} className="contour-put-band" />}
            {levels.map((level) => (
              <line
                key={`iso-${level}`}
                x1={0}
                x2={width}
                y1={y(level)}
                y2={y(level)}
                className="contour-iso"
              />
            ))}
            {active >= 0 && (
              <rect
                x={boundary(active)}
                width={slot}
                y={0}
                height={TERRAIN_H}
                className="contour-column"
              />
            )}
          </g>

          {drawnFromCash && (
            <path d={putArea} fill={`url(#hatch-${clip})`} mask={`url(#above-${clip})`} />
          )}
          {putAway[n - 1]! > 0 && <path d={putEdge} className="contour-put" />}

          <path d={solidEdge} className="contour-edge" />
          {dashedEdge && <path d={dashedEdge} className="contour-edge is-partial" />}

          {/* At the left edge, where every window starts from nothing, so the
              labels sit on open ground rather than on the terrain. */}
          {labelled.map((level) => (
            <text key={`lab-${level}`} x={4} y={y(level) - 5} className="contour-label">
              {moneyCompact(level)}
            </text>
          ))}

          {active >= 0 && (
            <g className="contour-marker">
              <line x1={boundary(active + 1)} x2={boundary(active + 1)} y1={y(cumulative[active]!)} y2={zero} />
              <circle cx={boundary(active + 1)} cy={y(cumulative[active]!)} r={4.5} />
            </g>
          )}

          {/* What each period added or took away. */}
          {anyLoss && <line x1={0} x2={width} y1={barsBase} y2={barsBase} className="contour-zero" />}
          {points.map((point, i) => {
            const gain = gains[i]!
            const h = Math.max(1.5, Math.abs(gain) * barScale)
            const x = boundary(i) + (slot - barW) / 2
            return (
              <rect
                key={point.periodStart}
                x={x}
                width={barW}
                y={gain >= 0 ? barsBase - h : barsBase}
                height={h}
                rx={2}
                className={[
                  'contour-bar',
                  gain < 0 ? 'is-loss' : '',
                  point.partial ? 'is-partial' : '',
                  i === active ? 'is-active' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
              />
            )
          })}

          {points.map((point, i) =>
            i % tickEvery === (n - 1) % tickEvery ? (
              <text
                key={`tick-${point.periodStart}`}
                x={boundary(i) + slot / 2}
                y={HEIGHT - 8}
                textAnchor="middle"
                className={`contour-tick${i === active ? ' is-active' : ''}`}
              >
                {point.partial ? 'Now' : periodTick(point.periodStart)}
              </text>
            ) : null,
          )}
        </svg>
      )}

      <TooltipBubble at={tip} id={tipId}>
        {focus !== null && (
          <Reading
            point={points[focus]!}
            gain={gains[focus]!}
            ahead={cumulative[focus]!}
            since={points[0]!.periodStart}
          />
        )}
      </TooltipBubble>
    </div>
  )
}

function Reading({
  point,
  gain,
  ahead,
  since,
}: {
  point: ContourPoint
  gain: number
  ahead: number
  since: string
}) {
  const leftOver = point.income - point.living - point.putAway
  return (
    <>
      <span className="tip-date">
        {periodLabel(point.periodStart, point.periodEnd)}
        {point.partial ? ' · so far' : ''}
      </span>
      <span className="tip-value num">
        {gain >= 0 ? '+' : '−'}
        {moneyWhole(Math.abs(gain))}
        <span className="tip-unit"> {gain >= 0 ? 'gained' : 'lost'}</span>
      </span>
      <span className="tip-rows">
        <span>Came in</span>
        <span className="num">{money(point.income)}</span>
        <span>Living costs</span>
        <span className="num">{money(point.living)}</span>
        <span>Put away</span>
        <span className="num">{money(point.putAway)}</span>
        <span>Kept as cash</span>
        <span className="num">{money(leftOver)}</span>
      </span>
      <span className="tip-note">
        {moneyWhole(Math.abs(ahead))} {ahead >= 0 ? 'ahead' : 'behind'} since {monthYear(since)} · click to open
      </span>
    </>
  )
}

function running(values: number[]): number[] {
  let sum = 0
  return values.map((value) => (sum += value))
}

/**
 * The round contour interval (1, 2, 2.5 or 5 of some power of ten) that cuts
 * the range into the number of bands closest to `count`. Rounding the raw
 * interval up instead would jump from 5k straight to 10k and halve the bands.
 */
function niceStep(range: number, count: number): number {
  const span = Math.max(range, 1)
  const magnitude = 10 ** Math.floor(Math.log10(span / count))
  const options = [1, 2, 2.5, 5, 10].map((nice) => nice * magnitude)
  return options.reduce((best, option) =>
    Math.abs(span / option - count) < Math.abs(span / best - count) ? option : best,
  )
}

/**
 * A smooth line through every point that never overshoots between them
 * (Fritsch-Carlson monotone cubic). A plain Catmull-Rom curve bulges past its
 * points, which on a running total would draw a dip or a peak that never
 * happened.
 */
function monotonePath(points: [number, number][]): string {
  const count = points.length
  if (count === 0) return ''
  if (count === 1) return `M${points[0]![0]},${points[0]![1]}`

  const dx: number[] = []
  const slope: number[] = []
  for (let i = 0; i < count - 1; i++) {
    const [x0, y0] = points[i]!
    const [x1, y1] = points[i + 1]!
    dx.push(x1 - x0)
    slope.push((y1 - y0) / (x1 - x0 || 1))
  }

  const tangent: number[] = [slope[0]!]
  for (let i = 1; i < count - 1; i++) {
    const a = slope[i - 1]!
    const b = slope[i]!
    tangent.push(a * b <= 0 ? 0 : (3 * (dx[i - 1]! + dx[i]!)) / ((2 * dx[i]! + dx[i - 1]!) / a + (dx[i]! + 2 * dx[i - 1]!) / b))
  }
  tangent.push(slope[count - 2]!)

  let d = `M${points[0]![0]},${points[0]![1]}`
  for (let i = 0; i < count - 1; i++) {
    const [x0, y0] = points[i]!
    const [x1, y1] = points[i + 1]!
    const h = dx[i]! / 3
    d += ` C${x0 + h},${y0 + tangent[i]! * h} ${x1 - h},${y1 - tangent[i + 1]! * h} ${x1},${y1}`
  }
  return d
}
