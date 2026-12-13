// Server-only. Imported exclusively from server components and server actions;
// nothing here may be pulled into a client bundle.
import { db } from './db.ts'
import type { ExclusionReason } from './rules-file.ts'
import type { BillSeries } from './upcoming.ts'

const num = (value: unknown): number => Number(value ?? 0)

export type Settings = {
  statementStartDay: number
  largePurchaseThreshold: number
  /**
   * The zone the app's calendar runs on. Read by `app_today()` in SQL, which is
   * what every query asking "what day is it" goes through; mirrored in
   * TypeScript by NZ_TIME_ZONE in lib/time.ts.
   */
  timezone: string
}

export async function getSettings(): Promise<Settings> {
  const [row] = await db<
    { statement_start_day: number; large_purchase_threshold: string; timezone: string }[]
  >`select statement_start_day, large_purchase_threshold, timezone from settings limit 1`

  return {
    statementStartDay: row?.statement_start_day ?? 16,
    largePurchaseThreshold: num(row?.large_purchase_threshold ?? 500),
    timezone: row?.timezone ?? 'Pacific/Auckland',
  }
}

export type Period = {
  start: string
  end: string
  /** The period containing today. Exists whether or not anything has happened in it yet. */
  isCurrent: boolean
  isComplete: boolean
  /** Days into the period, 1-based. Equals totalDays once the period has closed. */
  elapsedDays: number
  totalDays: number
  hasData: boolean
}

/**
 * Every period, newest first, including the one we are living in.
 *
 * The current period is included even when it holds nothing yet. Deriving the
 * list purely from transactions means that on the 16th — the first day of a new
 * statement period — the newest period on offer is the one that just closed,
 * and the dashboard quietly answers a question about last month.
 */
export async function getPeriods(): Promise<Period[]> {
  const rows = await db<
    {
      period_start: Date
      period_end: Date
      is_current: boolean
      elapsed_days: number
      total_days: number
      has_data: boolean
    }[]
  >`
    with settings_row as (select statement_start_day from settings limit 1),
    current_period as (
      select statement_period_start(app_today(), statement_start_day) as period_start
      from settings_row
    ),
    all_periods as (
      select distinct period_start from transactions
      union
      select period_start from current_period
    )
    select
      p.period_start,
      statement_period_end(p.period_start)                            as period_end,
      (p.period_start = (select period_start from current_period))    as is_current,
      (app_today() - p.period_start + 1)                              as elapsed_days,
      (statement_period_end(p.period_start) - p.period_start + 1)     as total_days,
      exists (select 1 from transactions t where t.period_start = p.period_start) as has_data
    from all_periods p
    order by p.period_start desc
  `

  return rows.map((row) => {
    const totalDays = Number(row.total_days)
    return {
      start: row.period_start.toISOString().slice(0, 10),
      end: row.period_end.toISOString().slice(0, 10),
      isCurrent: row.is_current,
      isComplete: !row.is_current && Number(row.elapsed_days) > totalDays,
      elapsedDays: Math.min(Math.max(Number(row.elapsed_days), 0), totalDays),
      totalDays,
      hasData: row.has_data,
    }
  })
}

/**
 * One flow's history, at the same point in the period and over whole periods.
 *
 * The two are always taken from the same window of prior periods, because the
 * ratio between them is the share of a typical period that has landed by now,
 * and drawing them from different windows would make that ratio quietly wrong.
 */
export type PaceAverage = {
  /** The flow by this same day of the period, averaged over prior periods. */
  toDate: number
  /** The same flow over whole prior periods. */
  whole: number
}

export type FlowPace = {
  /** How many prior periods the averages are taken over. Zero on a fresh ledger. */
  periods: number
  spent: PaceAverage
  earned: PaceAverage
  putAway: PaceAverage
}

/**
 * What money in, money spent and money put away looked like by this same day of
 * the period, averaged over the periods before it.
 *
 * Comparing a part-finished period against whole-period averages is the trap
 * this whole app exists to avoid: on day three it would report spending down
 * 90% and mean nothing. Pro-rating the average linearly is no better, because
 * rent, rates and subscriptions cluster rather than spreading evenly. The only
 * honest comparison is like-for-like against the same point in prior periods.
 *
 * Income needs this more than spending does, not less. Pay arrives in one or
 * two lumps near the end of a period, so on day twenty "earned" is not a small
 * number - it is a number that has not happened yet, and only the same day of
 * previous periods can tell the two apart.
 */
