/**
 * What the dashboard says, as opposed to what it draws.
 *
 * Every figure and every sentence on the front page is decided here, from data
 * the page has already fetched. Pure and type-only in its imports, so it stays
 * out of the server/client argument entirely and can be tested without a
 * database — which matters more for the commentary than for the numbers. A
 * sentence that says "running ahead" is an assertion about someone's money, and
 * the conditions under which it appears deserve to be pinned down in a test
 * rather than buried in JSX.
 */

import type { BiggestPurchase, Budget, BudgetLine, Day, FlowPace, Sieve } from './queries.ts'
import { project, usedShare } from './budget.ts'
import { billTotals, type UpcomingBill } from './upcoming.ts'
// Whole dollars throughout: this is prose, and cents in a sentence read as
// precision that the claim around them does not have.
import { moneyWhole, plural, shortDate } from './format.ts'

export type Reading = {
  periodStart: string
  /** The period is still running, so pace and forecasts mean something. */
  partial: boolean
  elapsedDays: number
  totalDays: number
  sieve: Sieve
  budget: Budget
  /** Null once the period has closed: there is nothing left to forecast. */
  pace: FlowPace | null
  /** Whole-period living costs, averaged over the other closed periods. */
  wholePeriodAverage: number
  biggest: BiggestPurchase | null
  /**
   * Recurring charges expected between today and the end of the period. Empty
   * for a closed period, and for one with nothing on a rhythm.
   */
  bills?: UpcomingBill[]
}

// ---------------------------------------------------------------------------
// What is actually free to spend
// ---------------------------------------------------------------------------

export type Allowance = {
  /** The budget less what has been spent against it. Negative once over. */
  remaining: number
  /** Bills still to come out of budgeted categories this period. */
  billsDue: number
  /** Bills still to come from categories with no limit, so not from the budget. */
  billsOutside: number
  /** What is left once the bills already spoken for have been set aside. */
  free: number
  /** `free` spread across the days left, or null when there is nothing to spread. */
  perDay: number | null
  daysLeft: number
}

/**
 * What the budget leaves for the rest of the period, once the bills still to
 * come have been taken out of it.
 *
 * Without the bills, "what's left over the days left" spreads a mortgage
 * payment due on the 28th evenly across every day before it, and the daily
 * figure quietly invites spending the same money twice.
 */
export function allowanceFor(reading: Reading): Allowance {
  const { budget, partial, elapsedDays, totalDays } = reading
  const daysLeft = Math.max(totalDays - elapsedDays, 0)
  const remaining = budget.total - budget.spent
  const totals = billTotals(partial ? (reading.bills ?? []) : [])
  const free = remaining - totals.inBudget

  return {
    remaining,
    billsDue: totals.inBudget,
    billsOutside: totals.outside,
    free,
    perDay: budget.exists && partial && daysLeft > 0 && free > 0 ? free / daysLeft : null,
    daysLeft,
  }
}

// ---------------------------------------------------------------------------
// Comparison and forecast
// ---------------------------------------------------------------------------

export type Comparison = {
  average: number
  /** Names what the average is of, since it differs for a part-finished period. */
  label: string
}

/**
 * What this period's living costs are measured against.
 *
 * A part-finished period is compared with the same point in prior periods; a
 * closed one with whole prior periods. Comparing a part-finished period against
 * whole-period averages is the trap this whole app exists to avoid: on day
 * three it would report spending down 90% and mean nothing.
 */
export function comparisonFor(reading: Reading): Comparison {
  if (reading.partial && reading.pace) {
    return { average: reading.pace.spent.toDate, label: `vs average by day ${reading.elapsedDays}` }
  }
  return { average: reading.wholePeriodAverage, label: 'vs 12-period average' }
}

export type Forecast = {
  /** Living costs where this period lands, or null when it is too early to say. */
  living: number | null
  /** The same for spending against the budget. */
  budget: number | null
}

/**
 * Where the period ends up if the rest of it behaves like the ones before it.
 *
 * The two forecasts take their share of the period from different places on
 * purpose. Living costs use the pace query, which measures the whole
 * consumption total against itself. The budget uses its own expected-to-date
 * over its own total, which is the per-category day-shaping already computed
 * for every bar on the budget page, weighted by each category's limit. Both are
 * history-shaped rather than pro-rated, so neither reports the first of the
 * month as a catastrophe.
 */
