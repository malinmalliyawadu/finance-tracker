import { CategoryBars } from '../../../components/category-bars.tsx'
import { DayByDay } from '../../../components/day-by-day.tsx'
import { PageHeader, SectionHead } from '../../../components/page-header.tsx'
import { PeriodSwitch } from '../../../components/period-switch.tsx'
import { Sieve } from '../../../components/sieve.tsx'
import { TransactionsTable } from '../../../components/transactions-table.tsx'
import { comparisonFor, tapeFor, type Reading } from '../../../lib/dashboard.ts'
import {
  getBillSeries,
  getBudget,
  getCategories,
  getCategoryTotals,
  getDays,
  getFlowPace,
  getLargePurchases,
  getNoSpendHistory,
  getPeriods,
  getSettings,
  getSieve,
  getTrend,
} from '../../../lib/queries.ts'
import { money, moneyWhole, periodLabel, periodRule, plural } from '../../../lib/format.ts'
import { upcomingBills } from '../../../lib/upcoming.ts'
import { setThreshold } from '../../actions.ts'

export const dynamic = 'force-dynamic'

/**
 * Where the money went: by category, by day, in the few large decisions, and
 * what left the accounts without being spending at all. One page, because
 * these are four ways of answering the same question, and the old split across
 * Categories and Large purchases made the reader assemble it themselves.
 */
