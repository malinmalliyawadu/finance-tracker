'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

import { signOut } from '../app/auth-actions.ts'
import type { Health } from '../lib/queries.ts'
import { moneyWhole, shortDateTime } from '../lib/format.ts'
import { Icon, Mark, type IconName } from './icons.tsx'

/**
 * Two navigations, because a phone and a laptop are not the same instrument.
 *
 * On a laptop the rail is a list down the side. Below 760px it keeps only the
 * brand and two icons, and the five links worth having under a thumb move to a
 * fixed bar at the bottom of the screen. Both read from the lists below, so
 * there is nothing to keep in sync.
 *
 * Accounts stays out of the thumb row: it is where the sources are fixed and
 * the settings live, which is something done at a desk rather than on the bus.
 */

type Item = { href: string; label: string; icon: IconName; match?: string[] }

const PRIMARY: Item[] = [
  { href: '/', label: 'Overview', icon: 'overview' },
  { href: '/spending', label: 'Spending', icon: 'spending', match: ['/categories', '/large'] },
  { href: '/budget', label: 'Budget', icon: 'budget' },
  { href: '/recurring', label: 'Recurring', icon: 'recurring' },
  { href: '/transactions', label: 'Transactions', icon: 'transactions' },
]

const SECONDARY: Item[] = [{ href: '/accounts', label: 'Accounts', icon: 'accounts' }]

function isActive(pathname: string, item: Item): boolean {
  if (item.href === '/') return pathname === '/'
  return [item.href, ...(item.match ?? [])].some((href) => pathname.startsWith(href))
}

/** Opens the command menu, which listens for this event rather than a prop. */
function openCommandMenu() {
  window.dispatchEvent(new Event('ledger:command'))
}

export function Rail({ health, canSignOut }: { health: Health | null; canSignOut: boolean }) {
  const pathname = usePathname()
  const unmatched = health?.unmatched ?? 0

  return (
    <nav className="rail" aria-label="Sections">
      <Link href="/" className="rail-brand">
        <Mark />
        <span>Ledger</span>
      </Link>

      <button type="button" className="rail-search" onClick={openCommandMenu}>
        <Icon name="search" size={16} />
        <span>Search</span>
        <kbd>⌘K</kbd>
      </button>

      <div className="rail-nav">
        {PRIMARY.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="rail-link"
            aria-current={isActive(pathname, item) ? 'page' : undefined}
          >
            <Icon name={item.icon} size={18} />
            <span>{item.label}</span>
            {item.href === '/transactions' && unmatched > 0 && (
              <span className="rail-count" aria-label={`${unmatched} uncategorised`}>
                {unmatched}
              </span>
            )}
          </Link>
        ))}

        <span className="rail-gap" aria-hidden />

        {SECONDARY.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="rail-link"
            aria-current={isActive(pathname, item) ? 'page' : undefined}
          >
            <Icon name={item.icon} size={18} />
            <span>{item.label}</span>
            {health && health.stale.length > 0 && (
              <span className="rail-count" aria-label={`${health.stale.length} behind`}>
                {health.stale.length}
              </span>
            )}
          </Link>
        ))}
      </div>

      {/* The phone top bar's right-hand side: the controls the tab bar below
          has no room for. Hidden on a laptop, where the rail carries them. */}
      <div className="rail-quick">
        <button type="button" className="icon-btn" aria-label="Search" onClick={openCommandMenu}>
          <Icon name="search" size={18} />
        </button>
        {SECONDARY.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="icon-btn"
            aria-label={item.label}
            aria-current={isActive(pathname, item) ? 'page' : undefined}
          >
            <Icon name={item.icon} size={18} />
          </Link>
        ))}
        {canSignOut && (
          <form action={signOut}>
            <button type="submit" className="icon-btn" aria-label="Sign out">
              <Icon name="signOut" size={18} />
            </button>
          </form>
        )}
      </div>

      <div className="rail-foot">
        {health && (
          <dl className="rail-status">
            <div>
              <dt>Ledger</dt>
              <dd>
                {health.drift === 0 ? (
                  <span className="rail-ok">
                    <i aria-hidden /> Reconciles
                  </span>
                ) : (
                  <span className="rail-bad">
                    <i aria-hidden /> Out by {moneyWhole(health.drift)}
                  </span>
                )}
              </dd>
            </div>
            {health.lastSynced && (
              <div>
                <dt>Synced</dt>
                <dd>{shortDateTime(health.lastSynced)}</dd>
              </div>
            )}
            <div>
              <dt>Categorised</dt>
              <dd className="num">{(health.coverage * 100).toFixed(1)}%</dd>
            </div>
          </dl>
        )}

        {/* A form, not a link: a GET that ends the session can be triggered by
            anything that fetches a URL, and signing out is a state change. */}
        {canSignOut && (
          <form action={signOut}>
            <button type="submit" className="rail-link rail-signout">
              <Icon name="signOut" size={18} />
              <span>Sign out</span>
            </button>
          </form>
        )}
      </div>
    </nav>
  )
}

/**
 * The phone's thumb row. Rendered at every width and hidden above 760px, so
 * there is one nav in the markup at any size.
 */
export function TabBar() {
  const pathname = usePathname()

  return (
    <nav className="tabbar" aria-label="Sections">
      {PRIMARY.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          className="tab"
          aria-current={isActive(pathname, item) ? 'page' : undefined}
        >
          <Icon name={item.icon} size={20} />
          <span>{item.label}</span>
        </Link>
      ))}
    </nav>
  )
}
