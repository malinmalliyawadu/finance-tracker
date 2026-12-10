'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'

import type { Period } from '../lib/queries.ts'
import { periodLabel } from '../lib/format.ts'
import { Icon } from './icons.tsx'

/**
 * The period a page is looking at, with a step either way and the full list a
 * click away.
 *
 * Statement periods run the 16th to the 15th, not calendar months, so the
 * control always names the range in full rather than a month: "Nov" would be
 * a lie for a period that is mostly December.
 *
 * Every option is a link, so the page stays a server render of a URL and the
 * back button walks back through the periods visited. Other query parameters
 * the page is filtering by ride along in `keep`.
 */
export function PeriodSwitch({
  periods,
  selected,
  basePath,
  allowAll = false,
  keep = {},
}: {
  periods: Period[]
  /** Null means every period, which only pages with `allowAll` offer. */
  selected: string | null
  basePath: string
  allowAll?: boolean
  keep?: Record<string, string | undefined>
}) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onPointer = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    window.addEventListener('pointerdown', onPointer)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('pointerdown', onPointer)
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  const href = (period: string | null) => {
    const params = new URLSearchParams()
    if (period) params.set('period', period)
    for (const [key, value] of Object.entries(keep)) if (value) params.set(key, value)
    const query = params.toString()
    return query ? `${basePath}?${query}` : basePath
  }

  // Newest first, as the query returns them. "Older" is further down the list.
  const index = selected ? periods.findIndex((p) => p.start === selected) : -1
  const older = index >= 0 ? periods[index + 1] : undefined
  const newer = index > 0 ? periods[index - 1] : undefined
  const active = index >= 0 ? periods[index] : undefined

  const label = active
    ? periodLabel(active.start, active.end)
    : selected === null && allowAll
      ? 'All periods'
      : 'Choose a period'

  return (
    <div className="pswitch" ref={root}>
      <StepLink href={older ? href(older.start) : null} label="Older period" icon="chevronLeft" />

      <button
        type="button"
        className="pswitch-current"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        <span>{label}</span>
        {active?.isCurrent && <span className="pswitch-now">Now</span>}
        <Icon name="chevronDown" size={14} />
      </button>

      <StepLink href={newer ? href(newer.start) : null} label="Newer period" icon="chevronRight" />

      {open && (
        <div className="menu pswitch-menu" role="menu">
          {allowAll && (
            <Link
              href={href(null)}
              role="menuitem"
              className="menu-item"
              aria-current={selected === null ? 'true' : undefined}
              onClick={() => setOpen(false)}
            >
              All periods
            </Link>
          )}
          {periods.slice(0, 24).map((period) => (
            <Link
              key={period.start}
              href={href(period.start)}
              role="menuitem"
              className="menu-item"
              aria-current={period.start === selected ? 'true' : undefined}
              onClick={() => setOpen(false)}
            >
              <span>{periodLabel(period.start, period.end)}</span>
              {period.isCurrent ? (
                <span className="menu-meta">now</span>
              ) : !period.hasData ? (
                <span className="menu-meta">empty</span>
              ) : null}
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}

function StepLink({
  href,
  label,
  icon,
}: {
  href: string | null
  label: string
  icon: 'chevronLeft' | 'chevronRight'
}) {
  if (!href) {
    return (
      <span className="pswitch-step" aria-disabled="true" aria-label={label}>
        <Icon name={icon} size={16} />
      </span>
    )
  }
  return (
    <Link href={href} className="pswitch-step" aria-label={label}>
      <Icon name={icon} size={16} />
    </Link>
  )
}
