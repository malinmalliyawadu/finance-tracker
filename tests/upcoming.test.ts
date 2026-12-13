/**
 * Projecting recurring charges into the rest of the period.
 *
 * What matters most is the money held back, so the negative cases carry as
 * much weight as the positive ones: a cancelled subscription projected forward
 * holds money back for a bill that never comes, and a late bill dropped holds
 * back nothing for one that has already left the account.
 */

import assert from 'node:assert/strict'
import { describe, test } from 'node:test'

import { billTotals, projectDates, upcomingBills, type BillSeries } from '../src/lib/upcoming.ts'

function series(over: Partial<BillSeries> & { merchant: string }): BillSeries {
  return {
    categoryId: 'housing',
    category: 'Mortgage interest',
    isConsumption: true,
    cadenceDays: 30,
    recentDates: ['2026-11-28', '2026-10-28', '2026-09-28'],
    recentAmounts: [2000, 2010, 1990],
    isPayg: false,
    ...over,
  }
}

const period = { today: '2026-12-13', periodEnd: '2027-01-15', budgeted: new Set(['housing']) }

describe('projecting a series forward', () => {
  test('a monthly bill lands on the same day of the month, not thirty days on', () => {
    const dates = projectDates(series({ merchant: 'Loan interest' }), '2027-03-01')
    assert.deepEqual(dates, ['2026-12-28', '2027-01-28', '2027-02-28'])
  })

  test('a bill set for the 31st falls on the last day of a short month', () => {
    const dates = projectDates(
      series({ merchant: 'Rates', recentDates: ['2027-01-31', '2026-12-31', '2026-10-31'] }),
      '2027-04-01',
    )
    assert.deepEqual(dates, ['2027-02-28', '2027-03-31'])
  })

  test('one charge pushed past a weekend does not drag the rest with it', () => {
    // Due on the 15th; November's fell on a Sunday and came out on the 16th.
    const dates = projectDates(
      series({ merchant: 'Power', recentDates: ['2026-11-16', '2026-10-15', '2026-09-15'] }),
      '2027-01-01',
    )
    assert.deepEqual(dates, ['2026-12-15'])
  })

  test('a late charge is not projected again a few days later', () => {
    // Set for the 1st, charged late on the 4th. The next one is the 1st of the
    // month after, not three days from now.
    const dates = projectDates(
      series({ merchant: 'Insurance', recentDates: ['2026-12-04', '2026-11-01', '2026-10-01'] }),
      '2027-01-15',
    )
    assert.deepEqual(dates, ['2027-01-01'])
  })

  test('a weekly bill steps by days, every week to the end', () => {
    const dates = projectDates(
      series({ merchant: 'Veg box', cadenceDays: 7, recentDates: ['2026-12-10'] }),
      '2026-12-31',
    )
    assert.deepEqual(dates, ['2026-12-17', '2026-12-24', '2026-12-31'])
  })
})

describe('the bills still to come this period', () => {
  test('a mortgage due later in the period is counted against the budget', () => {
    const bills = upcomingBills([series({ merchant: 'Loan interest' })], period)

    assert.equal(bills.length, 1)
    assert.equal(bills[0]!.date, '2026-12-28')
    assert.equal(bills[0]!.amount, 2000, 'the middle of the last three, not the mean of all time')
    assert.equal(bills[0]!.inBudget, true)
    assert.equal(bills[0]!.late, false)
  })

  test('nothing past the end of the period is counted', () => {
    const bills = upcomingBills(
      [series({ merchant: 'Loan interest', recentDates: ['2026-12-12', '2026-11-12', '2026-10-12'] })],
      period,
    )
    assert.deepEqual(
      bills.map((b) => b.date),
      ['2027-01-12'],
    )
    const closesSooner = upcomingBills(
      [series({ merchant: 'Loan interest', recentDates: ['2026-12-12', '2026-11-12', '2026-10-12'] })],
      { ...period, periodEnd: '2027-01-11' },
    )
    assert.equal(closesSooner.length, 0)
  })

  test('a bill a couple of days overdue is still on its way', () => {
    // Bank data trails by a few days: the payment due on the 11th has almost
    // certainly left the account and simply not reached the ledger yet.
    const bills = upcomingBills(
      [series({ merchant: 'Loan interest', recentDates: ['2026-11-11', '2026-10-11', '2026-09-11'] })],
      period,
    )
    assert.equal(bills[0]!.late, true)
    assert.equal(bills[0]!.dueDate, '2026-12-11')
    assert.equal(bills[0]!.date, period.today, 'drawn as due now, never in the past')
    assert.deepEqual(
      bills.map((b) => b.dueDate),
      ['2026-12-11', '2027-01-11'],
    )
  })

  test('a bill well overdue is treated as skipped, not double-counted', () => {
    const bills = upcomingBills(
      [series({ merchant: 'Gym', recentDates: ['2026-11-02', '2026-10-02', '2026-09-02'] })],
      period,
    )
    assert.deepEqual(
      bills.map((b) => b.dueDate),
      ['2027-01-02'],
    )
  })

  test('a series quiet for twice its rhythm is not projected at all', () => {
    const bills = upcomingBills(
      [series({ merchant: 'Neon', recentDates: ['2026-09-19', '2026-08-19', '2026-07-19'] })],
      period,
    )
    assert.equal(bills.length, 0)
  })

  test('pay-as-you-go is a habit, not a bill', () => {
    const bills = upcomingBills([series({ merchant: 'Yoga', isPayg: true })], period)
    assert.equal(bills.length, 0)
  })

  test('a bill from a category with no limit is listed but kept out of the budget', () => {
    const bills = upcomingBills(
      [
        series({ merchant: 'Loan interest' }),
        series({ merchant: 'Sharesies', categoryId: 'investing', category: 'Investing', recentAmounts: [500] }),
      ],
      period,
    )
    assert.deepEqual(billTotals(bills), { inBudget: 2000, outside: 500, all: 2500 })
  })
})
