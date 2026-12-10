import Link from 'next/link'

import { BudgetBars } from '../../../components/budget-bars.tsx'
import { BudgetEditor } from '../../../components/budget-editor.tsx'
import { PageHeader, SectionHead } from '../../../components/page-header.tsx'
import { PeriodSwitch } from '../../../components/period-switch.tsx'
import { suggestedAmount, usedShare, verdictFor } from '../../../lib/budget.ts'
import { getBudget, getPeriods } from '../../../lib/queries.ts'
import { money, moneyWhole, periodLabel, plural } from '../../../lib/format.ts'

export const dynamic = 'force-dynamic'

export default async function BudgetPage({
  searchParams,
}: {
  searchParams: Promise<{ period?: string }>
}) {
  const { period } = await searchParams
  const periods = await getPeriods()

  if (periods.length === 0) {
    return (
      <>
        <PageHeader title="Budget" />
        <section className="card">
          <div className="empty">
            <strong>Nothing to budget yet</strong>
            <span>
              A budget is set against categories, and there are no transactions to categorise. Run
              a sync, or load demo data with <code>npm run seed:demo &amp;&amp; npm run recompute</code>.
            </span>
          </div>
        </section>
      </>
    )
  }

  // Unlike the overview, this defaults to the period we are living in even
  // when nothing has landed in it. A budget for a period that has not started
  // spending yet is the most useful thing on this page, not an empty one.
  const requested = period ? periods.find((p) => p.start === period) : undefined
  const active = requested ?? periods.find((p) => p.isCurrent) ?? periods[0]!

  const partial = active.isCurrent && active.elapsedDays < active.totalDays
  const budget = await getBudget(active.start, active.elapsedDays, active.totalDays)

  const suggestions = new Map(
    budget.lines
      .map((line) => [line.categoryId, suggestedAmount(line.averagePerPeriod) ?? 0] as const)
      .filter(([, amount]) => amount > 0),
  )

  const remaining = budget.total - budget.spent
  const verdict = verdictFor(
    { budget: budget.total, spent: budget.spent, expectedByNow: budget.expectedByNow },
    partial,
  )
  const over = verdict.tone === 'over'

  const about = (
    <>
      Set once and it carries forward, so a period is always judged against the figure in force
      while it ran. While a period runs, each category is measured against what it has usually spent
      by this day, not a straight line, so rent on day one is not a blowout.
    </>
  )

  return (
    <>
      <PageHeader
        title="Budget"
        about={about}
        meta={
          partial ? (
            <>
              Day {active.elapsedDays} of {active.totalDays}
            </>
          ) : active.isCurrent ? (
            'Last day of the period'
          ) : (
            'Closed period'
          )
        }
      >
        <PeriodSwitch periods={periods} selected={active.start} basePath="/budget" />
      </PageHeader>

      {budget.exists ? (
        <div className="budget-layout">
          <section className="card budget-summary">
            <p className="budget-summary-label">{over ? 'Over budget' : 'Left to spend'}</p>
            <p className={`budget-summary-figure num${over ? ' is-over' : ''}`}>
              {moneyWhole(Math.abs(remaining))}
            </p>
            <span className="meter meter-lg" aria-hidden>
              <span
                className={`meter-fill${over ? ' is-over' : ''}`}
                style={{ width: `${usedShare(budget.spent, budget.total) * 100}%` }}
              />
              {partial && budget.expectedByNow > 0 && (
                <span
                  className="meter-mark"
                  style={{ left: `${usedShare(budget.expectedByNow, budget.total) * 100}%` }}
                />
              )}
            </span>
            <p className={`budget-summary-verdict ${over ? 'is-over' : verdict.tone === 'ahead' ? 'is-ahead' : ''}`}>
              {verdict.label}
              {partial && (
                <>
                  {' '}
                  · {moneyWhole(budget.expectedByNow)} expected by today
                </>
              )}
            </p>

            <dl className="stat-list">
              <div className="stat-row">
                <dt>Budgeted</dt>
                <dd className="num">{moneyWhole(budget.total)}</dd>
              </div>
              <div className="stat-row">
                <dt>Spent against it</dt>
                <dd className="num">−{moneyWhole(budget.spent)}</dd>
              </div>
              <div className="stat-row is-total">
                <dt>{over ? 'Overspent' : 'Remaining'}</dt>
                <dd className={`num ${over ? 'is-down' : 'is-up'}`}>{moneyWhole(remaining)}</dd>
              </div>
              {budget.unbudgetedSpent > 0 && (
                <div className="stat-row">
                  <dt>Spent outside the budget</dt>
                  <dd className="num is-warn">{moneyWhole(budget.unbudgetedSpent)}</dd>
                </div>
              )}
            </dl>
          </section>

          <section className="card">
            <SectionHead
              title="By category"
              meta={plural(budget.budgeted.length, 'category', 'categories')}
              about="The mark on each bar is what that limit allows by today, from the category's own history."
            />
            <BudgetBars lines={budget.budgeted} periodStart={active.start} partial={partial} />
          </section>
        </div>
      ) : (
        <section className="card">
          <SectionHead
            title={`No budget for ${periodLabel(active.start, active.end)}`}
            meta="Set a limit against any category and it applies from this period onwards"
            about="The greyed figure in each box is what that category has actually cost per period recently. Fill them all in, then argue with the two or three that are wrong."
          />
          <BudgetEditor
            lines={budget.lines}
            periodStart={active.start}
            periodEnd={active.end}
            suggestions={suggestions}
          />
        </section>
      )}

      {budget.exists && budget.unbudgeted.length > 0 && (
        <section className="card">
          <SectionHead
            title="Spent outside the budget"
            meta={
              <>
                <span className="num">{moneyWhole(budget.unbudgetedSpent)}</span> in{' '}
                {plural(budget.unbudgeted.length, 'category', 'categories')} with no limit
              </>
            }
            about="A budget that covers most of the spending and none of the surprises is the usual way one turns out to be wrong, so these are listed rather than left out."
          />
          <ul className="loose-list">
            {budget.unbudgeted.map((line) => (
              <li key={line.categoryId}>
                <Link href={`/transactions?category=${line.categoryId}&period=${active.start}`}>
                  {line.category}
                </Link>
                <span className="num">{money(line.spent)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {budget.exists && (
        <section className="card">
          <SectionHead
            title="Adjust the budget"
            meta={<>Changes apply from {periodLabel(active.start, active.end)} onwards</>}
            about="Pick an earlier period at the top to correct what that period was judged against instead."
          />
          <BudgetEditor
            lines={budget.lines}
            periodStart={active.start}
            periodEnd={active.end}
            suggestions={suggestions}
          />
        </section>
      )}
    </>
  )
}