export function forecastFor(reading: Reading): Forecast {
  if (!reading.partial) return { living: null, budget: null }

  const { pace, budget, sieve } = reading
  const livingShare = pace && pace.spent.whole > 0 ? pace.spent.toDate / pace.spent.whole : 0
  const budgetShare = budget.total > 0 ? budget.expectedByNow / budget.total : 0

  return {
    living: project(sieve.living, livingShare),
    budget: project(budget.spent, budgetShare),
  }
}

// ---------------------------------------------------------------------------
// The headline
// ---------------------------------------------------------------------------

export type Headline = {
  /** What the big figure is. */
  label: string
  value: number
  tone: 'living' | 'alert' | 'neutral'
  /** Immediately under the figure: what it is a part of. */
  sub: string
  /** The one sentence the page exists to say. */
  verdict: string
  verdictTone: 'living' | 'warn' | 'alert' | 'neutral'
  /** Where the sentence leads, when there is somewhere to go. */
  href?: string
}

/**
 * The single figure the page opens with, and the sentence that reads it.
 *
 * There is exactly one, and it is always the answer to the question someone
 * opens this page holding: how much can I still spend? A row of tiles asking to
 * be compared is what the rest of the page is for. Without a budget there is no
 * such figure, so the headline falls back to what has been spent and says
 * plainly that the question cannot be answered yet.
 */
export function headlineFor(reading: Reading): Headline {
  const { budget, sieve, partial, elapsedDays, totalDays } = reading
  const comparison = comparisonFor(reading)
  const forecast = forecastFor(reading)
  const daysLeft = Math.max(totalDays - elapsedDays, 0)

  if (!budget.exists) {
    const against =
      comparison.average > 0
        ? `${moneyWhole(Math.abs(sieve.living - comparison.average))} ${
            sieve.living > comparison.average ? 'above' : 'below'
          } ${comparison.label.replace('vs ', 'the ')}`
        : 'the first period there is'

    return {
      label: partial ? 'Spent so far' : 'Spent this period',
      value: sieve.living,
      tone: 'neutral',
      sub: partial ? `day ${elapsedDays} of ${totalDays}` : 'the period in full',
      verdict: `That is ${against} - which is all this page can say about a figure with no limit to measure it against.`,
      verdictTone: 'neutral',
      href: '/budget',
    }
  }

  const remaining = budget.total - budget.spent
  const over = remaining < 0

  if (!partial) {
    return {
      label: over ? 'Over the budget' : 'Left in the budget',
      value: Math.abs(remaining),
      tone: over ? 'alert' : 'living',
      sub: `${moneyWhole(budget.spent)} used of a ${moneyWhole(budget.total)} budget`,
      verdict: over
        ? `This period finished ${moneyWhole(-remaining)} past its budget.`
        : `This period finished ${moneyWhole(remaining)} inside its budget.`,
      verdictTone: over ? 'alert' : 'living',
      href: `/budget?period=${reading.periodStart}`,
    }
  }

  const allowance = allowanceFor(reading)
  const { billsDue, free } = allowance
  // Inside the budget today, but not once the bills already on their way have
  // come out of it.
  const short = !over && free < 0

  const verdict = ((): { text: string; tone: Headline['verdictTone'] } => {
    if (over) {
      return {
        text: `Already ${moneyWhole(-remaining)} past the budget with ${plural(daysLeft, 'day')} still to go.`,
        tone: 'alert',
      }
    }

    if (short) {
      return {
        text: `The ${moneyWhole(billsDue)} in bills still due this period is ${moneyWhole(-free)} more than the budget has left.`,
        tone: 'alert',
      }
    }

    if (forecast.budget === null) {
      return {
        text: `Too early to call. The budget allows ${moneyWhole(budget.expectedByNow)} by day ${elapsedDays}, and ${moneyWhole(budget.spent)} has gone.`,
        tone: 'neutral',
      }
    }

    const gap = forecast.budget - budget.total

    if (gap > 0) {
      return {
        text: `On this pace the period ends ${moneyWhole(gap)} over. Holding to ${moneyWhole(free / Math.max(daysLeft, 1))} a day${billsDue > 0 ? ' after the bills still due' : ''} for the last ${plural(daysLeft, 'day')} keeps it inside.`,
        tone: 'warn',
      }
    }

    return {
      text: `On this pace the period ends ${moneyWhole(-gap)} inside the budget, with ${plural(daysLeft, 'day')} to go.`,
      tone: 'living',
    }
  })()

  const used = `${moneyWhole(budget.spent)} used of a ${moneyWhole(budget.total)} budget`

  // The figure is what can still be spent, so bills already on their way are
  // taken out of it: the question is never "how much is unspent" but "how much
  // of it is mine to spend". The sub-line says so, so the figure still adds up
  // against the budget beside it.
  return {
    label: over ? 'Over the budget' : short ? 'Short of the bills' : 'Left to spend',
    value: over ? -remaining : Math.abs(free),
    tone: over || short ? 'alert' : 'living',
    sub: !over && billsDue > 0 ? `after ${moneyWhole(billsDue)} in bills still due · ${used}` : used,
    verdict: verdict.text,
    verdictTone: verdict.tone,
    href: `/budget?period=${reading.periodStart}`,
  }
}

