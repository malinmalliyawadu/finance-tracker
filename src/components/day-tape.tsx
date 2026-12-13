'use client'

import { useRef, useState } from 'react'

import type { DayTape as DayTapeData, TapeDay } from '../lib/dashboard.ts'
import { money, moneyCompact, moneyWhole, shortDate, toDate, weekdayDate } from '../lib/format.ts'
import { TooltipBubble, useTooltip } from './tooltip.tsx'

/**
 * The period as a run of days rather than as a running total.
 *
 * Each day that has happened is a column of what it cost; a day still to come
 * with a bill due on it is a dashed outline at what the bill usually costs, so
 * the days behind and the big days ahead are drawn at the same scale and "can
 * I keep doing what I have been doing" is answered by looking rather than by
 * arithmetic.
 *
 * Two things the first version of this chart got wrong, both of which made it
 * decorative rather than readable:
 *
 * The scale was the tallest day. One rates bill or body-corporate catch-up on
 * the first of the period set the ceiling and pressed the other thirty days
 * into an unreadable smear along the floor - exactly the days someone checking
 * in daily is trying to judge. The scale now tops out at a typical high day
 * and the few that run past it are drawn cut off and labelled with what they
 * really cost, so the outlier is still visible as an outlier and the ordinary
 * days get the height they need.
 *
 * And a day that cost nothing drew as a two-pixel stub, indistinguishable from
 * a day that cost four dollars. A no-spend day is an achievement, not a gap in
 * the data, so it gets a mark of its own and the runs of them are tinted.
 */
export function DayTape({
  tape,
  partial,
  variant = 'compact',
}: {
  tape: DayTapeData
  partial: boolean
  variant?: 'compact' | 'full'
}) {
  const {
    days,
    ceiling,
    perDay,
    typical,
    allowancePerDay,
    billsDue,
    daysLeft,
    noSpend,
    peak,
    peakDate,
  } = tape
  const full = variant === 'full'

  const daysRef = useRef<HTMLDivElement>(null)
  const { at, id, show, hide, open } = useTooltip()
  const [active, setActive] = useState<number | null>(null)

  // A period always has days, but a query that returned none would take the
  // labels below down with it, and an empty strip is a better failure than a
  // blank page.
  if (days.length === 0) return null

  const happened = days.filter((day) => !day.isFuture)
  // The middle day, not the mean. Always inside the scale, since the ceiling
  // is the ninetieth percentile and this is the fiftieth - and the same figure
  // the card's prose quotes, so the chart and the sentence under it cannot
  // disagree about what a normal day costs.
  const typicalShare = ceiling > 0 ? Math.min(typical / ceiling, 1) : 0
  // The rest of the period, shaded as one region rather than as a row of
  // empty cells. Seven individual blocks read as seven columns of something.
  const firstAhead = days.findIndex((day) => day.isFuture)

  const open_ = (index: number) => {
    const node = daysRef.current?.children[index]
    if (!node) return
    setActive(index)
    show(node)
  }

  const close = () => {
    setActive(null)
    hide()
  }

  const onKeyDown = (event: React.KeyboardEvent) => {
    const last = days.length - 1
    const from = active ?? 0
    let next: number | null = null
    if (event.key === 'ArrowRight') next = Math.min(from + 1, last)
    else if (event.key === 'ArrowLeft') next = Math.max(from - 1, 0)
    else if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = last
    if (next === null) return
    event.preventDefault()
    open_(next)
  }

  const description = [
    `${happened.length} days of the period so far, ${moneyWhole(perDay)} a day on average.`,
    peakDate ? `The most expensive was ${weekdayDate(peakDate)} at ${moneyWhole(peak)}.` : null,
    noSpend.count > 0 ? `${noSpend.count} of them cost nothing.` : 'None of them cost nothing.',
    ...days
      .filter((day) => day.isFuture && day.bills.length > 0)
      .map(
        (day) =>
          `${day.bills.map((bill) => bill.merchant).join(' and ')} due ${weekdayDate(day.date)}, ${moneyWhole(dueOn(day))}.`,
      ),
    allowancePerDay !== null
      ? `${billsDue > 0 ? 'After the bills still due, the' : 'The'} budget leaves ${moneyWhole(allowancePerDay)} a day for the remaining ${daysLeft}.`
      : null,
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <div className={`tape tape-${variant}`}>
      <div
        ref={daysRef}
        className="tape-days"
        role="img"
        tabIndex={0}
        aria-label={description}
        aria-describedby={open ? id : undefined}
        onKeyDown={onKeyDown}
        onBlur={close}
        onPointerLeave={close}
      >
        {firstAhead >= 0 && (
          <span
            className="tape-ahead"
            style={{ left: `${(firstAhead / days.length) * 100}%` }}
            aria-hidden
          />
        )}

        {typical > 0 && (
          <span className="tape-mean" style={{ bottom: `${typicalShare * 100}%` }} aria-hidden>
            <i>
              {moneyWhole(typical)}
              <em> on a typical day</em>
            </i>
          </span>
        )}

        {days.map((day, index) => (
          <div
            key={day.date}
            className={[
              'tape-day',
              day.isWeekend ? 'is-weekend' : '',
              day.isFuture ? 'is-future' : '',
              day.isNoSpend ? 'is-no-spend' : '',
              day.isClipped ? 'is-clipped' : '',
              active === index ? 'is-active' : '',
              partial && !day.isFuture && day.day === happened.length ? 'is-today' : '',
            ]
              .filter(Boolean)
              .join(' ')}
            onPointerEnter={(event) => {
              if (event.pointerType === 'touch') return
              setActive(index)
              show(event.currentTarget)
            }}
            onPointerDown={(event) => {
              if (event.pointerType !== 'touch') return
              setActive(index)
              show(event.currentTarget)
            }}
          >
            {full && day.isClipped && (
              <span className="tape-over" aria-hidden>
                {moneyCompact(day.isFuture ? dueOn(day) : day.spent)}
              </span>
            )}

            {day.isFuture ? (
              day.bills.length > 0 ? (
                <span className="tape-bill" style={{ height: `${day.billShare * 100}%` }} />
              ) : null
            ) : day.isNoSpend ? (
              <span className="tape-nil" aria-hidden />
            ) : (
              <span className="tape-column" style={{ height: `${day.share * 100}%` }} />
            )}
          </div>
        ))}
      </div>

      <TooltipBubble at={at} id={id}>
        {active !== null && <DayReading day={days[active]!} ceiling={ceiling} />}
      </TooltipBubble>

      {full ? <WeekAxis days={days} todayIndex={partial ? happened.length - 1 : -1} /> : <EndsAxis days={days} partial={partial} happened={happened.length} />}
    </div>
  )
}