export default async function SpendingPage({
  searchParams,
}: {
  searchParams: Promise<{ period?: string }>
}) {
  const { period } = await searchParams
  const [periods, settings, categories] = await Promise.all([
    getPeriods(),
    getSettings(),
    getCategories(),
  ])

  const fallback = periods.find((p) => p.hasData) ?? periods[0]
  const selected =
    period === 'all' ? null : period ? (periods.find((p) => p.start === period)?.start ?? null) : (fallback?.start ?? null)
  const active = selected ? periods.find((p) => p.start === selected) : undefined
  const partial = active ? active.isCurrent && active.elapsedDays < active.totalDays : false

  const [totals, large] = await Promise.all([
    getCategoryTotals(selected),
    getLargePurchases(settings.largePurchaseThreshold, selected),
  ])

  // The day-by-day and the sieve are statements about one period; across all
  // of them they would be a sum of unlike things.
  const single = active
    ? await (async () => {
        const [sieve, budget, pace, days, noSpendHistory, trend, billSeries] = await Promise.all([
          getSieve(active.start),
          getBudget(active.start, active.elapsedDays, active.totalDays),
          getFlowPace(active.start, active.elapsedDays),
          getDays(active.start),
          getNoSpendHistory(),
          getTrend(13),
          partial ? getBillSeries() : Promise.resolve([]),
        ])

        const today = days.filter((day) => !day.isFuture).at(-1)?.date
        const bills =
          partial && today
            ? upcomingBills(billSeries, {
                today,
                periodEnd: active.end,
                budgeted: new Set(budget.budgeted.map((line) => line.categoryId)),
              })
            : []

        const closed = new Set(periods.filter((p) => !p.isCurrent).map((p) => p.start))
        const others = trend.filter((p) => p.periodStart !== active.start && closed.has(p.periodStart))
        const otherNoSpend = noSpendHistory.filter((p) => p.periodStart !== active.start)

        const reading: Reading = {
          periodStart: active.start,
          partial,
          elapsedDays: active.elapsedDays,
          totalDays: active.totalDays,
          sieve,
          budget,
          pace,
          wholePeriodAverage:
            others.length > 0 ? others.reduce((sum, p) => sum + p.living, 0) / others.length : 0,
          biggest: null,
          bills,
        }

        const noSpendUsual =
          otherNoSpend.length > 0
            ? otherNoSpend.reduce((sum, p) => sum + p.days, 0) / otherNoSpend.length
            : null

        return { reading, tape: tapeFor(reading, days, noSpendUsual) }
      })()
    : null

  const consumption = totals.filter((t) => t.isConsumption)
  const capital = totals.filter((t) => !t.isConsumption)
  const livingTotal = consumption.reduce((sum, t) => sum + t.amount, 0)
  const capitalTotal = capital.reduce((sum, t) => sum + t.amount, 0)

  const limits = single
    ? new Map(
        single.reading.budget.budgeted.map((line) => [
          line.categoryId,
          { budget: line.budget ?? 0, expectedByNow: line.expectedByNow },
        ]),
      )
    : undefined

  const scope = active ? 'this period' : 'across every period'

  return (
    <>
      <PageHeader
        title="Spending"
        meta={active ? periodRule(settings.statementStartDay).replace(/\.$/, '') : 'Every period'}
      >
        <PeriodSwitch periods={periods} selected={selected} basePath="/spending" allowAll />
      </PageHeader>

      {single && active && (
        <section className="card">
          <SectionHead
            title="Day by day"
            meta={periodLabel(active.start, active.end)}
            about="What each day cost, with the recurring bills still due outlined on the day they are expected. The scale tops out at a typical high day rather than the tallest, so one large bill cannot flatten the rest into a smear; days past it are drawn cut off and labelled."
          />
          <DayByDay tape={single.tape} partial={partial} periodStart={active.start} />
        </section>
      )}

      <section className="card">
        <SectionHead
          title="Living costs"
          meta={
            <>
              <span className="num">{money(livingTotal)}</span> across{' '}
              {plural(consumption.length, 'category', 'categories')} {scope}
            </>
          }
          about="The tick on each bar is the category's budget where one is set, and its own average per period where not. Select a category for its transactions."
        />
        <CategoryBars
          totals={consumption}
          periodStart={selected}
          showAverage={selected !== null}
          limits={limits}
          partial={partial}
        />
      </section>

      <div className={single && capital.length > 0 ? 'grid grid-2' : 'grid'}>
        {capital.length > 0 && (
          <section className="card">
            <SectionHead
              title="Not living costs"
              meta={
                <>
                  <span className="num">{money(capitalTotal)}</span> of investing and transfers {scope}
                </>
              }
              about="Real outflows, but saving rather than spending, so they sit outside the living-costs figure."
            />
            <CategoryBars
              totals={capital}
              periodStart={selected}
              showAverage={selected !== null}
              showCapitalTag={false}
            />
          </section>
        )}

        {single && (
          <section className="card">
            <SectionHead
              title="What did not count"
              about="Everything that left the accounts, with each band that is not spending peeled off in turn, ending in the one that is. The working behind every figure in the app."
            />
            <Sieve
              data={single.reading.sieve}
              comparison={comparisonFor(single.reading)}
              progress={
                partial && active
                  ? { elapsedDays: active.elapsedDays, totalDays: active.totalDays }
                  : undefined
              }
            />
          </section>
        )}
      </div>

      <section className="card" id="large">
        <SectionHead
          title="Large purchases"
          meta={
            <>
              {plural(large.rows.length, 'purchase')} over{' '}
              {moneyWhole(settings.largePurchaseThreshold)}, <span className="num">{moneyWhole(large.total)}</span>{' '}
              in all, {(large.shareOfLiving * 100).toFixed(0)}% of living costs {scope}
            </>
          }
          about="Decisions rather than habits. Averaging them into a monthly figure hides them, so they get a list of their own."
        >
          <form action={setThreshold} className="inline-form">
            <label htmlFor="threshold">Over</label>
            <span className="input-affix">
              <span aria-hidden>$</span>
              <input
                id="threshold"
                name="threshold"
                type="number"
                min="1"
                step="10"
                defaultValue={settings.largePurchaseThreshold}
              />
            </span>
            <button className="btn btn-sm" type="submit">
              Save
            </button>
          </form>
        </SectionHead>
        <TransactionsTable rows={large.rows} categories={categories} flush />
      </section>
    </>
  )
}
