import Link from 'next/link'

import { billTotals, type UpcomingBill } from '../lib/upcoming.ts'
import { money, moneyWhole, plural, shortDate, weekdayDate } from '../lib/format.ts'

/**
 * The recurring charges still to come this period, soonest first.
 *
 * The point of the list is the money it sets aside, so the foot says what the
 * budget leaves once they are paid rather than only what they add to. A bill
 * from a category with no limit is listed too, because it still leaves the
 * account, but it is marked and kept out of the budget's arithmetic.
 */
export function UpcomingBills({
  bills,
  perDay,
  daysLeft,
  limit,
}: {
  bills: UpcomingBill[]
  /** What the budget leaves a day after the bills, when there is a budget. */
  perDay?: number | null
  daysLeft?: number
  /** Show at most this many, largest first, then put them back in date order. */
  limit?: number
}) {
  const shown =
    limit !== undefined && bills.length > limit
      ? [...bills]
          .sort((a, b) => b.amount - a.amount)
          .slice(0, limit)
          .sort((a, b) => a.date.localeCompare(b.date) || b.amount - a.amount)
      : bills
  const hidden = bills.length - shown.length
  const totals = billTotals(bills)

  return (
    <>
      <ul className="bills">
        {shown.map((bill) => (
          <li
            key={`${bill.merchant}-${bill.dueDate}-${bill.categoryId}`}
            className={`bills-row${bill.inBudget ? '' : ' is-outside'}`}
          >
            <span className="bills-date">
              {bill.late ? `due ${shortDate(bill.dueDate)}` : weekdayDate(bill.date)}
            </span>
            <span className="bills-name">
              <Link href={`/transactions?q=${encodeURIComponent(bill.merchant)}`}>{bill.merchant}</Link>
              <small>
                {bill.category ?? 'Uncategorised'}
                {!bill.inBudget && ' · not in the budget'}
                {bill.late && ' · not seen yet'}
              </small>
            </span>
            <span className="bills-amount num">{money(bill.amount)}</span>
          </li>
        ))}
      </ul>

      <p className="bills-foot">
        <span>
          <strong className="num">{moneyWhole(totals.all)}</strong> in{' '}
          {plural(bills.length, 'bill')} still due
          {hidden > 0 && (
            <>
              , <Link href="/recurring">{hidden} smaller</Link> not listed
            </>
          )}
          {totals.outside > 0 &&
            totals.inBudget > 0 &&
            `, ${moneyWhole(totals.inBudget)} of it from the budget`}
        </span>
        {perDay !== undefined && perDay !== null && daysLeft !== undefined && daysLeft > 0 && (
          <span>
            Leaves <strong className="num">{moneyWhole(perDay)}</strong> a day for{' '}
            {plural(daysLeft, 'day')}
          </span>
        )}
      </p>
    </>
  )
}
