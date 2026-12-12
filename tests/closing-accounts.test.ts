/**
 * Closing an account by hand. Requires a database, like reconciliation.
 *
 * Closing has to do exactly one thing: stop a cancelled card from being
 * flagged as behind. Its history must keep counting, and the web role must be
 * able to flip the switch without being able to touch anything else about the
 * account.
 *
 * Everything happens inside a transaction that is always rolled back.
 */

import assert from 'node:assert/strict'
import { after, describe, test } from 'node:test'
import type postgres from 'postgres'

import { connect } from '../src/lib/db.ts'

if (!process.env.DATABASE_URL) {
  throw new Error(
    'DATABASE_URL is required. These tests assert against real data and must not be skipped in CI.',
  )
}

const sql = connect()
const rollback = Symbol('rollback')

async function inRolledBackTransaction(body: (tx: postgres.TransactionSql) => Promise<void>) {
  try {
    await sql.begin(async (tx) => {
      await body(tx)
      throw rollback
    })
  } catch (error) {
    if (error !== rollback) throw error
  }
}

async function fixture(tx: postgres.TransactionSql): Promise<{ accountId: string; rowId: string }> {
  // Last synced long ago: exactly what a cancelled card looks like once Akahu
  // stops returning it.
  const [account] = await tx<{ id: string }[]>`
    insert into accounts (external_id, name, source, last_synced_at)
    values ('closing_test_account', 'Cancelled card', 'akahu', now() - interval '60 days')
    returning id
  `
  const [row] = await tx<{ id: string }[]>`
    insert into transactions_raw (external_id, source, account_id, date, description, amount, raw)
    values ('closing_test_row', 'akahu', ${account!.id}, app_today() - 70, 'A purchase before it was cancelled', -42.50, '{"v": 1}'::jsonb)
    returning id
  `
  return { accountId: account!.id, rowId: row!.id }
}

after(async () => {
  await sql.end()
})

describe('closing an account', () => {
  test('a closed account stops being flagged as behind', async () => {
    await inRolledBackTransaction(async (tx) => {
      const { accountId } = await fixture(tx)

      const [before] = await tx<{ is_stale: boolean }[]>`
        select is_stale from account_health where id = ${accountId}
      `
      assert.equal(before?.is_stale, true, 'the fixture should start out behind')

      await tx`update accounts set is_active = false where id = ${accountId}`

      const after = await tx`select 1 from account_health where id = ${accountId}`
      assert.equal(after.length, 0)
    })
  })

  test('its transactions keep counting', async () => {
    await inRolledBackTransaction(async (tx) => {
      const { accountId, rowId } = await fixture(tx)
      await tx`update accounts set is_active = false where id = ${accountId}`

      const rows = await tx`select 1 from transactions where id = ${rowId}`
      assert.equal(rows.length, 1, 'closing must not remove history from the ledger')
    })
  })

  test('the web role can close and reopen, and change nothing else', async () => {
    await inRolledBackTransaction(async (tx) => {
      const { accountId } = await fixture(tx)

      await tx`set local role finance_web`
      await tx`update accounts set is_active = false where id = ${accountId}`
      await tx`update accounts set is_active = true where id = ${accountId}`

      await tx`savepoint before_rename`
      await assert.rejects(
        tx`update accounts set name = 'Renamed' where id = ${accountId}`,
        /permission denied/,
      )
      await tx`rollback to savepoint before_rename`
    })
  })
})
