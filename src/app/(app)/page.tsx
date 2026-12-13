import Link from 'next/link'

import { BudgetPressure } from '../../components/budget-pressure.tsx'
import { Callouts } from '../../components/callouts.tsx'
import { CategoryBars } from '../../components/category-bars.tsx'
import { Commentary } from '../../components/commentary.tsx'
import { Contour, type ContourPoint } from '../../components/contour.tsx'
import { FlowLedger } from '../../components/flow-ledger.tsx'
import { Icon } from '../../components/icons.tsx'
import { PageHeader, SectionHead } from '../../components/page-header.tsx'
import { PeriodSwitch } from '../../components/period-switch.tsx'
import { RecentActivity } from '../../components/recent-activity.tsx'
import { UpcomingBills } from '../../components/upcoming-bills.tsx'
import {
  getBiggestPurchase,
  getBillSeries,
  getBudget,
  getCategoryTotals,
  getFlowPace,
  getHealth,
  getPeriods,
  getSieve,
  getTransactions,
  getTrend,
} from '../../lib/queries.ts'
import {
  allowanceFor,
  flowsFor,
  headlineFor,
  insightsFor,
  pressureFor,
  type Reading,
} from '../../lib/dashboard.ts'
import { monthYear, moneyWhole, periodLabel, periodTick, plural } from '../../lib/format.ts'
import { usedShare } from '../../lib/budget.ts'
import { upcomingBills } from '../../lib/upcoming.ts'

export const dynamic = 'force-dynamic'

/** Enough of the feed to cover a long weekend, short enough to stay a glance. */
const FEED_LENGTH = 5

/** A year of periods and the one we are in: long enough to show a direction. */
const WINDOW = 13