// ---------------------------------------------------------------------------
// Money in, money spent, money put away, and what that leaves
// ---------------------------------------------------------------------------

/**
 * Under this, a flow is doing what it always does. Pay lands a day early, one
 * weekly shop falls on the wrong side of today, and a figure moves by a few
 * percent for no reason worth reading into.
 */
const LEVEL = 0.08

export type Flow = {
  key: 'earned' | 'spent' | 'putAway' | 'remainder'
  label: string
  value: number
  tone: 'income' | 'living' | 'capital' | 'remainder' | 'alert'
  /** What it is measured against, in words. */
  note: string
  /**
   * How it sits against its own history. Null when there is no history, or when
   * the usual figure is too small to take a ratio of.
   */
  delta: {
    direction: 'above' | 'below' | 'level'
    text: string
    /**
     * Whether the direction is worth flagging. Only spending is ever flagged:
     * a page that colours a quiet month's earnings red is moralising, not
     * reporting.
     */
    alarming: boolean
  } | null
}

function deltaAgainst(value: number, usual: number, flag: 'above' | null): Flow['delta'] {
  if (!(usual > 0)) return null

  // A ratio taken across zero is arithmetic rather than information: "280%
  // below" describes a period that went backwards against ones that did not,
  // and the plain figure says that where the percentage only buries it.
  if (value < 0) {
    return {
      direction: 'below',
      text: `usually ${moneyWhole(usual)} in hand by now`,
      alarming: false,
    }
  }

  const ratio = value / usual - 1
  if (Math.abs(ratio) < LEVEL) {
    return { direction: 'level', text: `about usual (${moneyWhole(usual)})`, alarming: false }
  }

  const direction = ratio > 0 ? 'above' : 'below'
  return {
    direction,
    text: `${Math.abs(ratio * 100).toFixed(0)}% ${direction} the usual ${moneyWhole(usual)}`,
    alarming: flag === direction,
  }
}

/**
 * The flows of a period: what came in, what was spent, what was put away, and
 * what those leave - each against what it usually is by this point.
 *
 * They are shown together because they are one movement of money rather than
 * four statistics, and separately from the budget because the budget is a
 * decision and these are facts. Every comparison is against the same day of
 * prior periods, which matters most for income: pay arrives in one or two lumps
 * near the end of a period, so on day twenty "earned" is not a small number,
 * it is a number that has not happened yet.
 *
 * The remainder closes the row: the first three are money moving, and the
 * fourth is the only one of the four that answers whether the period is paying
 * for itself. It is stated as the subtraction of the three figures beside it
 * and nothing more - not a change in bank balance, which also moves on
 * transfers, card settlements and outflows too vague to categorise.
 */