/** What the bills expected on a day add to. */
function dueOn(day: TapeDay): number {
  return day.bills.reduce((sum, bill) => sum + bill.amount, 0)
}

/** What one day says when it is pointed at. */
function DayReading({ day, ceiling }: { day: TapeDay; ceiling: number }) {
  return (
    <>
      <span className="tip-date">{weekdayDate(day.date)}</span>
      {day.isFuture ? (
        day.bills.length > 0 ? (
          <span className="tip-value num">{money(dueOn(day))} due</span>
        ) : (
          <span className="tip-nil">Still to come</span>
        )
      ) : day.isNoSpend ? (
        <span className="tip-nil">Nothing spent</span>
      ) : (
        <span className="tip-value num">{money(day.spent)}</span>
      )}
      {day.bills.map((bill) => (
        <span key={`${bill.merchant}-${bill.dueDate}`} className="tip-note">
          {bill.merchant} {moneyWhole(bill.amount)}
          {bill.late ? `, due ${shortDate(bill.dueDate)} and not seen yet` : day.isFuture ? '' : ', still expected'}
        </span>
      ))}
      {day.isClipped && (
        <span className="tip-note">Past the top of the scale, {moneyWhole(ceiling)}</span>
      )}
    </>
  )
}

/** Just the two ends and today: all the hero strip has room to say. */
function EndsAxis({
  days,
  partial,
  happened,
}: {
  days: TapeDay[]
  partial: boolean
  happened: number
}) {
  return (
    <div className="tape-axis" aria-hidden>
      <span>{shortDate(days[0]!.date)}</span>
      {partial && happened > 0 && (
        <span
          className="tape-axis-today"
          style={{ left: `${((happened - 0.5) / days.length) * 100}%` }}
        >
          today
        </span>
      )}
      <span>{shortDate(days[days.length - 1]!.date)}</span>
    </div>
  )
}

/**
 * A date on every Monday, which is what turns the strip back into a calendar.
 *
 * Weeks rather than a label per day: thirty-one dates along an axis is a wall
 * of text that nobody reads, and spending has a weekly shape anyway - the
 * question being asked of this chart is usually "which week was that" rather
 * than "which date was that".
 */
function WeekAxis({ days, todayIndex }: { days: TapeDay[]; todayIndex: number }) {
  // The first day always gets a label; a Monday landing within three days of
  // either end is dropped, because two dates three pixels apart read as one
  // smudged date and neither can be made out.
  const marks = days
    .map((day, index) => ({ day, index }))
    .filter(
      ({ day, index }) =>
        index === 0 ||
        (toDate(day.date).getUTCDay() === 1 && index >= 3 && index <= days.length - 3),
    )

  return (
    <div className="tape-weeks" aria-hidden>
      {marks
        .filter(({ index }) => todayIndex < 0 || Math.abs(index - todayIndex) > 4)
        .map(({ day, index }) => (
          <span
            key={day.date}
            className="tape-week"
            style={{ left: `${(index / days.length) * 100}%` }}
          >
            {shortDate(day.date)}
          </span>
        ))}

      {todayIndex >= 0 && (
        <span
          className="tape-week is-now"
          style={{ left: `${((todayIndex + 0.5) / days.length) * 100}%` }}
        >
          today
        </span>
      )}
    </div>
  )
}
