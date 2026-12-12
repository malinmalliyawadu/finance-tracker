import { AddPasskey } from '../../../components/add-passkey.tsx'
import { CsvUpload } from '../../../components/csv-upload.tsx'
import { PageHeader, SectionHead } from '../../../components/page-header.tsx'
import { listPasskeys } from '../../../lib/auth/passkeys.ts'
import { authEnabled } from '../../../lib/auth/session.ts'
import { getAccounts, getClosedAccounts, getRecentSyncs, getSettings } from '../../../lib/queries.ts'
import { dateTime, fullDate, money, plural } from '../../../lib/format.ts'
import { forgetPasskey } from '../../auth-actions.ts'
import { setAccountClosed, setStatementStartDay } from '../../actions.ts'

export const dynamic = 'force-dynamic'

const ordinal = (n: number) => {
  const suffix = n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'
  return `${n}${suffix}`
}

export default async function AccountsPage() {
  const signInOn = authEnabled()

  const [accounts, closed, syncs, settings, passkeys] = await Promise.all([
    getAccounts(),
    getClosedAccounts(),
    getRecentSyncs(6),
    getSettings(),
    signInOn ? listPasskeys() : [],
  ])

  const startDay = settings.statementStartDay
  const endDay = startDay === 1 ? 'end of the month' : `${ordinal(startDay - 1)}`

  const synced = accounts.filter((account) => account.source === 'akahu')
  const manual = accounts.filter((account) => account.source === 'csv')
  const behind = accounts.filter((account) => account.isStale).length

  return (
    <>
      <PageHeader
        title="Accounts"
        meta={
          behind > 0
            ? `${plural(behind, 'source')} behind`
            : `${plural(accounts.length, 'source')}, all current`
        }
        about="Where the numbers come from, and whether each source is still current. An account that stops arriving does not fail; it goes quiet, which is why this page exists."
      />

      <section className="card card-table">
        <SectionHead
          title="Synced from Akahu"
          meta="Pulled daily"
          about="“Not synced” means the sync has not reached the account, not that the account is quiet. A mortgage posts monthly and that is not a fault."
        />
        <div className="table-wrap is-flush">
          <table className="ledger is-stacking">
            <thead>
              <tr>
                <th>Account</th>
                <th className="col-amount" style={{ width: 140 }}>
                  Balance
                </th>
                <th className="col-amount" style={{ width: 90 }}>
                  Rows
                </th>
                <th style={{ width: 190 }}>History</th>
                <th style={{ width: 120 }}>Status</th>
                <th style={{ width: 90 }}>
                  <span className="visually-hidden">Close</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {synced.map((account) => (
                <tr key={account.id}>
                  <td className="cell-main">
                    <span className="desc">
                      <strong>{account.name}</strong>
                      <small>{account.institution}</small>
                    </span>
                  </td>
                  <td className="col-amount num cell-amount">
                    {account.balance === null ? '–' : money(account.balance)}
                  </td>
                  <td className="col-amount num cell-sub" data-label="rows">{account.transactionCount}</td>
                  <td className="col-meta cell-sub">
                    {account.oldestTransaction
                      ? `from ${fullDate(account.oldestTransaction)}`
                      : 'no transactions'}
                  </td>
                  <td className="cell-sub">
                    <Status ok={!account.isStale} okLabel="Synced" badLabel="Not synced" />
                  </td>
                  <td className="col-actions cell-action">
                    <CloseButton id={account.id} name={account.name} closed={false} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {closed.length > 0 && (
        <section className="card">
          <SectionHead
            title="Closed"
            meta={plural(closed.length, 'account')}
            about="Closed by hand, so they are no longer expected to sync and never show as behind. Their transactions still count in the periods they belong to. Reopen one if it was closed by mistake."
          />
          {closed.map((account) => (
            <div key={account.id} className="row-item">
              <span className="desc">
                <strong>{account.name}</strong>
                <small>
                  {account.institution && <>{account.institution} · </>}
                  {plural(account.transactionCount, 'transaction')}
                  {account.latestTransaction && <> · last {fullDate(account.latestTransaction)}</>}
                </small>
              </span>
              <CloseButton id={account.id} name={account.name} closed />
            </div>
          ))}
        </section>
      )}

      <div className="grid grid-2">
        <section className="card">
          <SectionHead
            title="Imported by hand"
            about="Akahu has no integration for the Flight Centre Mastercard, so it arrives as a statement export. Importing the whole file again is safe; rows already here are skipped."
          />

          {manual.map((account) => (
            <div key={account.id} className="row-item">
              <span className="desc">
                <strong>{account.name}</strong>
                <small>
                  {plural(account.transactionCount, 'transaction')}
                  {account.latestTransaction && <> · newest {fullDate(account.latestTransaction)}</>}
                </small>
              </span>
              <Status
                ok={!account.isStale}
                okLabel="Current"
                badLabel={`${account.daysSinceTransaction} days behind`}
              />
              <CloseButton id={account.id} name={account.name} closed={false} />
            </div>
          ))}

          <CsvUpload />

          {manual.some((account) => account.isStale) && (
            <p className="form-hint">
              While this is behind, spending is understated: the Kiwibank payment settling these
              purchases is excluded whether or not the purchases have been imported.
            </p>
          )}
        </section>

        <section className="card">
          <SectionHead
            title="Statement period"
            about="Every figure in the app is grouped by this. Changing it regroups history at once; nothing is stored per period. Capped at the 28th, because later days do not exist in every month."
          />
          <form action={setStatementStartDay} className="inline-form">
            <label htmlFor="statementStartDay">Starts on the</label>
            <select id="statementStartDay" name="statementStartDay" defaultValue={startDay}>
              {Array.from({ length: 28 }, (_, i) => i + 1).map((day) => (
                <option key={day} value={day}>
                  {ordinal(day)}
                </option>
              ))}
            </select>
            <button className="btn btn-sm" type="submit">
              Save
            </button>
          </form>
          <p className="form-hint">
            {startDay === 1
              ? 'Calendar months: the 1st to the end of the month.'
              : `Runs the ${ordinal(startDay)} to the ${endDay} of the following month.`}
          </p>
        </section>
      </div>

      <div className="grid grid-2">
        <section className="card">
          <SectionHead
            title="Signing in"
            about={
              <>
                The password in APP_PASSWORD is the root of trust and always works. A passkey is a
                faster way to present the same fact, and only someone already signed in can add one.
                Changing the password signs every device out; it does not remove these.
              </>
            }
          />

          {!signInOn ? (
            <div className="empty empty-inline">
              <strong>Sign-in is off</strong>
              <span>
                <code>APP_PASSWORD</code> is unset, so every page is open to anyone who can reach
                this URL.
              </span>
            </div>
          ) : (
            <>
              {passkeys.length === 0 ? (
                <p className="quiet-state">No passkeys yet.</p>
              ) : (
                passkeys.map((passkey) => (
                  <div key={passkey.credentialId} className="row-item">
                    <span className="desc">
                      <strong>{passkey.label}</strong>
                      <small>
                        {passkey.deviceType === 'multiDevice'
                          ? passkey.backedUp
                            ? 'Synced to a keychain'
                            : 'Syncable, not backed up'
                          : 'This device only'}{' '}
                        · added {fullDate(passkey.createdAt)} ·{' '}
                        {passkey.lastUsedAt ? `last used ${fullDate(passkey.lastUsedAt)}` : 'never used'}
                      </small>
                    </span>
                    <form action={forgetPasskey}>
                      <input type="hidden" name="credentialId" value={passkey.credentialId} />
                      <button type="submit" className="btn btn-ghost btn-sm">
                        Forget
                      </button>
                    </form>
                  </div>
                ))
              )}
              <AddPasskey />
            </>
          )}
        </section>

        <section className="card card-table">
          <SectionHead
            title="Recent syncs"
            about="A sync that silently stops returning transactions looks exactly like a quiet month. This is how to tell the difference."
          />
          {syncs.length === 0 ? (
            <div className="empty">
              <strong>No syncs recorded</strong>
              <span>
                Run <code>node scripts/sync.ts</code>, or wait for the scheduled task.
              </span>
            </div>
          ) : (
            <div className="table-wrap is-flush">
              <table className="ledger is-stacking">
                <thead>
                  <tr>
                    <th>When</th>
                    <th style={{ width: 110 }}>Status</th>
                    <th className="col-amount" style={{ width: 70 }}>
                      New
                    </th>
                    <th className="col-amount" style={{ width: 120 }}>
                      Uncategorised
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {syncs.map((run) => (
                    <tr key={run.startedAt}>
                      <td className="cell-main">
                        <span className="desc">
                          <span>{dateTime(run.startedAt)}</span>
                          <small>{run.trigger}</small>
                        </span>
                      </td>
                      <td className="cell-amount">
                        <span
                          className={`tag ${run.status === 'success' ? 'tag-living' : run.status === 'running' ? 'tag-ghost' : 'tag-alert'}`}
                        >
                          {run.status}
                        </span>
                      </td>
                      <td className="col-amount num cell-sub" data-label="new">{run.transactionsNew}</td>
                      <td className="col-amount num cell-sub" data-label="uncategorised">
                        {run.uncategorised ?? '–'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </>
  )
}

/**
 * One switch both ways. Closing is undone from the Closed list, so it needs no
 * confirmation: nothing is deleted, and the account's history keeps counting.
 */
function CloseButton({ id, name, closed }: { id: string; name: string; closed: boolean }) {
  return (
    <form action={setAccountClosed}>
      <input type="hidden" name="accountId" value={id} />
      <input type="hidden" name="closed" value={closed ? 'false' : 'true'} />
      <button type="submit" className="btn btn-ghost btn-sm" aria-label={`${closed ? 'Reopen' : 'Close'} ${name}`}>
        {closed ? 'Reopen' : 'Close'}
      </button>
    </form>
  )
}

function Status({ ok, okLabel, badLabel }: { ok: boolean; okLabel: string; badLabel: string }) {
  return (
    <span className={`status ${ok ? 'is-ok' : 'is-bad'}`}>
      <i aria-hidden />
      {ok ? okLabel : badLabel}
    </span>
  )
}