export async function getFlowPace(periodStart: string, elapsedDays: number): Promise<FlowPace> {
  const cutoff = Math.max(elapsedDays - 1, 0)

  const [row] = await db<Record<string, string>[]>`
    with prior as (
      select distinct period_start from transactions
      where period_start < ${periodStart}
      order by period_start desc
      limit 12
    ),
    by_period as (
      select
        p.period_start,
        coalesce(sum(-t.amount) filter (
          where t.counts_as_spend and t.date <= p.period_start + ${cutoff}::integer), 0) as spent_to_date,
        coalesce(sum(-t.amount) filter (where t.counts_as_spend), 0)                     as spent_whole,
        coalesce(sum(t.amount)  filter (
          where t.counts_as_income and t.date <= p.period_start + ${cutoff}::integer), 0) as earned_to_date,
        coalesce(sum(t.amount)  filter (where t.counts_as_income), 0)                     as earned_whole,
        coalesce(sum(-t.amount) filter (
          where t.exclusion_reason is null and t.category_kind = 'expense' and not t.is_consumption
            and t.date <= p.period_start + ${cutoff}::integer), 0)                        as put_away_to_date,
        coalesce(sum(-t.amount) filter (
          where t.exclusion_reason is null and t.category_kind = 'expense' and not t.is_consumption), 0)
                                                                                          as put_away_whole
      from prior p
      left join transactions t on t.period_start = p.period_start
      group by p.period_start
    )
    select
      count(*)::int                        as periods,
      coalesce(avg(spent_to_date), 0)      as spent_to_date,
      coalesce(avg(spent_whole), 0)        as spent_whole,
      coalesce(avg(earned_to_date), 0)     as earned_to_date,
      coalesce(avg(earned_whole), 0)       as earned_whole,
      coalesce(avg(put_away_to_date), 0)   as put_away_to_date,
      coalesce(avg(put_away_whole), 0)     as put_away_whole
    from by_period
  `

  return {
    periods: Number(row?.periods ?? 0),
    spent: { toDate: num(row?.spent_to_date), whole: num(row?.spent_whole) },
    earned: { toDate: num(row?.earned_to_date), whole: num(row?.earned_whole) },
    putAway: { toDate: num(row?.put_away_to_date), whole: num(row?.put_away_whole) },
  }
}

// ---------------------------------------------------------------------------
// The period, day by day
// ---------------------------------------------------------------------------

export type Day = {
  date: string
  /** 1-based day of the period. */
  day: number
  spent: number
  /** Saturday or Sunday, which is where most discretionary spending lands. */
  isWeekend: boolean
  /** Still to come. Its figure is zero because nothing has happened, not because nothing was spent. */
  isFuture: boolean
}

/**
 * Every day of the period with what was spent on it, including the days nothing
 * happened and the days that have not arrived.
 *
 * A running total answers "how much" and hides "when". The days themselves are
 * what a period is made of, and one $900 Saturday reads completely differently
 * from thirty even days that add to the same figure - which is the difference
 * between a period that is over budget and a period that had a wedding in it.
 */
export async function getDays(periodStart: string): Promise<Day[]> {
  const rows = await db<
    { date: Date; day: number; spent: string; is_weekend: boolean; is_future: boolean }[]
  >`
    select
      d.date::date                                          as date,
      (d.date::date - ${periodStart}::date + 1)             as day,
      coalesce(sum(-t.amount) filter (where t.counts_as_spend), 0) as spent,
      extract(isodow from d.date) >= 6                      as is_weekend,
      d.date::date > app_today()                            as is_future
    from generate_series(
      ${periodStart}::date,
      statement_period_end(${periodStart}::date),
      interval '1 day'
    ) as d(date)
    left join transactions t
      on t.date = d.date::date and t.period_start = ${periodStart}
    group by d.date
    order by d.date
  `

  return rows.map((row) => ({
    date: row.date.toISOString().slice(0, 10),
    day: Number(row.day),
    spent: num(row.spent),
    isWeekend: row.is_weekend,
    isFuture: row.is_future,
  }))
}

// ---------------------------------------------------------------------------
// The sieve
// ---------------------------------------------------------------------------

export type SieveBand = {
  key: 'passthrough' | 'card_payment' | 'internal_transfer' | 'unidentified' | 'non_consumption' | 'living'
  label: string
  because: string
  amount: number
}

export type Sieve = {
  bands: SieveBand[]
  totalOut: number
  living: number
  income: number
  passthroughRetained: number
  unclassified: number
}

/**
 * Decomposes everything that left the account in a period. The bands are a true
 * partition — they sum to totalOut exactly — so the headline living-costs
 * figure is always visibly the remainder of a subtraction rather than a number
 * that arrived from somewhere unexplained.
 */