export function flowsFor(reading: Reading): Flow[] {
  const { sieve, budget, partial, elapsedDays, pace } = reading
  // A closed period compares against whole prior periods, which is what the
  // same query returns once the day it is asked about is the last one.
  const against = partial ? `by day ${elapsedDays}` : 'over the period'

  const putAway = sieve.bands.find((band) => band.key === 'non_consumption')?.amount ?? 0
  const remainder = sieve.income - sieve.living - putAway
  // A cent of rounding either side of square is square, and "-$0" is a figure
  // no one should ever be shown.
  const short = remainder < -0.005
  // From the same day of the same prior periods as everything else, so a
  // remainder still waiting on payday is compared against one that was too.
  const usualRemainder = pace
    ? pace.earned.toDate - pace.spent.toDate - pace.putAway.toDate
    : 0

  return [
    {
      key: 'earned',
      label: 'Earned',
      value: sieve.income,
      tone: 'income',
      note: `what landed ${against}`,
      delta: deltaAgainst(sieve.income, pace?.earned.toDate ?? 0, null),
    },
    {
      key: 'spent',
      label: 'Spent',
      value: sieve.living,
      tone: 'living',
      // Never "of the budget": the budget covers what is put away as well, so
      // the figure above is not a part of it and saying so would invite a
      // subtraction that does not work.
      note: `living costs ${against}`,
      delta: deltaAgainst(sieve.living, pace?.spent.toDate ?? 0, 'above'),
    },
    {
      key: 'putAway',
      label: 'Put away',
      value: putAway,
      tone: 'capital',
      note: 'investing, savings and loan principal',
      delta: deltaAgainst(putAway, pace?.putAway.toDate ?? 0, null),
    },
    {
      key: 'remainder',
      // Never "left to spend": that is the budget's phrase for a decision that
      // has been made, and this is what actually happened to the money.
      label: short ? 'Short by' : 'Left over',
      value: Math.abs(remainder),
      // Carried by the figure's own colour rather than by a delta. Being short
      // is the arithmetic consequence of the two figures beside it, and
      // flagging it as well would paint one overspent period red twice.
      tone: short ? 'alert' : 'remainder',
      note: short ? 'more went out than came in' : 'what came in, less both',
      delta: deltaAgainst(remainder, usualRemainder, null),
    },
  ]
}

// ---------------------------------------------------------------------------
// Categories under pressure
// ---------------------------------------------------------------------------

export type Pressure = {
  line: BudgetLine
  /** How full the limit is, for drawing. */
  used: number
  /** Where the limit expects to be by today, for the mark on the bar. */
  expected: number
  /** Sorts the list. Never shown. */
  rank: number
}

/**
 * The budget lines worth looking at today, worst first.
 *
 * Ranked by how far past its own pace a category is rather than by how much it
 * costs, because the largest line in a budget is the mortgage and it is never
 * the problem. A category exactly on its pace ranks at zero, so the list runs
 * out naturally: once everything is behaving, there is nothing at the top of it
 * clamouring to be read.
 */
export function pressureFor(budget: Budget, partial: boolean, limit = 5): Pressure[] {
  return budget.budgeted
    .map((line) => {
      const budgeted = line.budget ?? 0
      const expected = partial ? line.expectedByNow : budgeted
      const past = budgeted > 0 ? Math.max(line.spent - budgeted, 0) / budgeted : 0
      const ahead = expected > 0 ? Math.max(line.spent - expected, 0) / expected : 0

      return {
        line,
        used: usedShare(line.spent, budgeted),
        expected: budgeted > 0 ? Math.min(expected / budgeted, 1) : 0,
        // Anything already past its limit sorts above everything still inside
        // one, however fast the rest are moving: an overspend has happened and
        // a pace is a forecast. Within each group the ranking is relative, so a
        // small category blowing its limit is not buried under a large one
        // drifting a percent.
        rank: (past > 0 ? 10 + past : 0) + ahead,
      }
    })
    .filter((row) => row.rank > 0)
    .sort((a, b) => b.rank - a.rank)
    .slice(0, limit)
}

// ---------------------------------------------------------------------------
// The period, day by day
// ---------------------------------------------------------------------------

export type TapeDay = Day & {
  /** Recurring charges expected on this day. Only ever on today or later. */
  bills: UpcomingBill[]
  /** How tall the bills are drawn on a day still to come, as a share of the scale. */
  billShare: number
  /** How tall the column is drawn, as a share of the scale. Never above 1. */
  share: number
  /** The day cost more than the scale holds, so its column is drawn cut off. */
  isClipped: boolean
  /** The day has happened and nothing was spent on it. */
  isNoSpend: boolean
}

/**
 * What the no-spend days amount to.
 *
 * Counting them is the easy half. The half that makes the count mean something
 * is the usual: nine is a good period or a poor one depending entirely on
 * whether four is normal or fourteen is.
 */
export type NoSpend = {
  /** Days so far that cost nothing. */
  count: number
  /** The longest unbroken run of them. */
  bestRun: number
  /** The last day of that run, for naming when it happened. */
  bestRunEnd: string | null
  /** A run still unbroken at the last day with data, which may be zero. */
  currentRun: number
  /** What a closed period usually manages, or null with none to go on. */
  usual: number | null
}

