import type { Sieve as SieveData, SieveBand } from '../lib/queries.ts'
import { money, moneyWhole } from '../lib/format.ts'
import { Info } from './info.tsx'
import { Tooltip } from './tooltip.tsx'

/**
 * The sieve: everything that left the account, with each band that is not
 * spending peeling off in turn, ending in the one that is.
 *
 * Excluded money is drawn hatched rather than merely a different colour. The
 * app's whole argument is the difference between money that counts and money
 * that only looks like it does, so that distinction gets a texture of its own
 * and survives being printed, screenshotted or read by someone colourblind.
 */

const EXCLUDED_KEYS = new Set(['passthrough', 'card_payment', 'internal_transfer', 'unidentified'])

function toneFor(band: SieveBand): string {
  if (band.key === 'living') return 'is-living'
  if (band.key === 'non_consumption') return 'is-put'
  return 'is-excluded'
}

export type Comparison = {
  average: number
  /** Names what the average is of, since it differs for a part-finished period. */
  label: string
}

export type Progress = { elapsedDays: number; totalDays: number }

export function Sieve({
  data,
  comparison,
  progress,
}: {
  data: SieveData
  comparison: Comparison
  /** Present only while the period is still running. */
  progress?: Progress
}) {
  const bands = data.bands
    .filter((band) => band.amount > 0.005)
    // Past tense is wrong while the period is still running.
    .map((band) =>
      band.key === 'living' && progress
        ? { ...band, because: 'What I have actually spent so far.' }
        : band,
    )
  const total = bands.reduce((sum, band) => sum + band.amount, 0)
  const partial = progress !== undefined

  if (total === 0) {
    return (
      <div className="empty empty-inline">
        <strong>Nothing has left the accounts</strong>
        <span>No outgoing transactions in this period.</span>
      </div>
    )
  }

  // Loan principal and investing are not living costs, but they still leave the
  // account. A "what's left" figure that ignores them would be flattering and
  // wrong, so the net position subtracts both.
  const capital = data.bands.find((band) => band.key === 'non_consumption')?.amount ?? 0
  const leftOver = data.income - data.living - capital
  const net = leftOver + data.passthroughRetained
  const delta = comparison.average > 0 ? data.living / comparison.average - 1 : null

  return (
    <div className="sieve">
      <p className="sieve-total">
        <span className="num">{money(total)}</span> left my accounts
        {partial ? ' so far' : ''}
      </p>

      <div className="sieve-bar" role="img" aria-label={describe(bands, total)}>
        {bands.map((band) => (
          <Tooltip
            key={band.key}
            as="div"
            focusable={false}
            className={`sieve-seg ${toneFor(band)}`}
            style={{ width: `${(band.amount / total) * 100}%` }}
            label={
              <>
                <span className="tip-date">{band.label}</span>
                <span className="tip-value num">{money(band.amount)}</span>
              </>
            }
          />
        ))}
      </div>

      <dl className="sieve-legend">
        {bands.map((band) => {
          const excluded = EXCLUDED_KEYS.has(band.key)
          const result = band.key === 'living'

          return (
            <div
              key={band.key}
              className={`sieve-row${excluded ? ' sieve-excluded' : ''}${result ? ' is-result' : ''}`}
            >
              <span className={`sieve-swatch ${toneFor(band)}`} aria-hidden />
              <dt className="sieve-label">
                {band.label}
                <Info label={`About ${band.label}`}>{band.because}</Info>
              </dt>
              <dd className="sieve-amount num">
                {result ? '' : '−'}
                {money(band.amount)}
              </dd>
            </div>
          )
        })}
      </dl>

      {delta !== null && (
        <p className="sieve-compare">
          Living costs are{' '}
          <strong className={delta > 0.08 ? 'is-up' : undefined}>
            {Math.abs(delta) < 0.08
              ? 'about usual'
              : `${Math.abs(delta * 100).toFixed(0)}% ${delta > 0 ? 'above' : 'below'}`}
          </strong>{' '}
          {comparison.label.replace('vs ', 'the ')} ({moneyWhole(comparison.average)}).
        </p>
      )}

      {/* The period's arithmetic, starting from the same "left over" the
          Overview shows, so the two pages never disagree without saying why.
          Passthrough pay nets to what was kept of it only across periods: the
          gross can land in one and the payment on in the next. */}
      <dl className="stat-list">
        <div className="stat-row">
          <dt>Income</dt>
          <dd className="num">{moneyWhole(data.income)}</dd>
        </div>
        <div className="stat-row">
          <dt>Less living costs</dt>
          <dd className="num">−{moneyWhole(data.living)}</dd>
        </div>
        <div className="stat-row">
          <dt>Less put away</dt>
          <dd className="num">
            {capital > 0 ? '−' : ''}
            {moneyWhole(capital)}
          </dd>
        </div>
        <div className="stat-row is-subtotal">
          <dt>Left over</dt>
          <dd className="num">
            {leftOver < 0 ? '−' : ''}
            {moneyWhole(Math.abs(leftOver))}
          </dd>
        </div>
        {Math.abs(data.passthroughRetained) >= 0.5 && (
          <>
            <div className="stat-row">
              <dt>
                Passthrough timing
                <Info label="About passthrough timing">
                  Pay that passes through to Hnry, in less out, inside these dates. It is
                  negative when the payment on lands in a later period than the pay it
                  belongs to, and evens out across periods.
                </Info>
              </dt>
              <dd className="num">
                {data.passthroughRetained < 0 ? '−' : ''}
                {moneyWhole(Math.abs(data.passthroughRetained))}
              </dd>
            </div>
            <div className="stat-row is-total">
              <dt>Change in cash</dt>
              <dd className={`num ${net >= 0 ? 'is-up' : 'is-down'}`}>
                {net < 0 ? '−' : ''}
                {moneyWhole(Math.abs(net))}
              </dd>
            </div>
          </>
        )}
        {data.unclassified > 0 && (
          <div className="stat-row">
            <dt>Not categorised</dt>
            <dd className="num is-warn">{moneyWhole(data.unclassified)}</dd>
          </div>
        )}
      </dl>
    </div>
  )
}

function describe(bands: SieveBand[], total: number): string {
  const parts = bands.map(
    (band) => `${band.label} ${money(band.amount)}, ${Math.round((band.amount / total) * 100)}%`,
  )
  return `Breakdown of ${money(total)} leaving the account: ${parts.join('; ')}.`
}