export async function getSieve(periodStart: string): Promise<Sieve> {
  const [row] = await db<Record<string, string>[]>`
    select
      coalesce(sum(-amount) filter (where exclusion_reason = 'passthrough'        and amount < 0), 0) as passthrough,
      coalesce(sum(-amount) filter (where exclusion_reason = 'card_payment'       and amount < 0), 0) as card_payment,
      coalesce(sum(-amount) filter (where exclusion_reason = 'internal_transfer'  and amount < 0), 0) as internal_transfer,
      coalesce(sum(-amount) filter (where exclusion_reason = 'unidentified'       and amount < 0), 0) as unidentified,
      coalesce(sum(-amount) filter (where exclusion_reason is null
                                     and category_kind = 'expense'
                                     and not is_consumption), 0)                                     as non_consumption,
      coalesce(sum(-amount) filter (where counts_as_spend), 0)                                       as living,
      coalesce(sum(amount)  filter (where counts_as_income), 0)                                      as income,
      coalesce(sum(amount)  filter (where exclusion_reason = 'passthrough'), 0)                      as passthrough_retained,
      coalesce(sum(-amount) filter (where classified_by = 'unmatched' and amount < 0), 0)            as unclassified
    from transactions where period_start = ${periodStart}
  `

  const bands: SieveBand[] = [
    {
      key: 'passthrough',
      label: 'Passed through to Hnry',
      because: 'Gross pay that was never mine. Only the retained difference counts as income.',
      amount: num(row?.passthrough),
    },
    {
      key: 'card_payment',
      label: 'Card and mortgage payments',
      because:
        'Settlements, not costs. The purchases and the mortgage interest they pay off are already counted below.',
      amount: num(row?.card_payment),
    },
    {
      key: 'internal_transfer',
      label: 'Between my own accounts',
      because: 'Moved, not spent.',
      amount: num(row?.internal_transfer),
    },
    {
      key: 'unidentified',
      label: 'Unidentified',
      because: 'The descriptor carries nothing to categorise on.',
      amount: num(row?.unidentified),
    },
    {
      key: 'non_consumption',
      label: 'Investing and transfers',
      because: 'Real outflows, but saving rather than spending. Counted separately, never hidden.',
      amount: num(row?.non_consumption),
    },
    {
      key: 'living',
      label: 'Living costs',
      because: 'What I actually spent.',
      amount: num(row?.living),
    },
  ]

  return {
    bands,
    totalOut: bands.reduce((sum, band) => sum + band.amount, 0),
    living: num(row?.living),
    income: num(row?.income),
    passthroughRetained: num(row?.passthrough_retained),
    unclassified: num(row?.unclassified),
  }
}

// ---------------------------------------------------------------------------
// Trend
// ---------------------------------------------------------------------------

export type TrendPoint = {
  periodStart: string
  periodEnd: string
  living: number
  nonConsumption: number
  income: number
}

export async function getTrend(limit = 13): Promise<TrendPoint[]> {
  const rows = await db<
    { period_start: Date; period_end: Date; living: string; non_consumption: string; income: string }[]
  >`
    select period_start, period_end,
      coalesce(sum(-amount) filter (where counts_as_spend), 0) as living,
      coalesce(sum(-amount) filter (where exclusion_reason is null
                                     and category_kind = 'expense'
                                     and not is_consumption), 0) as non_consumption,
      coalesce(sum(amount)  filter (where counts_as_income), 0) as income
    from transactions
    group by period_start, period_end
    order by period_start desc
    limit ${limit}
  `

  return rows
    .map((row) => ({
      periodStart: row.period_start.toISOString().slice(0, 10),
      periodEnd: row.period_end.toISOString().slice(0, 10),
      living: num(row.living),
      nonConsumption: num(row.non_consumption),
      income: num(row.income),
    }))
    .reverse()
}

// ---------------------------------------------------------------------------
// Categories
// ---------------------------------------------------------------------------

export type CategoryTotal = {
  categoryId: string | null
  category: string
  kind: 'expense' | 'income'
  isConsumption: boolean
  amount: number
  count: number
  averagePerPeriod: number
}

export async function getCategoryTotals(periodStart: string | null): Promise<CategoryTotal[]> {
  const rows = await db<
    {
      category_id: string | null
      category: string | null
      category_kind: 'expense' | 'income' | null
      is_consumption: boolean
      amount: string
      count: string
      average_per_period: string
    }[]
  >`
    with periods as (
      select count(distinct period_start)::numeric as n from transactions
    ),
    totals as (
      select category_id, category, category_kind, is_consumption,
             sum(-amount) as amount, count(*) as count
      from transactions
      where exclusion_reason is null and category_kind = 'expense'
        ${periodStart ? db`and period_start = ${periodStart}` : db``}
      group by 1, 2, 3, 4
    ),
    lifetime as (
      select category_id, sum(-amount) / nullif((select n from periods), 0) as average_per_period
      from transactions
      where exclusion_reason is null and category_kind = 'expense'
      group by 1
    )
    select t.*, coalesce(l.average_per_period, 0) as average_per_period
    from totals t left join lifetime l on l.category_id = t.category_id
    order by t.amount desc
  `

  return rows.map((row) => ({
    categoryId: row.category_id,
    category: row.category ?? 'Uncategorised',
    kind: row.category_kind ?? 'expense',
    isConsumption: row.is_consumption,
    amount: num(row.amount),
    count: Number(row.count),
    averagePerPeriod: num(row.average_per_period),
  }))
}

