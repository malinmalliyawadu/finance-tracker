/**
 * One drawing per idea, on a 20px grid with a 1.5px stroke, so every icon in
 * the app has the same weight whatever it sits next to. Stroked rather than
 * filled: at this size a filled glyph reads as a heavier word than the label
 * beside it.
 */

const PATHS = {
  overview: (
    <>
      <path d="M2.5 15.5c2.2-.4 3.4-2.6 5-4.6 1.4-1.8 2.6-2.1 3.7-.8 1 1.2 1.9 1.4 3.1-.4l3.2-5.2" />
      <path d="M2.5 17.5h15" />
    </>
  ),
  spending: (
    <>
      <path d="M10 2.75a7.25 7.25 0 1 0 7.25 7.25H10Z" />
      <path d="M12.5 2.95a7.26 7.26 0 0 1 4.55 4.55H12.5Z" />
    </>
  ),
  budget: (
    <>
      <path d="M3.4 14.6a7.25 7.25 0 1 1 13.2 0" />
      <path d="m10 11 3.2-3.6" />
      <circle cx="10" cy="11.2" r="1.1" />
    </>
  ),
  recurring: (
    <>
      <path d="M15.6 7.4A6.25 6.25 0 0 0 4.2 7.1M4.4 12.6a6.25 6.25 0 0 0 11.4.3" />
      <path d="M15.9 3.9v3.6h-3.6M4.1 16.1v-3.6h3.6" />
    </>
  ),
  transactions: <path d="M3.5 5.5h13M3.5 10h13M3.5 14.5h8" />,
  accounts: (
    <>
      <path d="M3 7.6 10 3.5l7 4.1" />
      <path d="M4.75 8.6v6.2M8.25 8.6v6.2M11.75 8.6v6.2M15.25 8.6v6.2M3 16.75h14" />
    </>
  ),
  signOut: (
    <>
      <path d="M8 3.5H5.25a1.5 1.5 0 0 0-1.5 1.5v10a1.5 1.5 0 0 0 1.5 1.5H8" />
      <path d="M12.5 6.5 16 10l-3.5 3.5M16 10H8" />
    </>
  ),
  search: (
    <>
      <circle cx="8.75" cy="8.75" r="5.25" />
      <path d="m12.6 12.6 4 4" />
    </>
  ),
  chevronLeft: <path d="m11.75 5-5 5 5 5" />,
  chevronRight: <path d="m8.25 5 5 5-5 5" />,
  chevronDown: <path d="m5.5 8 4.5 4.5L14.5 8" />,
  arrowRight: <path d="M4 10h12M11 5l5 5-5 5" />,
  info: (
    <>
      <circle cx="10" cy="10" r="7.25" />
      <path d="M10 9v4.5" />
      <circle cx="10" cy="6.5" r=".4" fill="currentColor" />
    </>
  ),
  alert: (
    <>
      <path d="M10 3.25 17.5 16.5h-15Z" />
      <path d="M10 8.25v3.5" />
      <circle cx="10" cy="14" r=".4" fill="currentColor" />
    </>
  ),
  check: <path d="m4.5 10.5 3.5 3.5 7.5-8" />,
  close: <path d="m5.5 5.5 9 9M14.5 5.5l-9 9" />,
  upload: (
    <>
      <path d="M10 13V3.5M6 7.25 10 3.5l4 3.75" />
      <path d="M3.5 12.5v2.75a1.25 1.25 0 0 0 1.25 1.25h10.5a1.25 1.25 0 0 0 1.25-1.25V12.5" />
    </>
  ),
  key: (
    <>
      <circle cx="6.75" cy="13.25" r="3.25" />
      <path d="m9 11 7-7M13.5 6.5l2 2" />
    </>
  ),
  restore: (
    <>
      <path d="M4 9.5a6.25 6.25 0 1 1 1.9 4.5" />
      <path d="M4 4.75V9.5h4.75" />
    </>
  ),
} as const

export type IconName = keyof typeof PATHS

export function Icon({
  name,
  size = 20,
  className,
}: {
  name: IconName
  size?: number
  className?: string
}) {
  return (
    <svg
      className={['icon', className].filter(Boolean).join(' ')}
      width={size}
      height={size}
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {PATHS[name]}
    </svg>
  )
}

/** The brand mark: two contour lines climbing, the app's one drawing of itself. */
export function Mark({ size = 22 }: { size?: number }) {
  return (
    <svg className="mark" width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      <rect width="24" height="24" rx="6" fill="var(--terrain-2)" />
      <path
        d="M4 18c3-.4 4.4-3 6.4-5.3 1.8-2 3.3-2.3 4.7-.9 1.3 1.3 2.4 1.2 4.9-2.8"
        fill="none"
        stroke="var(--mint)"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <path
        d="M4 20.5c3.4-.3 5-2.4 7.2-4.4 2-1.8 3.6-1.9 5.2-.8 1.2.8 2.3.6 3.6-1.3"
        fill="none"
        stroke="var(--mint)"
        strokeOpacity=".45"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  )
}
