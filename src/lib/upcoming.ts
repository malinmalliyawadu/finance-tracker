/**
 * The bills still to come this period.
 *
 * "What's left divided by the days left" is the wrong answer to "what can I
 * spend a day" whenever a mortgage payment is due on the 28th: the $2,000 it
 * takes is already spoken for, and a figure that spreads it across every
 * remaining day invites spending it twice. Anything charging on a rhythm can
 * be projected forward from its own last charge, and that projection is what
 * this works out.
 *
 * Pure: the series come from `getBillSeries` and `today` is a parameter, so
 * the projection is reproducible and testable without a database or a clock.
 */

import { median } from './recurring.ts'

/** One recurring charge, as the ledger last saw it. */
export type BillSeries = {
  merchant: string
  categoryId: string | null
  category: string | null
  isConsumption: boolean
  /** The rhythm detection settled on, in days. */
  cadenceDays: number
  /** The most recent charges first, as `YYYY-MM-DD`. A few are enough. */
  recentDates: string[]
  /** Their amounts as positive figures, in the same order. */
  recentAmounts: number[]
  /** Charges on a rhythm but is not a commitment: a class paid for per visit. */
  isPayg: boolean
}

export type UpcomingBill = {
  merchant: string
  categoryId: string | null
  category: string | null
  isConsumption: boolean
  /** When it is expected, as `YYYY-MM-DD`. Never earlier than today. */
  date: string
  /** What it usually costs: the middle of its last few charges. */
  amount: number
  /**
   * Its due date has passed and it has not shown up. Still counted: bank data
   * runs a few days behind, so a bill due on Tuesday is usually gone from the
   * account long before the ledger hears about it.
   */
  late: boolean
  /** The date it was actually due, which differs from `date` only when late. */
  dueDate: string
  /** Comes out of a category with a limit this period, so out of the budget. */
  inBudget: boolean
}

const DAY_MS = 86_400_000

const toDate = (iso: string): Date => new Date(`${iso}T00:00:00Z`)
const toIso = (date: Date): string => date.toISOString().slice(0, 10)
const addDays = (iso: string, days: number): string => toIso(new Date(toDate(iso).getTime() + days * DAY_MS))
const daysBetween = (from: string, to: string): number =>
  Math.round((toDate(to).getTime() - toDate(from).getTime()) / DAY_MS)

/**
 * Months, for a rhythm that runs on months. Otherwise null, and the rhythm
 * runs on days.
 *
 * Calendar months rather than thirty days because a direct debit set for the
 * 15th is charged on the 15th: stepping by thirty days walks it a day or two
 * through the month every time, which is exactly enough to push a mortgage
 * payment due on the last day of a period into the next one.
 */
function monthsPer(cadenceDays: number): number | null {
  if (cadenceDays >= 26 && cadenceDays <= 35) return 1
  if (cadenceDays >= 80 && cadenceDays <= 100) return 3
  if (cadenceDays >= 170 && cadenceDays <= 196) return 6
  if (cadenceDays >= 350 && cadenceDays <= 380) return 12
  return null
}

/** A day of a month, held to the month's length: the 31st of June is the 30th. */
function onDay(year: number, month: number, day: number): string {
  const last = new Date(Date.UTC(year, month + 1, 0)).getUTCDate()
  return toIso(new Date(Date.UTC(year, month, Math.min(day, last))))
}

/**
 * The day of the month a monthly bill is set for.
 *
 * The middle of its last few charges rather than the last one alone: a debit
 * due on a Sunday comes out on the Monday, and anchoring on that one shifted
 * charge would put every projection after it a day late.
 */
function anchorDay(recentDates: string[]): number {
  return Math.round(median(recentDates.slice(0, 3).map((iso) => toDate(iso).getUTCDate())))
}

/** Every date the series is expected on after its last charge, up to and including `until`. */
export function projectDates(series: BillSeries, until: string): string[] {
  const last = series.recentDates[0]
  if (!last || series.cadenceDays <= 0) return []

  const dates: string[] = []
  const months = monthsPer(series.cadenceDays)

  if (months !== null) {
    const day = anchorDay(series.recentDates)
    const start = toDate(last)
    for (let step = 1; step < 400; step += 1) {
      const next = onDay(start.getUTCFullYear(), start.getUTCMonth() + step * months, day)
      // The anchor can sit before the last charge's own day in the month (a
      // late charge on the 3rd for a bill set for the 1st), which would
      // project a date that has, in effect, already been paid.
      if (daysBetween(last, next) < series.cadenceDays / 2) continue
      if (next > until) break
      dates.push(next)
    }
    return dates
  }

  const step = Math.round(series.cadenceDays)
  for (let next = addDays(last, step); next <= until; next = addDays(next, step)) {
    dates.push(next)
  }
  return dates
}

/**
 * How long past due a bill can be and still be counted as on its way.
 *
 * Long enough to cover the few days bank data trails behind; short enough that
 * a bill a week overdue on a weekly rhythm is treated as skipped rather than
 * double-counted with the next one.
 */
function graceDays(cadenceDays: number): number {
  return Math.min(7, Math.max(3, Math.round(cadenceDays * 0.25)))
}

/**
 * The bills expected between today and the end of the period, soonest first.
 *
 * A series quiet for more than twice its own rhythm is left out: that is the
 * recurring page's "possibly cancelled", and projecting a cancelled
 * subscription forward would hold money back for a bill that never comes. So
 * is anything pay-as-you-go, which recurs because of a habit rather than a
 * commitment, and is what the daily allowance is for.
 */
export function upcomingBills(
  series: BillSeries[],
  options: { today: string; periodEnd: string; budgeted: ReadonlySet<string> },
): UpcomingBill[] {
  const { today, periodEnd, budgeted } = options
  const bills: UpcomingBill[] = []

  for (const s of series) {
    const last = s.recentDates[0]
    if (!last || s.isPayg || s.cadenceDays <= 0) continue
    if (daysBetween(last, today) > s.cadenceDays * 2) continue

    const amount = median(s.recentAmounts.slice(0, 3))
    if (!(amount > 0)) continue

    for (const due of projectDates(s, periodEnd)) {
      const late = due < today
      if (late && daysBetween(due, today) > graceDays(s.cadenceDays)) continue

      bills.push({
        merchant: s.merchant,
        categoryId: s.categoryId,
        category: s.category,
        isConsumption: s.isConsumption,
        date: late ? today : due,
        dueDate: due,
        amount,
        late,
        inBudget: s.categoryId !== null && budgeted.has(s.categoryId),
      })
    }
  }

  return bills.sort((a, b) => a.date.localeCompare(b.date) || b.amount - a.amount)
}

/** What the bills add to, split by whether the budget is paying for them. */
export function billTotals(bills: UpcomingBill[]): { inBudget: number; outside: number; all: number } {
  const inBudget = bills.filter((b) => b.inBudget).reduce((sum, b) => sum + b.amount, 0)
  const all = bills.reduce((sum, b) => sum + b.amount, 0)
  return { inBudget, outside: all - inBudget, all }
}