export default async function OverviewPage({
  searchParams,
}: {
  searchParams: Promise<{ period?: string }>
}) {
  const { period } = await searchParams
  const periods = await getPeriods()

  if (periods.length === 0) {
    return (
      <>
        <PageHeader title="Overview" />
        <section className="card">
          <div className="empty">
            <strong>Nothing here yet</strong>
            <span>
              Connect an account and run a sync, or load twelve months of demo data with{' '}
              <code>npm run seed:demo &amp;&amp; npm run recompute</code>.
            </span>
          </div>
        </section>
      </>
    )
  }

  // Defaults to the period we are living in, but only once it has something
  // in it. Bank data runs a few days behind, so for the first days of every
  // period the current one is genuinely empty, and opening on a blank page is
  // worse than opening on the most recent period that has anything to show.
  const requested = period ? periods.find((p) => p.start === period) : undefined
  const mostRecentWithData = periods.find((p) => p.hasData)
  const active = requested ?? mostRecentWithData ?? periods[0]!
  const selected = active.start

  const current = periods.find((p) => p.isCurrent)
  const waitingOnData = !requested && current !== undefined && !current.hasData && !active.isCurrent
  const partial = active.isCurrent && active.elapsedDays < active.totalDays

  const [sieve, trend, categories, health, pace, budget, biggest, recent, billSeries] = await Promise.all([
    getSieve(selected),
    getTrend(WINDOW),
    getCategoryTotals(selected),
    getHealth(),
    getFlowPace(selected, active.elapsedDays),
    getBudget(selected, active.elapsedDays, active.totalDays),
    getBiggestPurchase(selected),
    // Not filtered to the period while it is the one we are living in: on its
    // first days the newest thing that happened is still filed under the
    // period before, and a feed that hides it says nothing happened.
    getTransactions({ periodStart: active.isCurrent ? null : selected, limit: FEED_LENGTH }),
    partial ? getBillSeries() : Promise.resolve([]),
  ])

  // Only closed periods, and never the selected one. A period still running
  // is a partial total, and averaging it in drags the benchmark down.
  const closed = new Set(periods.filter((p) => !p.isCurrent).map((p) => p.start))
  const others = trend.filter((point) => point.periodStart !== selected && closed.has(point.periodStart))
  const wholePeriodAverage =
    others.length > 0 ? others.reduce((sum, p) => sum + p.living, 0) / others.length : 0

  // The ledger's own today, which the feed needs to say "yesterday" with and
  // the bills are projected from.
  const today = active.isCurrent
    ? new Date(new Date(`${selected}T00:00:00Z`).getTime() + (active.elapsedDays - 1) * 86_400_000)
        .toISOString()
        .slice(0, 10)
    : null

  const bills =
    partial && today
      ? upcomingBills(billSeries, {
          today,
          periodEnd: active.end,
          budgeted: new Set(budget.budgeted.map((line) => line.categoryId)),
        })
      : []

  const reading: Reading = {
    periodStart: selected,
    partial,
    elapsedDays: active.elapsedDays,
    totalDays: active.totalDays,
    sieve,
    budget,
    pace,
    wholePeriodAverage,
    biggest,
    bills,
  }

  const headline = headlineFor(reading)
  const flows = flowsFor(reading)
  const insights = insightsFor(reading)
  const pressure = pressureFor(budget, partial, 4)
  const allowance = allowanceFor(reading)

  const daysLeft = Math.max(active.totalDays - active.elapsedDays, 0)
  const nothingRecorded = sieve.totalOut === 0 && sieve.income === 0


  // Only categories with a limit in force for this period. The rest keep
  // their average tick, so an unbudgeted category is still measured.
  const limits = new Map(
    budget.budgeted.map((line) => [
      line.categoryId,
      { budget: line.budget ?? 0, expectedByNow: line.expectedByNow },
    ]),
  )

  // The terrain: every period in the window, oldest first, each marked
  // partial while it is still running.
  const terrain: ContourPoint[] = trend.map((point) => ({
    periodStart: point.periodStart,
    periodEnd: point.periodEnd,
    income: point.income,
    living: point.living,
    putAway: point.nonConsumption,
    partial: point.periodStart === current?.start && current.elapsedDays < current.totalDays,
  }))
  const upTo = terrain.findIndex((point) => point.periodStart === selected)
  const through = upTo >= 0 ? terrain.slice(0, upTo + 1) : terrain
  const ahead = through.reduce((sum, p) => sum + p.income - p.living, 0)
  // Whether the put-away layer ever rises past the crest, so the key names the
  // hatched gap only when there is one to name.
  let gained = 0
  let saved = 0
  const drawnFromCash = terrain.some((p) => (gained += p.income - p.living) < (saved += p.putAway) - 0.5)
  const first = terrain[0]

  const gain = sieve.income - sieve.living
  const usualGain = pace ? pace.earned.toDate - pace.spent.toDate : null
  const gainDelta = usualGain !== null && pace && pace.periods > 0 ? gain - usualGain : null

  return (
    <>
      <PageHeader
        title="Overview"
        meta={
          <>
            {partial ? (
              <>
                Day {active.elapsedDays} of {active.totalDays} · {plural(daysLeft, 'day')} left
              </>
            ) : active.isCurrent ? (
              <>Last day of the period</>
            ) : (
              <>Closed period · {active.totalDays} days</>
            )}
          </>
        }
      >
        <PeriodSwitch periods={periods} selected={selected} basePath="/" />
      </PageHeader>

      <Callouts health={health} />

      {waitingOnData && current && (
        <p className="notice">
          {periodLabel(current.start, current.end)} has nothing in it yet
          {current.elapsedDays === 1 ? ', because it started today' : `, ${current.elapsedDays} days in`}
          . Bank data runs a few days behind.{' '}
          <Link href={`/?period=${current.start}`}>Open it anyway</Link>
        </p>
      )}

      {first && (
        <section className="card hero" aria-labelledby="ahead-label">
          <div className="hero-read">
            <p className="hero-label" id="ahead-label">
              {ahead >= 0 ? 'Ahead' : 'Behind'} since {monthYear(first.periodStart)}
              {upTo >= 0 && upTo < terrain.length - 1 && <> to {periodTick(selected)}</>}
            </p>
            <p className={`hero-figure num${ahead < 0 ? ' is-behind' : ''}`}>
              {moneyWhole(Math.abs(ahead))}
            </p>
            {!nothingRecorded && (
              <p className="hero-line">
                <span className={gain >= 0 ? 'is-up' : 'is-down'}>
                  {gain >= 0 ? '+' : '−'}
                  {moneyWhole(Math.abs(gain))}
                </span>{' '}
                {partial ? 'so far this period' : 'this period'}
                {gainDelta !== null && Math.abs(gainDelta) >= 50 && (
                  <>
                    , {moneyWhole(Math.abs(gainDelta))} {gainDelta >= 0 ? 'more' : 'less'} than usual
                    {partial ? ` by day ${active.elapsedDays}` : ''}
                  </>
                )}
              </p>
            )}
          </div>

          <Contour
            points={terrain}
            selected={selected}
            label={`Running total of what came in less living costs, across ${plural(terrain.length, 'period')}. ${moneyWhole(ahead)} ${ahead >= 0 ? 'ahead' : 'behind'} by ${periodTick(selected)}.`}
          />

          <div className="hero-key" aria-hidden>
            <span className="key-terrain">Total ahead</span>
            <span className="key-put">Put away</span>
            {drawnFromCash && <span className="key-drawn">Put away from cash already held</span>}
            <span className="key-gain">Gained each period</span>
          </div>
        </section>
      )}

      {nothingRecorded ? (
        <section className="card">
          <div className="empty">
            <strong>Nothing recorded in this period</strong>
            <span>
              {active.isCurrent && active.elapsedDays === 1
                ? 'It started today, and bank data runs a few days behind.'
                : 'No transactions have come through for these dates.'}
            </span>
          </div>
        </section>
      ) : (
        <>
          <section className="card">
            <SectionHead
              title="This period"
              meta={periodLabel(active.start, active.end)}
              about={
                <>
                  What came in, split into what was lived on, what was put away and what was left.
                  Each figure is compared with the same day of earlier periods, because pay lands in
                  lumps and a straight average would call every early period a disaster.
                </>
              }
            >
              <Link href={`/spending?period=${selected}`} className="link-quiet">
                Spending <Icon name="arrowRight" size={14} />
              </Link>
            </SectionHead>
            <FlowLedger flows={flows} />
          </section>

          <div className="grid grid-2">
            <section className="card">
              <SectionHead
                title="Needs attention"
                about="Only what clears a threshold worth acting on, ranked, and never more than four."
              />
              {insights.length > 0 ? (
                <Commentary insights={insights} />
              ) : (
                <p className="quiet-state">
                  <Icon name="check" size={16} /> Nothing needs a look this period.
                </p>
              )}
            </section>

            <section className="card">
              <SectionHead title="Budget">
                <Link href={`/budget?period=${selected}`} className="link-quiet">
                  {budget.exists ? 'Open' : 'Set a budget'} <Icon name="arrowRight" size={14} />
                </Link>
              </SectionHead>

              {budget.exists ? (
                <>
                  <div className={`budget-glance tone-${headline.tone}`}>
                    <p className="budget-glance-figure num">{moneyWhole(headline.value)}</p>
                    <p className="budget-glance-label">
                      {headline.label.toLowerCase()} · {headline.sub}
                    </p>
                    <span className="meter" aria-hidden>
                      <span
                        className="meter-fill"
                        style={{ width: `${usedShare(budget.spent, budget.total) * 100}%` }}
                      />
                      {partial && budget.expectedByNow > 0 && (
                        <span
                          className="meter-mark"
                          style={{ left: `${usedShare(budget.expectedByNow, budget.total) * 100}%` }}
                        />
                      )}
                    </span>
                    <p className={`budget-glance-verdict verdict-${headline.verdictTone}`}>
                      {headline.verdict}
                    </p>
                  </div>
                  {pressure.length > 0 && (
                    <BudgetPressure rows={pressure} periodStart={selected} partial={partial} />
                  )}
                  {bills.length > 0 && (
                    <div className="bills-section">
                      <h3>Bills still due</h3>
                      <UpcomingBills
                        bills={bills}
                        perDay={allowance.perDay}
                        daysLeft={allowance.daysLeft}
                        limit={5}
                      />
                    </div>
                  )}
                </>
              ) : (
                <div className="empty empty-inline">
                  <strong>No budget set</strong>
                  <span>A limit per category is what turns a figure into a verdict.</span>
                </div>
              )}
            </section>
          </div>

          <div className="grid grid-2">
            <section className="card">
              <SectionHead
                title="Where it went"
                about="The tick on each bar is that category's budget where one is set, and its own average per period where not. Select a category to see its transactions."
              >
                <Link href={`/spending?period=${selected}`} className="link-quiet">
                  All categories <Icon name="arrowRight" size={14} />
                </Link>
              </SectionHead>
              <CategoryBars
                totals={categories.filter((c) => c.isConsumption).slice(0, 9)}
                periodStart={selected}
                limits={limits}
                partial={partial}
                compact
              />
            </section>

            <section className="card">
              <SectionHead title="Latest activity">
                <Link href="/transactions" className="link-quiet">
                  Transactions <Icon name="arrowRight" size={14} />
                </Link>
              </SectionHead>
              <RecentActivity rows={recent} today={today} />
            </section>
          </div>
        </>
      )}
    </>
  )
}
