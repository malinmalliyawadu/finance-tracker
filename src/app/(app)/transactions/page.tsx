import Link from 'next/link'

import { DeletedTransactions } from '../../../components/deleted-transactions.tsx'
import { Icon } from '../../../components/icons.tsx'
import { PageHeader } from '../../../components/page-header.tsx'
import { PeriodSwitch } from '../../../components/period-switch.tsx'
import { TransactionsTable } from '../../../components/transactions-table.tsx'
import {
  getCategories,
  getDeletedTransactions,
  getHealth,
  getPeriods,
  getTransactions,
} from '../../../lib/queries.ts'
import { money, plural } from '../../../lib/format.ts'

export const dynamic = 'force-dynamic'

export default async function TransactionsPage({
  searchParams,
}: {
  searchParams: Promise<{
    period?: string
    category?: string
    q?: string
    unmatched?: string
    deleted?: string
  }>
}) {
  const params = await searchParams
  const deletedView = params.deleted === '1'
  const unmatchedView = params.unmatched === '1'

  const [periods, categories, health] = await Promise.all([getPeriods(), getCategories(), getHealth()])
  const selected = params.period && params.period !== 'all' ? params.period : null

  const tabs = (
    <nav className="seg" aria-label="Which transactions">
      <Link
        href={selected ? `/transactions?period=${selected}` : '/transactions'}
        className="seg-item"
        aria-current={!deletedView && !unmatchedView ? 'page' : undefined}
      >
        All
      </Link>
      <Link
        href={`/transactions?unmatched=1${selected ? `&period=${selected}` : ''}`}
        className="seg-item"
        aria-current={unmatchedView ? 'page' : undefined}
      >
        Uncategorised
        {health.unmatched > 0 && <span className="seg-count">{health.unmatched}</span>}
      </Link>
      <Link
        href="/transactions?deleted=1"
        className="seg-item"
        aria-current={deletedView ? 'page' : undefined}
      >
        Deleted
      </Link>
    </nav>
  )

  // The deleted list is its own page in all but URL: the rows are outside the
  // ledger, so periods, categories and totals mean nothing for them.
  if (deletedView) {
    const deleted = await getDeletedTransactions()
    return (
      <>
        <PageHeader
          title="Transactions"
          about="Deleted rows stay out of every total and survive every sync until put back."
        />
        <div className="toolbar">{tabs}</div>
        <section className="card card-table">
          <DeletedTransactions rows={deleted} />
        </section>
      </>
    )
  }

  const rows = await getTransactions({
    periodStart: selected,
    categoryId: params.category ?? null,
    search: params.q ?? null,
    onlyUnmatched: unmatchedView,
    limit: 400,
  })

  const activeCategory = categories.find((c) => c.id === params.category)
  const total = rows.filter((r) => r.countsAsSpend).reduce((sum, r) => sum + Math.abs(r.amount), 0)
  // Uncategorised rows count as nothing until they are given a category, so a
  // spending total for that view is always $0 and says nothing. What they add
  // up to is the figure worth seeing there.
  const pending = rows.reduce((sum, r) => sum + Math.abs(r.amount), 0)
  const clearCategory = new URLSearchParams()
  if (selected) clearCategory.set('period', selected)
  if (params.q) clearCategory.set('q', params.q)
  if (unmatchedView) clearCategory.set('unmatched', '1')

  return (
    <>
      <PageHeader
        title="Transactions"
        about={
          <>
            Change a category and it is written as an override: it beats the rules and survives
            every recompute. Edited rows offer &ldquo;back to the rules&rdquo; to drop it again.
            Deleting a row takes it out of every total; put it back from Deleted.
          </>
        }
      >
        <PeriodSwitch
          periods={periods}
          selected={selected}
          basePath="/transactions"
          allowAll
          keep={{ category: params.category, q: params.q, unmatched: params.unmatched }}
        />
      </PageHeader>

      <div className="toolbar">
        {tabs}

        <form className="search" role="search">
          {selected && <input type="hidden" name="period" value={selected} />}
          {params.category && <input type="hidden" name="category" value={params.category} />}
          {unmatchedView && <input type="hidden" name="unmatched" value="1" />}
          <Icon name="search" size={16} />
          <input
            name="q"
            defaultValue={params.q ?? ''}
            placeholder="Search merchant or descriptor"
            aria-label="Search transactions"
          />
          {params.q && (
            <Link
              href={`/transactions?${new URLSearchParams(
                Object.entries({
                  period: selected ?? undefined,
                  category: params.category,
                  unmatched: params.unmatched,
                }).filter((entry): entry is [string, string] => Boolean(entry[1])),
              ).toString()}`}
              className="search-clear"
              aria-label="Clear search"
            >
              <Icon name="close" size={14} />
            </Link>
          )}
        </form>

        {activeCategory && (
          <Link
            href={`/transactions${clearCategory.size ? `?${clearCategory}` : ''}`}
            className="chip"
            aria-label={`Remove the ${activeCategory.name} filter`}
          >
            {activeCategory.name}
            <Icon name="close" size={12} />
          </Link>
        )}

        <p className="toolbar-meta">
          {plural(rows.length, 'row')}
          {rows.length === 400 ? ' (the newest 400)' : ''} ·{' '}
          {unmatchedView ? (
            <>
              <span className="num">{money(pending)}</span> not yet counted
            </>
          ) : (
            <>
              <span className="num">{money(total)}</span> of spending
            </>
          )}
        </p>
      </div>

      <section className="card card-table">
        <TransactionsTable rows={rows} categories={categories} flush />
      </section>
    </>
  )
}