export type DayTape = {
  days: TapeDay[]
  /**
   * The top of the scale - a typical high day, not the tallest one.
   *
   * Scaling to the peak is what makes a month of ordinary days unreadable: one
   * annual bill on the first sets the ceiling and flattens the other thirty
   * into a smear along the floor. The scale serves the days the reader is
   * actually trying to judge, and the days above it are drawn cut off and
   * labelled with what they really cost, so nothing is hidden by the choice.
   */
  ceiling: number
  /** The tallest day there actually was, whatever the scale tops out at. */
  peak: number
  /** The date of that day, for naming it. */
  peakDate: string | null
  /** How many days are drawn cut off. */
  clipped: number
  /** The middle day of the period - the one the scale is chosen to make legible. */
  typical: number
  /** What a day has cost on average so far. */
  perDay: number
  /**
   * What is left to spend per remaining day once the bills still due are set
   * aside, or null without a budget to divide or anything left to divide.
   */
  allowancePerDay: number | null
  /** Bills still due this period that come out of the budget. */
  billsDue: number
  /** The budget's remainder before those bills, or null without a budget. */
  remaining: number | null
  daysLeft: number
  noSpend: NoSpend
}

/** Linear-interpolated quantile over an ascending list. */
function quantile(ascending: number[], q: number): number {
  if (ascending.length === 0) return 0
  const position = (ascending.length - 1) * q
  const lower = Math.floor(position)
  const upper = Math.ceil(position)
  if (lower === upper) return ascending[lower]!
  return ascending[lower]! + (ascending[upper]! - ascending[lower]!) * (position - lower)
}

/**
 * Where to top out the scale so the ordinary days are readable.
 *
 * The ninetieth percentile: high enough that a genuinely big shopping day
 * still stands up inside the chart, low enough that a single rates bill or
 * body-corporate catch-up does not press everything else flat. Floored at a
 * little over the daily average so a quiet period does not draw its small days
 * as maxed-out ones, and never set above the real peak, which would leave dead
 * headroom at the top of every chart that has no outlier in it.
 */
function scaleCeiling(spent: number[], perDay: number): number {
  if (spent.length === 0) return 1
  const ascending = [...spent].sort((a, b) => a - b)
  const peak = ascending[ascending.length - 1]!
  if (peak <= 0) return 1
  const typicalHigh = quantile(ascending, 0.9)
  return Math.min(Math.max(typicalHigh, perDay * 1.4, 1), peak)
}

/**
 * The period as a run of days rather than a running total.
 *
 * A total answers "how much" and hides "when", and the two are different
 * questions: thirty even days and one $900 Saturday add to the same figure and
 * mean nothing alike. The days are also the only part of this page that shows
 * yesterday, which is the thing someone checking daily actually came for.
 */
export function tapeFor(
  reading: Reading,
  days: Day[],
  noSpendUsual: number | null = null,
): DayTape {
  const { budget, elapsedDays, sieve } = reading
  const allowance = allowanceFor(reading)
  const perDay = elapsedDays > 0 ? sieve.living / elapsedDays : 0

  const happened = days.filter((day) => !day.isFuture)
  const spent = happened.map((day) => day.spent)
  const ceiling = scaleCeiling(spent, perDay)

  const ascending = [...spent].sort((a, b) => a - b)
  const peakDay = happened.reduce(
    (worst, day) => (worst === null || day.spent > worst.spent ? day : worst),
    null as Day | null,
  )

  // Runs are counted over the days that have happened, in order. A future day
  // is not a no-spend day, and letting one end a run would report every
  // part-finished period as having just broken its streak.
  let bestRun = 0
  let bestRunEnd: string | null = null
  let run = 0
  for (const day of happened) {
    if (day.spent === 0) {
      run += 1
      if (run > bestRun) {
        bestRun = run
        bestRunEnd = day.date
      }
    } else {
      run = 0
    }
  }

  // A day a few dollars past the ceiling is drawn full height and left alone.
  // Only a day that genuinely runs off the chart earns the cut-off cap and the
  // label that goes with it - otherwise a $338 day against a $330 scale gets
  // the same "this is an outlier" treatment as a $1,915 one, which tells the
  // reader the opposite of the truth.
  const clipFrom = ceiling * 1.1

  const billsOn = new Map<string, UpcomingBill[]>()
  for (const bill of reading.partial ? (reading.bills ?? []) : []) {
    billsOn.set(bill.date, [...(billsOn.get(bill.date) ?? []), bill])
  }

  const tapeDays: TapeDay[] = days.map((day) => {
    const bills = billsOn.get(day.date) ?? []
    const due = bills.reduce((sum, bill) => sum + bill.amount, 0)

    return {
      ...day,
      share: day.isFuture || ceiling <= 0 ? 0 : Math.min(day.spent / ceiling, 1),
      // A bill still to come is clipped like any other day past the scale, so
      // a mortgage payment reads as the cliff it is without flattening the rest.
      isClipped: day.isFuture ? due > clipFrom : day.spent > clipFrom,
      isNoSpend: !day.isFuture && day.spent === 0,
      bills,
      billShare: day.isFuture && ceiling > 0 ? Math.min(due / ceiling, 1) : 0,
    }
  })

  return {
    days: tapeDays,
    ceiling,
    peak: peakDay?.spent ?? 0,
    peakDate: peakDay && peakDay.spent > 0 ? peakDay.date : null,
    // Days that happened. A bill still to come is drawn the same way, but the
    // sentence this feeds is about what the period has already cost.
    clipped: tapeDays.filter((day) => day.isClipped && !day.isFuture).length,
    typical: quantile(ascending, 0.5),
    perDay,
    allowancePerDay: allowance.perDay,
    billsDue: allowance.billsDue,
    remaining: budget.exists ? allowance.remaining : null,
    daysLeft: allowance.daysLeft,
    noSpend: {
      count: happened.filter((day) => day.spent === 0).length,
      bestRun,
      bestRunEnd,
      currentRun: run,
      usual: noSpendUsual,
    },
  }
}

