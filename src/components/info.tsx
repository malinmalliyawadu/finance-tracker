'use client'

import type { ReactNode } from 'react'

import { Icon } from './icons.tsx'
import { Tooltip } from './tooltip.tsx'

/**
 * Where the explanations went.
 *
 * Every page used to open each section with a paragraph on how its chart was
 * scaled and why. True, and read once; after that it was a wall between the
 * heading and the figures. The paragraph now sits behind this mark: focusable,
 * so a keyboard reaches it, and shown on hover or tap.
 */
export function Info({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Tooltip className="info" label={<span className="tip-prose">{children}</span>}>
      <Icon name="info" size={15} />
      <span className="visually-hidden">{label}</span>
    </Tooltip>
  )
}
