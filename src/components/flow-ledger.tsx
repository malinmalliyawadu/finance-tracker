import type { Flow } from '../lib/dashboard.ts'
import { money, moneyWhole } from '../lib/format.ts'
import { Tooltip } from './tooltip.tsx'

/**
 * The period as one subtraction: what came in, split into what was lived on,
 * what was put away, and what was left.
 *
 * One bar rather than four tiles, because the four figures are one movement
 * of money and the bar makes the arithmetic visible: the three segments are
 * the first figure, partitioned. When more went out than came in there is no
 * remainder to draw, so the bar runs past what came in, a frame in the colour
 * of money coming in marks where income ended, and the overrun is hatched in
 * amber. Otherwise the whole bar is what came in and needs no mark or swatch.
 *
 * Only spending is ever flagged against its usual. A quiet fortnight for
 * income on day ten is a fortnight before payday, not bad news.
 */
export function FlowLedger({ flows }: { flows: Flow[] }) {
  const get = (key: Flow['key']) => flows.find((flow) => flow.key === key)!
  const earned = get('earned')
  const spent = get('spent')
  const putAway = get('putAway')
  const remainder = get('remainder')
  const short = remainder.tone === 'alert'

  const out = spent.value + putAway.value
  const total = Math.max(earned.value, out, 1)
  const share = (value: number) => `${(value / total) * 100}%`

  const segments = [
    { key: 'spent', label: 'Living costs', value: spent.value, className: 'is-living' },
    { key: 'putAway', label: 'Put away', value: putAway.value, className: 'is-put' },
    ...(short ? [] : [{ key: 'left', label: 'Left over', value: remainder.value, className: 'is-left' }]),
  ].filter((segment) => segment.value > 0.005)

  return (
    <div className="pflow">
      {earned.value > 0 && earned.value < total && (
        <span className="pflow-frame" style={{ width: `calc(${share(earned.value)} + 6px)` }} aria-hidden />
      )}
      <div
        className="pflow-bar"
        role="img"
        aria-label={`${moneyWhole(earned.value)} came in: ${moneyWhole(spent.value)} on living costs, ${moneyWhole(putAway.value)} put away, ${short ? `${moneyWhole(remainder.value)} more went out than came in` : `${moneyWhole(remainder.value)} left over`}.`}
      >
        {segments.map((segment) => (
          <Tooltip
            key={segment.key}
            as="span"
            focusable={false}
            className={`pflow-seg ${segment.className}`}
            style={{ width: share(segment.value) }}
            label={
              <>
                <span className="tip-date">{segment.label}</span>
                <span className="tip-value num">{money(segment.value)}</span>
              </>
            }
          />
        ))}
        {short && (
          <span
            className="pflow-over"
            style={{ left: share(earned.value), width: share(total - earned.value) }}
            aria-hidden
          />
        )}
      </div>

      <dl className="pflow-legend">
        {[earned, spent, putAway, remainder].map((flow) => (
          <div key={flow.key} className={`pflow-item pflow-${flow.key}${flow.tone === 'alert' ? ' is-short' : ''}`}>
            <dt>
              {flow.key !== 'earned' && <i aria-hidden />}
              {flow.label}
            </dt>
            <dd>
              <span className="pflow-value num">{moneyWhole(flow.value)}</span>
              {flow.delta ? (
                <span
                  className={`pflow-delta is-${flow.delta.direction}${flow.delta.alarming ? ' is-alarming' : ''}`}
                >
                  {flow.delta.text}
                </span>
              ) : (
                <span className="pflow-delta">{flow.note}</span>
              )}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  )
}