/**
 * The chart read out in words, for the people who want the claim rather than
 * the shape - and for anyone who cannot see the chart at all.
 *
 * Two sentences at most, and each one only when it has something to say. A
 * period with no no-spend days and no outliers gets a single line about what
 * a typical day cost, which is the honest amount of commentary that period
 * deserves.
 */
export function dayNotesFor(tape: DayTape, partial: boolean): string[] {
  const notes: string[] = []
  const { noSpend, typical, ceiling, clipped, peak, peakDate } = tape
  const soFar = partial ? ' so far' : ''

  if (noSpend.count > 0) {
    const usual =
      noSpend.usual === null
        ? `${plural(noSpend.count, 'day')} cost nothing${soFar}.`
        : `${plural(noSpend.count, 'day')} cost nothing${soFar}, against ${Math.round(
            noSpend.usual,
          )} in an average period.`
    const run =
      noSpend.bestRun > 1 && noSpend.bestRunEnd
        ? ` The longest run was ${noSpend.bestRun} in a row, ending ${shortDate(noSpend.bestRunEnd)}.`
        : ''
    notes.push(usual + run)
  } else {
    notes.push(
      noSpend.usual !== null && noSpend.usual >= 1
        ? `Not one day cost nothing${soFar}, where an average period manages ${Math.round(noSpend.usual)}.`
        : `Not one day cost nothing${soFar}.`,
    )
  }

  if (tape.allowancePerDay !== null) {
    notes.push(
      tape.billsDue > 0
        ? `After the ${moneyWhole(tape.billsDue)} in bills still due, the budget leaves ${moneyWhole(tape.allowancePerDay)} a day for the ${plural(tape.daysLeft, 'day')} still to come.`
        : `The budget leaves ${moneyWhole(tape.allowancePerDay)} a day for the ${plural(tape.daysLeft, 'day')} still to come.`,
    )
  } else if (partial && tape.billsDue > 0 && tape.remaining !== null && tape.remaining > 0) {
    notes.push(
      `The ${moneyWhole(tape.billsDue)} in bills still due takes all of the ${moneyWhole(tape.remaining)} left in the budget.`,
    )
  }

  const typicalLine = `A typical day is ${moneyWhole(typical)}.`
  if (clipped > 0 && peakDate) {
    notes.push(
      `${typicalLine} The scale stops at ${moneyWhole(ceiling)} so the ordinary days stay readable, ` +
        `which leaves ${plural(clipped, 'day')} drawn cut off - the largest ${shortDate(peakDate)} at ${moneyWhole(peak)}.`,
    )
  } else {
    notes.push(typicalLine)
  }

  return notes
}

// ---------------------------------------------------------------------------
// Commentary
// ---------------------------------------------------------------------------

