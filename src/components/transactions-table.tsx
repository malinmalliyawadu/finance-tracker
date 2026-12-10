'use client'

import Link from 'next/link'
import { useOptimistic, useTransition } from 'react'

import { deleteTransaction, recategorise } from '../app/actions.ts'
import type { TransactionRow } from '../lib/queries.ts'
import { fullDate, money, shortDate, toDate } from '../lib/format.ts'
import { Icon } from './icons.tsx'
import { Tooltip } from './tooltip.tsx'

type Category = { id: string; name: string; kind: 'expense' | 'income'; isConsumption: boolean }

const EXCLUSIONS: { value: string; label: string }[] = [
  { value: 'exclude:card_payment', label: 'Card payment' },
  { value: 'exclude:internal_transfer', label: 'Own account transfer' },
  { value: 'exclude:passthrough', label: 'Passthrough to Hnry' },
  { value: 'exclude:unidentified', label: 'Unidentified' },
]

export function TransactionsTable({
  rows,
  categories,
  showAccount = true,
  flush = false,
}: {
  rows: TransactionRow[]
  categories: Category[]
  showAccount?: boolean
  /** Inside a card, where the card already draws the frame. */
  flush?: boolean
}) {
  if (rows.length === 0) {
    return (
      <div className="empty">
        <strong>No transactions match</strong>
        <span>Try a different period, category or search term.</span>
      </div>
    )
  }

  // A list spanning more than one calendar year needs the year on every row;
  // a single period does not, and the extra text only crowds the column.
  const years = new Set(rows.map((row) => toDate(row.date).getUTCFullYear()))
  const showYear = years.size > 1

  return (
    <div className={flush ? 'table-wrap is-flush' : 'table-wrap'}>
      <table className="ledger is-stacking">
        <thead>
          <tr>
            <th style={{ width: showYear ? 104 : 76 }}>Date</th>
            <th>Description</th>
            {showAccount && (
              <th className="col-account" style={{ width: 150 }}>
                Account
              </th>
            )}
            <th style={{ width: 210 }}>Category</th>
            <th className="col-amount" style={{ width: 120 }}>
              Amount
            </th>
            <th className="col-actions" style={{ width: 36 }}>
              <span className="visually-hidden">Delete</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <Row
              key={row.id}
              row={row}
              categories={categories}
              showAccount={showAccount}
              showYear={showYear}
            />
          ))}
        </tbody>
      </table>
    </div>
  )
}

function Row({
  row,
  categories,
  showAccount,
  showYear,
}: {
  row: TransactionRow
  categories: Category[]
  showAccount: boolean
  showYear: boolean
}) {
  const [pending, startTransition] = useTransition()
  const excluded = row.exclusionReason !== null

  // The select is controlled by the server's verdict, but shows the new one the
  // moment it is picked: the write is followed by a revalidation, which is far
  // too long to leave a click looking like it did nothing. When the transition
  // settles, the optimistic value drops and the server's answer takes over —
  // so a rejected verdict corrects itself rather than sticking.
  const [verdict, showVerdict] = useOptimistic(currentValue(row))

  // Same idea for deletion: the row leaves the table the moment it is
  // confirmed, and only comes back if the write fails.
  const [removed, showRemoved] = useOptimistic(false)

  if (removed) return null

  const name = row.merchant ?? row.description

  return (
    <tr className={pending ? 'is-pending' : undefined}>
      <td className="col-date cell-sub">{showYear ? fullDate(row.date) : shortDate(row.date)}</td>

      <td className="cell-main">
        <span className="desc">
          <strong>{row.merchant ?? row.description}</strong>
          {/* Only show the raw descriptor when it actually says something the
              display name does not. Case alone is not a difference. */}
          {row.merchant && row.merchant.toLowerCase() !== row.description.toLowerCase() && (
            <small>{row.description}</small>
          )}
        </span>
      </td>

      {showAccount && (
        <td className="col-account cell-sub cell-phone-hide">{row.account}</td>
      )}

      <td className="cell-sub cell-fill">
        {/* Deliberately not a form. React resets an uncontrolled form after a
            form action runs, which put the select back to the verdict it was
            mounted with while the write had already landed — the value only
            looked right again after a reload. */}
        <select
          className="recat"
          aria-label={`Category for ${row.merchant ?? row.description}`}
          value={verdict}
          onChange={(event) => {
            const next = event.target.value
            startTransition(async () => {
              showVerdict(next)
              await recategorise(row.id, next)
            })
          }}
        >
          {/* The select shows where the transaction actually sits, whatever
              put it there. Reverting is only offered when there is an
              override to revert, so the common case reads as a category
              rather than as a description of the machinery. */}
          {row.classifiedBy === 'unmatched' && <option value="rules">Uncategorised</option>}
          {row.classifiedBy === 'override' && <option value="rules">↺ Back to the rules</option>}

          <optgroup label="Spending">
            {categories
              .filter((c) => c.kind === 'expense')
              .map((c) => (
                <option key={c.id} value={`cat:${c.id}`}>
                  {c.name}
                </option>
              ))}
          </optgroup>

          <optgroup label="Income">
            {categories
              .filter((c) => c.kind === 'income')
              .map((c) => (
                <option key={c.id} value={`cat:${c.id}`}>
                  {c.name}
                </option>
              ))}
          </optgroup>

          <optgroup label="Not spending">
            {EXCLUSIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
            <option value="include">Count it after all</option>
          </optgroup>
        </select>

        {/* The select already names the verdict, so the only thing left worth
            marking is that a human, not a rule, chose it. */}
        {row.classifiedBy === 'override' && (
          <span className="tag tag-ghost">edited</span>
        )}
      </td>

      <td className="col-amount cell-amount">
        <span className={excluded ? 'amount-muted' : row.amount > 0 ? 'amount-in' : 'amount-out'}>
          {money(row.amount)}
        </span>
      </td>

      <td className="col-actions cell-action">
        {/* A tombstone rather than a delete, so this is reversible from the
            Deleted list - but the row does vanish from every total at once,
            which is worth a question first. */}
        <Tooltip as="span" focusable={false} label={<span className="tip-plain">Delete</span>}>
        <button
          type="button"
          className="row-delete"
          aria-label={`Delete ${name}`}
          disabled={pending}
          onClick={() => {
            if (!window.confirm(`Delete "${name}" (${money(row.amount)})?\n\nIt leaves every total straight away. You can put it back from the Deleted list.`)) {
              return
            }
            startTransition(async () => {
              showRemoved(true)
              await deleteTransaction(row.id)
            })
          }}
        >
          <Icon name="close" size={14} />
        </button>
        </Tooltip>
      </td>
    </tr>
  )
}

function currentValue(row: TransactionRow): string {
  if (row.categoryId) return `cat:${row.categoryId}`
  if (row.exclusionReason) return `exclude:${row.exclusionReason}`
  return 'rules'
}

export function CategoryLink({ categoryId, children }: { categoryId: string; children: React.ReactNode }) {
  return <Link href={`/transactions?category=${categoryId}`}>{children}</Link>
}
