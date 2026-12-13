import type { DayTape as DayTapeData } from '../lib/dashboard.ts'
import { dayNotesFor } from '../lib/dashboard.ts'
import { money, weekdayDate } from '../lib/format.ts'
import { DayTape } from './day-tape.tsx'

/**
 * Daily tracking as a section of its own rather than a detail of the hero.
 *
 * The hero answers "how much this period". This answers "how am I doing day
 * to day", which is a different question with a different shape: the run of
 * days, the days that cost nothing, and what a normal day looks like once the
 * occasional large bill has been stopped from setting the scale.
 */
export function DayByDay({
  tape,
  partial,
  periodStart,
}: {
  tape: DayTapeData
  partial: boolean
  periodStart: string
}) {
  // The last note explains the typical day and the scale. The chart already
  // labels both (the dashed typical line, and the figure over any day cut off)
  // and the section's info mark says why the scale stops where it does, so on
  // screen it would only be said twice.
  const notes = dayNotesFor(tape, partial).slice(0, -1)
  const { noSpend, clipped, days } = tape

  return (
    <div className="daily">
      <DayTape tape={tape} partial={partial} variant="full" />

      <p className="tape-key">
        <span className="tape-key-item">
          <span className="tape-swatch" aria-hidden /> what the day cost
        </span>
        {noSpend.count > 0 && (
          <span className="tape-key-item">
            <span className="tape-swatch tape-swatch-nil" aria-hidden /> nothing spent
          </span>
        )}
        {clipped > 0 && (
          <span className="tape-key-item">
            <span className="tape-swatch tape-swatch-over" aria-hidden /> past the scale
          </span>
        )}
        {days.some((day) => day.isFuture && day.bills.length > 0) && (
          <span className="tape-key-item">
            <span className="tape-swatch tape-swatch-bill" aria-hidden /> bill due
          </span>
        )}
        {days.some((day) => day.isFuture) && (
          <span className="tape-key-item">
            <span className="tape-swatch tape-swatch-todo" aria-hidden /> still to come
          </span>
        )}
      </p>

      <div className="daily-read">
        {notes.map((note) => (
          <p key={note}>{note}</p>
        ))}
      </div>

      {/* The figures behind the chart, for a screen reader or anyone who would
          rather read the days than look at them. Collapsed, because on a page
          this long an open table of thirty-one rows buries everything under
          it - but present, which `title` attributes on columns never were. */}
      <details className="daily-table">
        <summary>Every day as a list</summary>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th scope="col">Day</th>
                <th scope="col" className="col-amount">
                  Spent
                </th>
              </tr>
            </thead>
            <tbody>
              {days
                .filter((day) => !day.isFuture)
                .map((day) => (
                  <tr key={`${periodStart}-${day.date}`}>
                    <td>{weekdayDate(day.date)}</td>
                    <td className={`col-num ${day.isNoSpend ? 'amount-muted' : 'amount-out'}`}>
                      {day.isNoSpend ? 'Nothing' : money(day.spent)}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  )
}
