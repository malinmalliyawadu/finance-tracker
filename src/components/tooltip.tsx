'use client'

import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'

/**
 * The tooltip the charts actually use, in place of the browser's `title`.
 *
 * `title` looked free and was not. It waits a second before appearing, cannot
 * be styled, never appears on a touch screen, is skipped by most screen
 * readers, and renders in the operating system's colours in the middle of a
 * page that has an opinion about every other pixel. For data that only exists
 * on hover - what a single day cost, what a band of the sieve holds - that is
 * the figure being effectively unavailable to anyone not using a mouse.
 *
 * Positioned fixed rather than absolute on purpose: the hero and several cards
 * clip their overflow, and a bubble anchored inside them gets its top sliced
 * off. Fixed coordinates are measured from the anchor at the moment it opens
 * and clamped into the viewport, so a tooltip on the first or last column of a
 * chart stays on screen instead of hanging off the edge.
 */

type Point = { x: number; y: number }

const EDGE = 8
const GAP = 10

/** The bubble itself, placed above a point in viewport coordinates. */
export function TooltipBubble({
  at,
  id,
  children,
}: {
  at: Point | null
  id: string
  children: ReactNode
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [shift, setShift] = useState(0)

  // Measured after paint so the bubble can be nudged back inside the viewport
  // when it would hang off an edge - the common case being the first and last
  // column of a chart that runs the full width of a card.
  useLayoutEffect(() => {
    const node = ref.current
    if (!node || !at) {
      setShift(0)
      return
    }
    const half = node.offsetWidth / 2
    const left = at.x - half
    const right = at.x + half
    if (left < EDGE) setShift(EDGE - left)
    else if (right > window.innerWidth - EDGE) setShift(window.innerWidth - EDGE - right)
    else setShift(0)
  }, [at])

  if (!at) return null

  return (
    <div
      ref={ref}
      id={id}
      role="tooltip"
      className="tip"
      style={{ left: `${at.x + shift}px`, top: `${at.y - GAP}px` }}
    >
      {children}
      {/* Back over the anchor: the bubble moved by `shift`, the point it
          names did not. Measured from the bubble's centre, which is where the
          anchor sits before any nudge. */}
      <span className="tip-arrow" style={{ left: `calc(50% - ${shift}px)` }} aria-hidden />
    </div>
  )
}

/** Where to put a bubble for an element: centred on it, just above it. */
export function anchorPoint(node: Element): Point {
  const rect = node.getBoundingClientRect()
  return { x: rect.left + rect.width / 2, y: rect.top }
}

/**
 * Open/closed state shared by every tooltip on a page.
 *
 * Escape closes, and so does a scroll or a resize - a bubble pinned to
 * viewport coordinates is wrong the moment the thing it points at moves, and
 * re-measuring on every scroll frame costs more than it is worth for a hint
 * the reader is no longer looking at.
 */
export function useTooltip() {
  const [at, setAt] = useState<Point | null>(null)
  const id = useId()

  const hide = useCallback(() => setAt(null), [])
  const show = useCallback((node: Element | null) => {
    if (node) setAt(anchorPoint(node))
  }, [])

  useEffect(() => {
    if (!at) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') hide()
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('scroll', hide, true)
    window.addEventListener('resize', hide)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('scroll', hide, true)
      window.removeEventListener('resize', hide)
    }
  }, [at, hide])

  return { at, id, show, hide, open: at !== null }
}

/**
 * One element with one tooltip, for the places that need exactly that.
 *
 * The anchor takes focus, so the figure is reachable by keyboard and not only
 * by pointer. Charts that need a single bubble to move between many columns
 * drive `useTooltip` and `TooltipBubble` directly instead.
 */
export function Tooltip({
  label,
  children,
  as: Tag = 'span',
  className,
  style,
  focusable = true,
}: {
  label: ReactNode
  children?: ReactNode
  as?: 'span' | 'div' | 'li'
  className?: string
  style?: React.CSSProperties
  /**
   * False where the same figure is already written out next to the mark, so
   * the page does not grow a tab stop per decoration for a keyboard user who
   * can read it from the legend anyway.
   */
  focusable?: boolean
}) {
  const { at, id, show, hide, open } = useTooltip()
  const ref = useRef<HTMLElement>(null)

  return (
    <>
      <Tag
        ref={ref as never}
        className={['tip-anchor', className].filter(Boolean).join(' ')}
        style={style}
        tabIndex={focusable ? 0 : undefined}
        aria-describedby={open ? id : undefined}
        onPointerEnter={(event: React.PointerEvent) => {
          if (event.pointerType !== 'touch') show(event.currentTarget)
        }}
        onPointerLeave={hide}
        onPointerDown={(event: React.PointerEvent) => {
          if (event.pointerType === 'touch') show(event.currentTarget)
        }}
        onFocus={() => show(ref.current)}
        onBlur={hide}
      >
        {children}
      </Tag>
      <TooltipBubble at={at} id={id}>
        {label}
      </TooltipBubble>
    </>
  )
}
