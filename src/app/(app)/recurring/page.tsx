import Link from 'next/link'

import { PageHeader, SectionHead } from '../../../components/page-header.tsx'
import { getRecurring } from '../../../lib/queries.ts'
import { fullDate, money, plural } from '../../../lib/format.ts'

export const dynamic = 'force-dynamic'

const CADENCE: [number, number, string][] = [
  [5, 9, 'Weekly'],
  [11, 17, 'Fortnightly'],
  [26, 35, 'Monthly'],
  [80, 100, 'Quarterly'],
  [350, 380, 'Yearly'],
]

function cadenceLabel(days: number): string {
  return CADENCE.find(([lo, hi]) => days >= lo && days <= hi)?.[2] ?? `Every ${days} days`
}

type Row = Awaited<ReturnType<typeof getRecurring>>[number]

export default async function RecurringPage() {
  const rows = await getRecurring()
  const overdue = rows.filter((row) => row.possiblyCancelled)
  const live = rows.filter((row) => !row.possiblyCancelled)

  // Loan repayments and investing are the largest things charging on a cycle
  // and dwarf everything else. Rolled into one figure they would make it read
  // as a subscriptions total when it mostly is not.
  const living = live.filter((row) => row.isConsumption)
  const capital = live.filter((row) => !row.isConsumption)
  const livingMonthly = living.reduce((sum, row) => sum + row.monthlyEquivalent, 0)
  const capitalMonthly = capital.reduce((sum, row) => sum + row.monthlyEquivalent, 0)
  const widest = Math.max(1, ...live.map((row) => row.monthlyEquivalent))

  return (
    <>
      <PageHeader
        title="Recurring"
        about="Anything charging on a rhythm, with the interval worked out from the gaps between charges. Nothing here is labelled a subscription by the bank; it is all inferred, and a merchant needs three charges at a steady interval to count."
      />

      <section className="card summary-strip">
        <div>
          <p className="summary-label">Recurring living costs</p>
          <p className="summary-figure num">
            {money(livingMonthly)}
            <span>/month</span>
          </p>
          <p className="summary-note">{plural(living.length, 'active charge')}</p>
        </div>
        {capitalMonthly > 0 && (
          <div>
            <p className="summary-label">Loans and investing</p>
            <p className="summary-figure num is-quiet">
              {money(capitalMonthly)}
              <span>/month</span>
            </p>
            <p className="summary-note">{plural(capital.length, 'active charge')}</p>
          </div>
        )}
        <div>
          <p className="summary-label">Possibly cancelled</p>
          <p className={`summary-figure num${overdue.length > 0 ? ' is-warn' : ' is-quiet'}`}>
            {overdue.length}
          </p>
          <p className="summary-note">past twice their interval</p>
        </div>
      </section>

      {overdue.length > 0 && (
        <section className="card card-table">
          <SectionHead
            title="Overdue"
            meta="Past twice its own interval without a charge: it stopped, or it is about to surprise you"
          />
          <Table rows={overdue} widest={widest} highlight />
        </section>
      )}

      <section className="card card-table">
        <SectionHead title="Charging on schedule" meta="By what each costs per month" />
        <Table rows={live} widest={widest} />
      </section>
    </>
  )
}

function Table({ rows, widest, highlight = false }: { rows: Row[]; widest: number; highlight?: boolean }) {
  if (rows.length === 0) {
    return (
      <div className="empty">
        <strong>Nothing detected</strong>
        <span>A merchant needs at least three charges at a consistent interval before it counts.</span>
      </div>
    )
  }

  return (
    <div className="table-wrap is-flush">
      <table className="ledger is-stacking">
        <thead>
          <tr>
            <th>Merchant</th>
            <th style={{ width: 140 }}>Cadence</th>
            <th style={{ width: 190 }}>Last charged</th>
            <th className="col-amount" style={{ width: 110 }}>
              Typical
            </th>
            <th className="col-amount" style={{ width: 200 }}>
              Per month
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.merchant}>
              <td className="cell-main">
                <span className="desc">
                  <Link href={`/transactions?q=${encodeURIComponent(row.merchant)}`}>
                    <strong>{row.merchant}</strong>
                  </Link>
                  <small>
                    {row.category ?? 'Uncategorised'}
                    {!row.isConsumption && ' · not spending'}
                    {row.isPayg && ' · pay as you go'}
                  </small>
                </span>
              </td>
              <td className="cell-sub">
                <span className="desc">
                  <span>{cadenceLabel(row.cadenceDays)}</span>
                  <small className="cell-phone-hide">{plural(row.chargeCount, 'charge')}</small>
                </span>
              </td>
              <td className="cell-sub cell-fill">
                <span className="desc">
                  <span>{fullDate(row.lastCharged)}</span>
                  <small className={highlight ? 'is-warn' : undefined}>
                    {row.daysSinceLast} days ago
                    {highlight && `, ${Math.round(row.daysSinceLast / row.cadenceDays)}× its interval`}
                  </small>
                </span>
              </td>
              <td className="col-amount num cell-hide">{money(row.averageAmount)}</td>
              <td className="col-amount cell-amount">
                <span className="amount-bar">
                  <span
                    className={`amount-bar-fill${row.isConsumption ? '' : ' is-capital'}`}
                    style={{ width: `${(row.monthlyEquivalent / widest) * 100}%` }}
                    aria-hidden
                  />
                  <strong className="num">{money(row.monthlyEquivalent)}</strong>
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