export async function getCategories(): Promise<
  { id: string; name: string; kind: 'expense' | 'income'; isConsumption: boolean }[]
> {
  const rows = await db<
    { id: string; name: string; kind: 'expense' | 'income'; is_consumption: boolean }[]
  >`select id, name, kind, is_consumption from categories order by kind, sort_order`

  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    kind: row.kind,
    isConsumption: row.is_consumption,
  }))
}

// ---------------------------------------------------------------------------
// Budget
// ---------------------------------------------------------------------------

/**
 * How many prior periods the suggested amount averages over.
 *
 * Lifetime, as the categories page uses, is the right window for "is this
 * normal for me". It is the wrong one for "what should I aim for next month",
 * where a figure from two years ago is noise. Six periods is half a year: long
 * enough to absorb a quarterly bill, short enough to reflect what life costs
 * now.
 */
const AVERAGE_PERIODS = 6

export type BudgetLine = {
  categoryId: string
  category: string
  isConsumption: boolean
  /** null means not budgeted: either never set, or explicitly switched off. */
  budget: number | null
  spent: number
  count: number
  /** Average spend per period over the periods before this one. The suggestion. */
  averagePerPeriod: number
  /**
   * The share of a typical period's spend on this category that has landed by
   * this day, from its own history. 1 once the period has run its course.
   *
   * Exposed rather than kept inside `expectedByNow` because a category with no
   * limit set still has a history, and this is what lets one be measured
   * against it: `averagePerPeriod * shapeToDate` is where it usually stands by
   * now, whether or not anybody budgeted for it.
   */
  shapeToDate: number
  /**
   * What the budget would allow by this point in the period, shaped by how this
   * category has actually landed in past periods rather than pro-rated by day.
   * Equals the budget once the period has run its course.
   */
  expectedByNow: number
}

export type Budget = {
  /** Every expense category, budgeted or not, in the order the editor lists them. */
  lines: BudgetLine[]
  budgeted: BudgetLine[]
  /** Spent against, but never budgeted for. The gap between a budget and a plan. */
  unbudgeted: BudgetLine[]
  total: number
  spent: number
  unbudgetedSpent: number
  expectedByNow: number
  exists: boolean
}

/**
 * A period's budget beside what it actually cost.
 *
 * `elapsedDays` and `totalDays` come from the period itself; pass the full
 * length for a period that has closed. Expected-to-date is deliberately not a
 * straight-line pro-rate of the limit: rent lands on day one and the power bill
 * on day twenty, so a linear budget line reports every fixed cost as a blowout
 * for the first half of the period and then quietly recovers. Instead each
 * category is shaped by its own history — the share of a typical period's spend
 * that has landed by this day — and only falls back to straight-line when there
 * is no history to shape it with.
 */