export type Insight = {
  key: string
  tone: 'alert' | 'warn' | 'good' | 'neutral'
  /** The claim, in a few words. */
  headline: string
  /** The figures it rests on, so the claim can be checked rather than believed. */
  detail: string
  href?: string
  /** Higher sorts first. Never shown. */
  weight: number
}

/** Four is what fits above the fold, and a list nobody finishes says nothing. */
const MAX_INSIGHTS = 4

/**
 * A category has to be meaningfully ahead, not marginally ahead, to be worth a
 * sentence. The budget page already tags anything past 1.05 amber; repeating
 * every amber row here as prose would be a second copy of the same table.
 */
const AHEAD_RATIO = 1.25
const AHEAD_FLOOR = 75

/** Above its own history by half again, and by enough money to act on. */
const UNUSUAL_RATIO = 1.5
const UNUSUAL_FLOOR = 100

/** One purchase this big stops being a category and becomes the story. */
const DOMINANT_SHARE = 0.15

const overshoot = (line: BudgetLine): number => line.spent - (line.budget ?? 0)

/** Where a category normally stands by this point, from its own recent periods. */
const usualByNow = (line: BudgetLine): number => line.averagePerPeriod * line.shapeToDate

/**
 * The commentary: what is worth saying about this period that the numbers do
 * not say by themselves.
 *
 * Everything here is a claim with its own arithmetic attached, and everything
 * has a threshold under which it stays quiet. A dashboard that always has four
 * things to tell you has nothing to tell you.
 */
