import type { ReactNode } from 'react'

import { Info } from './info.tsx'

/**
 * The top of every page: what this is, and the control that scopes it.
 *
 * The meta line is for facts that change what the figures below mean (which
 * day of the period it is, when the data last arrived), not for explaining the
 * page. Explanations live behind the info mark, for the one time they are
 * wanted, rather than in a paragraph read past on every visit.
 */
export function PageHeader({
  title,
  meta,
  about,
  children,
}: {
  title: string
  meta?: ReactNode
  about?: ReactNode
  children?: ReactNode
}) {
  return (
    <header className="topbar">
      <div className="topbar-title">
        <h1>
          {title}
          {about && <Info label={`About ${title}`}>{about}</Info>}
        </h1>
        {meta && <p className="topbar-meta">{meta}</p>}
      </div>
      {children && <div className="topbar-actions">{children}</div>}
    </header>
  )
}

/**
 * A section heading inside a card or on the page, with the same optional info
 * mark and a place for the one action that belongs to it.
 */
export function SectionHead({
  title,
  about,
  meta,
  children,
}: {
  title: ReactNode
  about?: ReactNode
  meta?: ReactNode
  children?: ReactNode
}) {
  return (
    <div className="section-head">
      <div>
        <h2>
          {title}
          {about && <Info label="About this">{about}</Info>}
        </h2>
        {meta && <p className="section-meta">{meta}</p>}
      </div>
      {children && <div className="section-actions">{children}</div>}
    </div>
  )
}