export async function getBudget(
  periodStart: string,
  elapsedDays: number,
  totalDays: number,
): Promise<Budget> {
  const rows = await db<
    {
      category_id: string
      category: string
      is_consumption: boolean
      budget: string | null
      spent: string
      tx_count: string
      average_per_period: string
      shape_to_day: string
      shape_whole: string
    }[]
  >`
    with recent as (
      select distinct period_start from transactions
      where period_start < ${periodStart}
      order by period_start desc
      limit ${AVERAGE_PERIODS}
    ),
    history as (
      select
        t.category_id,
        sum(-t.amount) / nullif((select count(*) from recent), 0) as average_per_period,
        coalesce(sum(-t.amount) filter (
          where t.date <= r.period_start + ${Math.max(elapsedDays - 1, 0)}::integer), 0) as shape_to_day,
        sum(-t.amount) as shape_whole
      from recent r
      join transactions t on t.period_start = r.period_start
      where t.exclusion_reason is null and t.category_kind = 'expense'
      group by t.category_id
    ),
    actual as (
      select category_id, sum(-amount) as spent, count(*) as tx_count
      from transactions
      where period_start = ${periodStart}
        and exclusion_reason is null and category_kind = 'expense'
      group by category_id
    )
    select
      c.id                                as category_id,
      c.name                              as category,
      c.is_consumption,
      b.amount                            as budget,
      coalesce(a.spent, 0)                as spent,
      coalesce(a.tx_count, 0)             as tx_count,
      coalesce(h.average_per_period, 0)   as average_per_period,
      coalesce(h.shape_to_day, 0)         as shape_to_day,
      coalesce(h.shape_whole, 0)          as shape_whole
    from categories c
    left join budget_for_period(${periodStart}) b on b.category_id = c.id
    left join actual  a on a.category_id = c.id
    left join history h on h.category_id = c.id
    where c.kind = 'expense'
    order by c.sort_order, c.name
  `

  const straightLine = totalDays > 0 ? Math.min(elapsedDays / totalDays, 1) : 1

  const lines: BudgetLine[] = rows.map((row) => {
    const budget = row.budget === null ? null : num(row.budget)
    const whole = num(row.shape_whole)
    // Refunds can push a part-period total above the whole or below zero, so
    // the share is clamped rather than trusted.
    const share = whole > 0 ? Math.min(Math.max(num(row.shape_to_day) / whole, 0), 1) : straightLine

    return {
      categoryId: row.category_id,
      category: row.category,
      isConsumption: row.is_consumption,
      budget,
      spent: num(row.spent),
      count: Number(row.tx_count),
      averagePerPeriod: num(row.average_per_period),
      shapeToDate: share,
      expectedByNow: budget === null ? 0 : budget * share,
    }
  })

  const budgeted = lines.filter((line) => line.budget !== null)
  const unbudgeted = lines.filter((line) => line.budget === null && line.spent > 0)

  return {
    lines,
    budgeted,
    unbudgeted,
    total: budgeted.reduce((sum, line) => sum + (line.budget ?? 0), 0),
    spent: budgeted.reduce((sum, line) => sum + line.spent, 0),
    unbudgetedSpent: unbudgeted.reduce((sum, line) => sum + line.spent, 0),
    expectedByNow: budgeted.reduce((sum, line) => sum + line.expectedByNow, 0),
    exists: budgeted.length > 0,
  }
}

// ---------------------------------------------------------------------------
// Transactions
// ---------------------------------------------------------------------------

export type TransactionRow = {
  id: string
  date: string
  description: string
  merchant: string | null
  amount: number
  account: string
  category: string | null
  categoryId: string | null
  exclusionReason: ExclusionReason | null
  classifiedBy: 'rule' | 'override' | 'unmatched'
  isRecurring: boolean
  countsAsSpend: boolean
}

export type TransactionFilters = {
  periodStart?: string | null
  categoryId?: string | null
  search?: string | null
  minAmount?: number | null
  onlyUnmatched?: boolean
  limit?: number
}

export async function getTransactions(filters: TransactionFilters = {}): Promise<TransactionRow[]> {
  const { periodStart, categoryId, search, minAmount, onlyUnmatched, limit = 300 } = filters

  const rows = await db<
    {
      id: string
      date: Date
      description: string
      merchant_display_name: string | null
      amount: string
      account_name: string
      category: string | null
      category_id: string | null
      exclusion_reason: ExclusionReason | null
      classified_by: 'rule' | 'override' | 'unmatched'
      is_recurring: boolean
      counts_as_spend: boolean
    }[]
  >`
    select id, date, description, merchant_display_name, amount, account_name,
           category, category_id, exclusion_reason, classified_by, is_recurring, counts_as_spend
    from transactions
    where true
      ${periodStart ? db`and period_start = ${periodStart}` : db``}
      ${categoryId ? db`and category_id = ${categoryId}` : db``}
      ${search ? db`and (description ilike ${'%' + search + '%'} or merchant_display_name ilike ${'%' + search + '%'})` : db``}
      ${minAmount ? db`and abs(amount) >= ${minAmount}` : db``}
      ${onlyUnmatched ? db`and classified_by = 'unmatched'` : db``}
    order by date desc, id
    limit ${limit}
  `

  return rows.map((row) => ({
    id: row.id,
    date: row.date.toISOString().slice(0, 10),
    description: row.description,
    merchant: row.merchant_display_name,
    amount: num(row.amount),
    account: row.account_name,
    category: row.category,
    categoryId: row.category_id,
    exclusionReason: row.exclusion_reason,
    classifiedBy: row.classified_by,
    isRecurring: row.is_recurring,
    countsAsSpend: row.counts_as_spend,
  }))
}

export type DeletedTransactionRow = {
  id: string
  date: string
  description: string
  amount: number
  account: string
  deletedAt: string
}