export function insightsFor(reading: Reading): Insight[] {
  const { budget, sieve, partial, elapsedDays, totalDays, periodStart, biggest } = reading
  const forecast = forecastFor(reading)
  const found: Insight[] = []

  const daysLeft = Math.max(totalDays - elapsedDays, 0)
  const remaining = budget.total - budget.spent
  const categoryHref = (id: string) => `/transactions?category=${id}&period=${periodStart}`

  // Nothing here asks for a budget. The headline already does, in the largest
  // type on the page, and being asked twice on one screen reads as nagging
  // rather than as two findings.

  if (budget.exists && remaining < 0) {
    found.push({
      key: 'over-budget',
      tone: 'alert',
      weight: 100,
      headline: `Over the budget by ${moneyWhole(-remaining)}`,
      detail: partial
        ? `${moneyWhole(budget.spent)} spent of ${moneyWhole(budget.total)}, with ${plural(daysLeft, 'day')} still to go.`
        : `${moneyWhole(budget.spent)} spent of ${moneyWhole(budget.total)}.`,
      href: '/budget',
    })
  }

  // Inside the limit today and heading past it. The only warning on this page
  // that arrives while there is still a period left in which to act on it.
  if (budget.exists && partial && remaining >= 0 && forecast.budget !== null && forecast.budget > budget.total) {
    found.push({
      key: 'pace-over',
      tone: 'warn',
      weight: 90,
      headline: `On this pace it ends ${moneyWhole(forecast.budget - budget.total)} over`,
      detail: `Inside the limit today, but ${moneyWhole(budget.spent)} by day ${elapsedDays} lands around ${moneyWhole(forecast.budget)} against a ${moneyWhole(budget.total)} budget.`,
      href: '/budget',
    })
  }

  const overspent = budget.budgeted
    .filter((line) => overshoot(line) > 0)
    .sort((a, b) => overshoot(b) - overshoot(a))

  for (const [index, line] of overspent.slice(0, 2).entries()) {
    found.push({
      key: `over-${line.categoryId}`,
      tone: 'alert',
      weight: 80 - index,
      headline: `${line.category} is ${moneyWhole(overshoot(line))} past its limit`,
      detail: `${moneyWhole(line.spent)} against ${moneyWhole(line.budget ?? 0)}${
        partial ? `, with ${plural(daysLeft, 'day')} left` : ''
      }.`,
      href: categoryHref(line.categoryId),
    })
  }

  // Not counted anywhere above: without a category it is neither living costs
  // nor an exclusion, so it is missing from the totals rather than misfiled
  // inside them.
  if (sieve.unclassified >= 50 && sieve.unclassified > sieve.living * 0.01) {
    found.push({
      key: 'unclassified',
      tone: 'warn',
      weight: 75,
      headline: `${moneyWhole(sieve.unclassified)} has not been categorised`,
      detail:
        'It left the account without landing in any category, so it is missing from the figures on this page rather than filed under the wrong one.',
      href: '/transactions?unmatched=1',
    })
  }

  const ahead = partial
    ? budget.budgeted
        .filter(
          (line) =>
            overshoot(line) <= 0 &&
            line.spent > line.expectedByNow * AHEAD_RATIO &&
            line.spent - line.expectedByNow >= AHEAD_FLOOR,
        )
        .sort((a, b) => b.spent - b.expectedByNow - (a.spent - a.expectedByNow))
    : []

  for (const [index, line] of ahead.slice(0, 2).entries()) {
    found.push({
      key: `ahead-${line.categoryId}`,
      tone: 'warn',
      weight: 65 - index,
      headline: `${line.category} is running ahead of its budget`,
      detail: `${moneyWhole(line.spent)} by day ${elapsedDays}, against the ${moneyWhole(line.expectedByNow)} its ${moneyWhole(line.budget ?? 0)} limit allows by now.`,
      href: categoryHref(line.categoryId),
    })
  }

  // A category with no limit still has a history, and this is the only place
  // one gets measured against it. The budget page lists them; it cannot say
  // which of them is behaving oddly.
  const unusual = budget.unbudgeted
    .filter(
      (line) =>
        usualByNow(line) > 0 &&
        line.spent > usualByNow(line) * UNUSUAL_RATIO &&
        line.spent - usualByNow(line) >= UNUSUAL_FLOOR,
    )
    .sort((a, b) => b.spent - usualByNow(b) - (a.spent - usualByNow(a)))

  const worst = unusual[0]
  if (worst) {
    found.push({
      key: `unusual-${worst.categoryId}`,
      tone: 'warn',
      weight: 60,
      headline: `${worst.category} is well above its usual, with no limit set`,
      detail: partial
        ? `${moneyWhole(worst.spent)} by day ${elapsedDays}, against the ${moneyWhole(usualByNow(worst))} it normally reaches by now.`
        : `${moneyWhole(worst.spent)} against a usual ${moneyWhole(usualByNow(worst))} per period.`,
      href: categoryHref(worst.categoryId),
    })
  }

  if (
    budget.exists &&
    budget.unbudgetedSpent >= 100 &&
    budget.unbudgetedSpent > budget.total * 0.05
  ) {
    found.push({
      key: 'unbudgeted',
      tone: 'neutral',
      weight: 50,
      headline: `${moneyWhole(budget.unbudgetedSpent)} sits outside the budget`,
      detail: `${plural(budget.unbudgeted.length, 'category', 'categories')} with no limit set. A budget that covers most of the spending and none of the surprises is the usual way one turns out to be wrong.`,
      href: '/budget',
    })
  }

  // Large is not the same as remarkable. The mortgage interest is reliably the
  // biggest line in the ledger and reliably the least interesting, so an item
  // also has to cost more on its own than its whole category usually costs in a
  // period before it is worth pointing at.
  const routine = biggest?.categoryId
    ? (budget.lines.find((line) => line.categoryId === biggest.categoryId)?.averagePerPeriod ?? 0)
    : 0

  if (
    biggest &&
    sieve.living > 0 &&
    biggest.amount >= sieve.living * DOMINANT_SHARE &&
    biggest.amount > routine
  ) {
    found.push({
      key: 'biggest',
      tone: 'neutral',
      weight: 40,
      headline: `One purchase is ${Math.round((biggest.amount / sieve.living) * 100)}% of the period`,
      detail: `${moneyWhole(biggest.amount)} at ${biggest.name} on ${shortDate(biggest.date)}${
        biggest.category ? `, more than ${biggest.category} usually costs in a whole period` : ''
      }.`,
      href: '/spending#large',
    })
  }

  // Good news, but only the kind that carries its own evidence. "All good" on
  // its own is the sort of reassurance that stops being read.
  if (
    budget.exists &&
    partial &&
    overspent.length === 0 &&
    ahead.length === 0 &&
    (forecast.budget === null || forecast.budget <= budget.total)
  ) {
    found.push({
      key: 'clean',
      tone: 'good',
      weight: 20,
      headline: 'Nothing is running over',
      detail: `${moneyWhole(budget.spent)} spent by day ${elapsedDays}, against the ${moneyWhole(budget.expectedByNow)} the budget allows by now. Every category is inside its limit and on its usual pace.`,
    })
  }

  return found.sort((a, b) => b.weight - a.weight).slice(0, MAX_INSIGHTS)
}
