import Link from 'next/link'

import type { Health } from '../lib/queries.ts'
import { moneyWhole } from '../lib/format.ts'
import { Icon } from './icons.tsx'

/**
 * The two things that make every figure on a page untrustworthy, said above
 * those figures rather than beside them.
 *
 * A broken reconciliation outranks everything: something is counted twice or
 * not at all. A stale source is quieter but sneakier, because a card statement
 * that stops arriving does not fail, it just makes spending look lower.
 */
export function Callouts({ health }: { health: Health }) {
  const csv = health.stale.find((account) => account.source === 'csv')

  return (
    <>
      {health.drift !== 0 && (
        <div className="callout callout-alert" role="alert">
          <Icon name="alert" size={18} />
          <div>
            <strong>These totals do not reconcile.</strong> Raw net cash is out by{' '}
            <span className="num">{moneyWhole(health.drift)}</span> against the classified buckets,
            so something is counted twice or not at all. Fix this before trusting anything here.
          </div>
        </div>
      )}

      {health.stale.length > 0 && (
        <div className="callout callout-warn">
          <Icon name="alert" size={18} />
          <div>
            <strong>
              {health.stale.length === 1
                ? `${health.stale[0]!.name} is behind.`
                : `${health.stale.length} accounts are behind.`}
            </strong>{' '}
            {csv ? (
              <>
                The card statement is {csv.daysSinceTransaction} days old. Its purchases are missing
                while the payment settling them is still excluded, so spending is understated.
              </>
            ) : (
              <>
                The sync has not reached {health.stale.map((a) => a.name).join(', ')} recently, so
                anything since is missing.
              </>
            )}{' '}
            <Link href="/accounts">Go to Accounts</Link>
          </div>
        </div>
      )}
    </>
  )
}