/**
 * Rows a human has removed by hand, most recently deleted first.
 *
 * Read from the raw table rather than the `transactions` view, which is the
 * one place that hides them - this is the page for putting one back, so it
 * needs to see them. Only the facts the raw row carries: a deleted row is out
 * of the classification pipeline and has no effective category worth showing.
 */
export async function getDeletedTransactions(limit = 200): Promise<DeletedTransactionRow[]> {
  const rows = await db<
    {
      id: string
      date: Date
      description: string
      amount: string
      account_name: string
      deleted_at: Date
    }[]
  >`
    select r.id, r.date, r.description, r.amount, a.name as account_name, d.deleted_at
    from deleted_transactions d
    join transactions_raw r on r.id = d.transaction_id
    join accounts a         on a.id = r.account_id
    order by d.deleted_at desc, r.date desc, r.id
    limit ${limit}
  `

  return rows.map((row) => ({
    id: row.id,
    date: row.date.toISOString().slice(0, 10),
    description: row.description,
    amount: num(row.amount),
    account: row.account_name,
    deletedAt: row.deleted_at.toISOString(),
  }))
}

export type BiggestPurchase = {
  /** Positive: the size of the outflow, not the signed amount. */
  amount: number
  /** The merchant where there is one, falling back to the raw descriptor. */
  name: string
  date: string
  category: string | null
  categoryId: string | null
}

/**
 * The single largest one-off living cost in a period, or null if there were
 * none.
 *
 * Its own query rather than the first row of `getTransactions`, which orders by
 * date: the biggest item in a period is rarely the most recent one, and a
 * period is often explained by one purchase rather than by a trend.
 *
 * Recurring charges are excluded. The mortgage interest is reliably the largest
 * line in the ledger and reliably the least interesting — pointing at it every
 * period would be a fact, and useless. What earns a sentence is the thing that
 * was not going to happen anyway.
 */
export async function getBiggestPurchase(periodStart: string): Promise<BiggestPurchase | null> {
  const [row] = await db<
    {
      date: Date
      description: string
      merchant_display_name: string | null
      amount: string
      category: string | null
      category_id: string | null
    }[]
  >`
    select date, description, merchant_display_name, amount, category, category_id
    from transactions
    where period_start = ${periodStart}
      and counts_as_spend and amount < 0 and not is_recurring
    order by amount asc
    limit 1
  `

  if (!row) return null

  return {
    amount: Math.abs(num(row.amount)),
    name: row.merchant_display_name ?? row.description,
    date: row.date.toISOString().slice(0, 10),
    category: row.category,
    categoryId: row.category_id,
  }
}

// ---------------------------------------------------------------------------
// Recurring
// ---------------------------------------------------------------------------

export type RecurringRow = {
  merchant: string
  category: string | null
  isConsumption: boolean
  cadenceDays: number
  chargeCount: number
  averageAmount: number
  lastCharged: string
  daysSinceLast: number
  possiblyCancelled: boolean
  isPayg: boolean
  monthlyEquivalent: number
}

export async function getRecurring(): Promise<RecurringRow[]> {
  const rows = await db<
    {
      merchant: string
      category: string | null
      is_consumption: boolean
      cadence_days: number
      charge_count: string
      average_amount: string
      last_charged: Date
      days_since_last: string
      is_payg: boolean
    }[]
  >`
    select
      merchant_display_name as merchant,
      max(category)         as category,
      bool_and(is_consumption) as is_consumption,
      max(recurrence_days)  as cadence_days,
      count(*)              as charge_count,
      avg(-amount)          as average_amount,
      max(date)             as last_charged,
      (app_today() - max(date)) as days_since_last,
      bool_or(is_payg)      as is_payg
    from transactions
    where is_recurring
    group by merchant_display_name
    order by avg(-amount) * (30.0 / nullif(max(recurrence_days), 0)) desc
  `

  return rows.map((row) => {
    const cadenceDays = Number(row.cadence_days) || 30
    const daysSinceLast = Number(row.days_since_last)
    const averageAmount = num(row.average_amount)

    return {
      merchant: row.merchant,
      category: row.category,
      isConsumption: row.is_consumption,
      cadenceDays,
      chargeCount: Number(row.charge_count),
      averageAmount,
      lastCharged: row.last_charged.toISOString().slice(0, 10),
      daysSinceLast,
      // Overdue by more than twice its own rhythm. PAYG merchants are exempt:
      // they charge on a cycle-ish rhythm but stopping is not a cancellation.
      possiblyCancelled: !row.is_payg && daysSinceLast > cadenceDays * 2,
      isPayg: row.is_payg,
      monthlyEquivalent: (averageAmount * 30) / cadenceDays,
    }
  })
}

