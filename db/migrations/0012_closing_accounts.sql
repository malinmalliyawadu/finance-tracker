-- Closing an account by hand.
--
-- A cancelled card does not fail, it goes quiet. Akahu stops returning it,
-- last_synced_at stops moving, and a few days later account_health flags it as
-- behind - a warning that will never clear, on an account that is working
-- exactly as intended. A warning that fires on healthy accounts trains you to
-- ignore the one that matters, so closing has to be possible from the UI.
--
-- accounts.is_active has existed since 0001 and account_health already filters
-- on it. Nothing else does: the `transactions` view joins accounts without
-- looking at it, so a closed account's history keeps counting in every period
-- it belongs to. Closing means "stop expecting new rows", never "forget the
-- old ones".
--
-- The web role gets this one column and nothing else. Column-level, so a bug
-- in a page handler can close an account but still cannot rename it, move its
-- balance, or touch the ledger.

grant update (is_active) on accounts to finance_web;

comment on column accounts.is_active is
  'False once the account is closed by hand. Hides it from account_health so it stops being flagged as behind; its transactions are unaffected and still count.';
