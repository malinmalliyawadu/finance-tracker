'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useMemo, useRef, useState } from 'react'

import { Icon, type IconName } from './icons.tsx'

/**
 * Cmd/Ctrl+K: go anywhere, or search the ledger, without reaching for the
 * mouse. Opened from the keyboard, from the rail's search button, or from the
 * phone's top bar, which all fire the same window event.
 *
 * A native <dialog>, because it already does what a palette needs and is easy
 * to get subtly wrong by hand: focus moves in and is trapped, Escape closes,
 * the page behind goes inert, and focus returns to where it was.
 */

type Command = { id: string; label: string; hint?: string; icon: IconName; href: string }

const PAGES: Command[] = [
  { id: 'overview', label: 'Overview', icon: 'overview', href: '/' },
  { id: 'spending', label: 'Spending', icon: 'spending', href: '/spending' },
  { id: 'large', label: 'Large purchases', hint: 'Spending', icon: 'spending', href: '/spending?period=all#large' },
  { id: 'budget', label: 'Budget', icon: 'budget', href: '/budget' },
  { id: 'recurring', label: 'Recurring', icon: 'recurring', href: '/recurring' },
  { id: 'transactions', label: 'Transactions', icon: 'transactions', href: '/transactions' },
  { id: 'uncategorised', label: 'Uncategorised transactions', hint: 'Transactions', icon: 'transactions', href: '/transactions?unmatched=1' },
  { id: 'deleted', label: 'Deleted transactions', hint: 'Transactions', icon: 'restore', href: '/transactions?deleted=1' },
  { id: 'accounts', label: 'Accounts', icon: 'accounts', href: '/accounts' },
  { id: 'import', label: 'Import a card statement', hint: 'Accounts', icon: 'upload', href: '/accounts' },
  { id: 'passkey', label: 'Add a passkey', hint: 'Accounts', icon: 'key', href: '/accounts' },
]

export function CommandMenu() {
  const router = useRouter()
  const dialog = useRef<HTMLDialogElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)

  useEffect(() => {
    const open = () => {
      const node = dialog.current
      if (!node || node.open) return
      setQuery('')
      setActive(0)
      node.showModal()
      input.current?.focus()
    }
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        if (dialog.current?.open) dialog.current.close()
        else open()
      }
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('ledger:command', open)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('ledger:command', open)
    }
  }, [])

  const results = useMemo(() => {
    const q = query.trim().toLowerCase()
    const pages = q
      ? PAGES.filter((page) => `${page.label} ${page.hint ?? ''}`.toLowerCase().includes(q))
      : PAGES
    const search: Command[] = q
      ? [
          {
            id: 'search',
            label: `Search transactions for “${query.trim()}”`,
            icon: 'search',
            href: `/transactions?q=${encodeURIComponent(query.trim())}`,
          },
        ]
      : []
    return [...search, ...pages]
  }, [query])

  const go = (command: Command | undefined) => {
    if (!command) return
    dialog.current?.close()
    router.push(command.href)
  }

  return (
    <dialog
      ref={dialog}
      className="cmdk"
      aria-label="Go to or search"
      onClick={(event) => {
        // A click on the backdrop lands on the dialog element itself.
        if (event.target === dialog.current) dialog.current?.close()
      }}
    >
      <div className="cmdk-panel">
        <div className="cmdk-input">
          <Icon name="search" size={18} />
          <input
            ref={input}
            value={query}
            placeholder="Go to a page, or search transactions…"
            aria-label="Go to a page, or search transactions"
            aria-controls="cmdk-list"
            aria-activedescendant={results[active] ? `cmdk-${results[active]!.id}` : undefined}
            role="combobox"
            aria-expanded="true"
            onChange={(event) => {
              setQuery(event.target.value)
              setActive(0)
            }}
            onKeyDown={(event) => {
              if (event.key === 'ArrowDown') {
                event.preventDefault()
                setActive((i) => Math.min(i + 1, results.length - 1))
              } else if (event.key === 'ArrowUp') {
                event.preventDefault()
                setActive((i) => Math.max(i - 1, 0))
              } else if (event.key === 'Enter') {
                event.preventDefault()
                go(results[active])
              }
            }}
          />
          <kbd>esc</kbd>
        </div>

        <ul className="cmdk-list" id="cmdk-list" role="listbox">
          {results.length === 0 && <li className="cmdk-empty">Nothing matches.</li>}
          {results.map((command, index) => (
            <li
              key={command.id}
              id={`cmdk-${command.id}`}
              role="option"
              aria-selected={index === active}
              className="cmdk-item"
              onPointerMove={() => setActive(index)}
              onClick={() => go(command)}
            >
              <Icon name={command.icon} size={16} />
              <span>{command.label}</span>
              {command.hint && <span className="cmdk-hint">{command.hint}</span>}
            </li>
          ))}
        </ul>
      </div>
    </dialog>
  )
}