/**
 * Every recurring charge with its last few dates and amounts, for projecting
 * forward. See lib/upcoming.ts.
 *
 * Split by account as well as by merchant, unlike the recurring page. Three
 * mortgages charging "Loan interest" on three loan accounts are one line on
 * that page and three bills here: each has its own last charge, and projecting
 * from whichever of them happened to post most recently would lose the other
 * two.
 */
export async function getBillSeries(): Promise<BillSeries[]> {
  const rows = await db<
    {
      merchant: string
      category_id: string | null
      category: string | null
      is_consumption: boolean
      cadence_days: number
      is_payg: boolean
      recent_dates: Date[]
      recent_amounts: string[]
    }[]
  >`
    select
      merchant_display_name                                  as merchant,
      (array_agg(category_id order by date desc))[1]         as category_id,
      (array_agg(category order by date desc))[1]            as category,
      bool_and(is_consumption)                               as is_consumption,
      max(recurrence_days)                                   as cadence_days,
      bool_or(is_payg)                                       as is_payg,
      (array_agg(date order by date desc))[1:3]              as recent_dates,
      (array_agg(-amount order by date desc))[1:3]           as recent_amounts
    from transactions
    where is_recurring and amount < 0
    group by merchant_display_name, account_id
  `

  return rows.map((row) => ({
    merchant: row.merchant,
    categoryId: row.category_id,
    category: row.category,
    isConsumption: row.is_consumption,
    cadenceDays: Number(row.cadence_days) || 30,
    isPayg: row.is_payg,
    recentDates: row.recent_dates.map((date) =>
      (date instanceof Date ? date.toISOString() : String(date)).slice(0, 10),
    ),
    recentAmounts: row.recent_amounts.map(num),
  }))
}

// ---------------------------------------------------------------------------
// Large purchases
// ---------------------------------------------------------------------------

export type LargePurchaseSummary = {
  rows: TransactionRow[]
  total: number
  shareOfLiving: number
}

export async function getLargePurchases(
  threshold: number,
  periodStart: string | null,
): Promise<LargePurchaseSummary> {
  const rows = await getTransactions({ periodStart, minAmount: threshold, limit: 500 })
  const purchases = rows.filter((row) => row.countsAsSpend && row.amount < 0)
  const total = purchases.reduce((sum, row) => sum + Math.abs(row.amount), 0)

  const [totals] = await db<{ living: string }[]>`
    select coalesce(sum(-amount) filter (where counts_as_spend), 0) as living
    from transactions
    where true ${periodStart ? db`and period_start = ${periodStart}` : db``}
  `

  const living = num(totals?.living)

  return { rows: purchases, total, shareOfLiving: living > 0 ? total / living : 0 }
}

// ---------------------------------------------------------------------------
// Health
// ---------------------------------------------------------------------------

export type StaleAccount = {
  name: string
  source: 'akahu' | 'csv'
  daysSinceTransaction: number | null
  daysSinceSync: number | null
}

export type AccountRow = {
  id: string
  name: string
  institution: string | null
  source: 'akahu' | 'csv'
  balance: number | null
  oldestTransaction: string | null
  latestTransaction: string | null
  daysSinceTransaction: number | null
  daysSinceSync: number | null
  transactionCount: number
  staleAfterDays: number
  isStale: boolean
}

export async function getAccounts(): Promise<AccountRow[]> {
  const rows = await db<
    {
      id: string
      name: string
      institution: string | null
      source: 'akahu' | 'csv'
      current_balance: string | null
      oldest_transaction_date: Date | null
      latest_transaction: Date | null
      days_since_transaction: number | null
      days_since_sync: number | null
      transaction_count: string
      stale_after_days: number
      is_stale: boolean
    }[]
  >`select * from account_health order by source, institution nulls last, name`

  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    institution: row.institution,
    source: row.source,
    balance: row.current_balance === null ? null : num(row.current_balance),
    oldestTransaction: row.oldest_transaction_date?.toISOString().slice(0, 10) ?? null,
    latestTransaction: row.latest_transaction?.toISOString().slice(0, 10) ?? null,
    daysSinceTransaction: row.days_since_transaction,
    daysSinceSync: row.days_since_sync,
    transactionCount: Number(row.transaction_count),
    staleAfterDays: row.stale_after_days,
    isStale: row.is_stale,
  }))
}

export type ClosedAccount = {
  id: string
  name: string
  institution: string | null
  transactionCount: number
  latestTransaction: string | null
}

/**
 * Accounts closed by hand. account_health leaves them out, which is the point
 * of closing one, so they are listed separately to be reopened.
 */
