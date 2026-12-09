'use client'

import Link from 'next/link'
import { useRef } from 'react'

import { TooltipBubble, useTooltip } from './tooltip.tsx'

/**
 * One chip in the period picker, with its full date range on hover.
 *
 * The handlers go on the link itself rather than on a wrapper: the scroller
 * around these chips finds the current one and scrolls it into view by its
 * offset, and an extra element between the chip and the strip changes what
 * that offset is measured from.
 *
 * The chip reads "Jul" because thirteen full date ranges will not fit across
 * a picker, but these are statement periods - July's chip is the 16th of July
 * to the 15th of August - so the range has to be available somewhere, and a
 * `title` attribute was not it on a phone.
 */
export function PeriodChip({
  href,
  label,
  range,
  current,
}: {
  href: string
  label: string
  range: string
  current: boolean
}) {
  const { at, id, show, hide, open } = useTooltip()
  const ref = useRef<HTMLAnchorElement>(null)

  return (
    <>
      <Link
        ref={ref}
        href={href}
        className="period-chip"
        aria-current={current ? 'true' : undefined}
        aria-label={range}
        aria-describedby={open ? id : undefined}
        onPointerEnter={(event) => {
          if (event.pointerType !== 'touch') show(event.currentTarget)
        }}
        onPointerLeave={hide}
        onFocus={() => show(ref.current)}
        onBlur={hide}
      >
        {label}
      </Link>
      <TooltipBubble at={at} id={id}>
        <span className="tip-plain">{range}</span>
      </TooltipBubble>
    </>
  )
}