export async function getClosedAccounts(): Promise<ClosedAccount[]> {
  const rows = await db<
    {
      id: string
      name: string
      institution: string | null
      transaction_count: string
      latest_transaction: Date | null
    }[]
  >`
    select a.id, a.name, a.institution, count(r.id) as transaction_count, max(r.date) as latest_transaction
    from accounts a
    left join transactions_raw r on r.account_id = a.id
    where not a.is_active
    group by a.id, a.name, a.institution
    order by a.name
  `

  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    institution: row.institution,
    transactionCount: Number(row.transaction_count),
    latestTransaction: row.latest_transaction?.toISOString().slice(0, 10) ?? null,
  }))
}

export type SyncRun = {
  trigger: string
  status: string
  startedAt: string
  transactionsNew: number
  uncategorised: number | null
  error: string | null
}

export async function getRecentSyncs(limit = 5): Promise<SyncRun[]> {
  const rows = await db<
    {
      trigger: string
      status: string
      started_at: Date
      transactions_new: number
      uncategorised_count: number | null
      error: string | null
    }[]
  >`
    select trigger, status, started_at, transactions_new, uncategorised_count, error
    from sync_runs order by started_at desc limit ${limit}
  `

  return rows.map((row) => ({
    trigger: row.trigger,
    status: row.status,
    startedAt: row.started_at.toISOString(),
    transactionsNew: row.transactions_new,
    uncategorised: row.uncategorised_count,
    error: row.error,
  }))
}

export type Health = {
  transactions: number
  unmatched: number
  coverage: number
  drift: number
  lastSynced: string | null
  stale: StaleAccount[]
  accounts: { name: string; institution: string | null; balance: number; oldest: string | null }[]
}

export async function getHealth(): Promise<Health> {
  const [recon] = await db<Record<string, string>[]>`
    select raw_count, unmatched_count,
           net_cash - (income_signed + spend_signed + non_consumption_signed
                       + excluded_signed + unclassified_signed) as drift
    from reconciliation
  `

  const accounts = await db<
    { name: string; institution: string | null; current_balance: string; oldest_transaction_date: Date | null; last_synced_at: Date | null }[]
  >`select name, institution, current_balance, oldest_transaction_date, last_synced_at from accounts order by name`

  const staleRows = await db<
    {
      name: string
      source: 'akahu' | 'csv'
      days_since_transaction: number | null
      days_since_sync: number | null
    }[]
  >`
    select name, source, days_since_transaction, days_since_sync
    from account_health where is_stale order by source, name
  `

  const total = Number(recon?.raw_count ?? 0)
  const unmatched = Number(recon?.unmatched_count ?? 0)
  const lastSynced = accounts
    .map((a) => a.last_synced_at)
    .filter((d): d is Date => d !== null)
    .sort((a, b) => b.getTime() - a.getTime())[0]

  return {
    transactions: total,
    unmatched,
    coverage: total === 0 ? 1 : 1 - unmatched / total,
    drift: num(recon?.drift),
    lastSynced: lastSynced?.toISOString() ?? null,
    stale: staleRows.map((row) => ({
      name: row.name,
      source: row.source,
      daysSinceTransaction: row.days_since_transaction,
      daysSinceSync: row.days_since_sync,
    })),
    accounts: accounts.map((a) => ({
      name: a.name,
      institution: a.institution,
      balance: num(a.current_balance),
      oldest: a.oldest_transaction_date?.toISOString().slice(0, 10) ?? null,
    })),
  }
}

/**
 * How many days cost nothing, period by period, for every closed period.
 *
 * A no-spend count on its own is a number without a verdict: nine is good or
 * bad entirely depending on whether the usual is four or fourteen. This is the
 * benchmark that turns it into a claim. Closed periods only, and whole-period
 * counts - a part-finished period has had fewer chances to record a no-spend
 * day, and averaging it in understates what a full period usually manages.
 */
export async function getNoSpendHistory(): Promise<{ periodStart: string; days: number }[]> {
  const rows = await db<{ period_start: Date; days: number }[]>`
    with periods as (
      select distinct period_start
      from transactions
      where period_start is not null
        and statement_period_end(period_start) <= app_today()
    ),
    days as (
      select
        p.period_start,
        d.date::date                                                as date,
        coalesce(sum(-t.amount) filter (where t.counts_as_spend), 0) as spent
      from periods p
      cross join lateral generate_series(
        p.period_start,
        statement_period_end(p.period_start),
        interval '1 day'
      ) as d(date)
      left join transactions t
        on t.date = d.date::date and t.period_start = p.period_start
      group by p.period_start, d.date
    )
    select period_start, count(*) filter (where spent = 0)::int as days
    from days
    group by period_start
    order by period_start
  `

  return rows.map((row) => ({
    periodStart: row.period_start.toISOString().slice(0, 10),
    days: Number(row.days),
  }))
}
