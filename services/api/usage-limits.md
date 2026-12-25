# Coaching usage limits

Off by default. With no setting, the server counts nothing, coaching behaves as it did before limits existed, and
`GET /v1/usage` returns 404. Having the usage tables installed does not change that.

## Turning limits on

Set `FORM_USAGE_LIMITS` (or `usageLimits` in `createServer`) and restart. It needs the usage tables and the list of
closed accounts, which either `FORM_ACCOUNT_DELETION` or `FORM_RUNTIME_MODULES` provides; with neither, the server refuses
to start. `node dist/src/cli.js --check-config` validates the setting without starting anything.

Use `FORM_ACCOUNT_DELETION`: people can then delete their account while limits are on, and everything stored about their
usage goes with it. The two settings still refuse each other. Each keeps its own list of closed accounts, and runtime modules
also open Community, whose accounts cannot be deleted yet. A database on which deletion was set up cannot be adopted by
runtime modules later.

```json
{
  "policy": {
    "policyId": "<name for this set of limits>",
    "period": { "kind": "calendar_month_account", "fallbackTimeZone": "<Area/City>" },
    "liveMessageCounting": "<included or excluded>",
    "limits": { "live_voice_ms": 9000000, "coach_messages": <number>, "workout_generations": <number> },
    "operations": { "standard_voice_turn": { "capability": "<capability>" } }
  },
  "grants": {
    "grantPolicyId": "<name for these grants>",
    "operations": ["standard_voice_turn"],
    "everyone": [],
    "entitlements": { "form_plus": ["<capability>"] }
  }
}
```

The server refuses to start when a granted capability is not used by any entry in `operations`, when an operation's capability
is given to nobody, or when `entitlements` names anything but `form_plus`, the only one it can grant.

Every value is required and none has a default. `live_voice_ms` must be exactly 9,000,000 (150 minutes), the cap
the ledger already enforces. One set of limits applies to every account that holds the capability.

This setting limits coaching; it does not switch coaching on. The composition that mounts the coaching provider
receives the server's ledger in `forTurn(scope, turn, ledger)`, passes it to `createStandardTurnUsageBinding` and declares
`accounting: 'server_ledger'`. With limits on, the server refuses to start without that declaration, or with a coaching
deadline over five minutes, and it refuses any turn that is not counted with its own ledger.
The deployed server has no such composition yet, and the `FORM_RUNTIME_MODULES` startup path refuses one.

## What counts

- One coaching message is charged after the coach's written reply has been handed to the person's connection, even if its
  speech could not be made. The reply says `delivered`, not `settled`: it leaves before the charge is saved, so it cannot
  confirm the charge. The amount is always the one message that was reserved.
- A turn that ends before any of its reply is sent is not charged: it failed, came back blank, was cancelled, ran past
  the deadline, lost its sign-in, or its reply was too large to send.
- The reply is sent in two pieces, and the first is nearly all of it. Once that piece is on its way the message counts,
  even if the person leaves, cancels, signs out, loses coaching or is still reading at the deadline. Otherwise reading
  slowly would be a way to get replies free. The connection is then cut, so such a reply never completes.
- If the server itself fails, the person is not charged, even when the reply had been sent: a crash, a restart, or a
  check or charge the database could not do.
- A turn holds its unit while it runs, so two turns at once cannot both use the last one. Cancelling gives it back at
  once, even if the provider never finishes; a result that arrives later is ignored.
- Each turn has one `Idempotency-Key`. Sending the same key again neither runs nor charges the turn again. The server
  does not keep replies, so a repeated key cannot return a lost reply; asking again is a new turn. The answer to a
  repeated key says whether the first turn was charged, was not charged, or is not decided yet.
- Earlier apps still work. One that sends no key gets a new turn for every request. One that does not send
  `Accept: application/json;accounting=delivered` is told `settled` instead of `delivered`, because it would throw away a
  reply marked with a word it does not know.
- "Handed over" means the server's connection accepted the whole reply. The server cannot see a reply that is lost after
  that, on the network or in the phone, so such a reply is charged.

The exact order of the database writes is at the top of `src/usage-limits/ledger.ts`.

## After a crash

A turn cut off by a crash keeps holding its unit until it is closed without a charge. Another server may close it only
when the first is proven stopped, which the exclusive lock of `FORM_RUNTIME_MODULES` shows at startup, or when the turn is
older than five minutes, the longest deadline a coaching turn may have. That check runs at startup, when the person asks
again or opens their usage, and when their account is deleted. With `FORM_ACCOUNT_DELETION` it also runs every five
minutes. Each turn is closed by itself, so one that cannot be closed holds up nobody else. If it fails while an account is being disabled, the account
stays disabled and the deletion tries again. It runs with limits off too, so an old turn cannot block
account deletion for longer than that.

## Going back to an earlier version

Earlier versions do not close unfinished turns, and one left behind blocks that account's deletion for good. Stopping the
server normally closes every turn it started. If any may be left, for example after a crash, it says so when it stops:
start this version again, wait five minutes, stop it, and go back only when it stops without that line.

## When limits reset

- `calendar_month_account` resets at the start of the month in the time zone saved with the person's schedule, then the
  one on their activity calendar, then `fallbackTimeZone`.
- A month already in use keeps its reset time when the person changes time zone. The next month starts where that one
  ended, so moving never adds a second allowance.
- `calendar_month_zone` (`timeZone`) and `calendar_month_utc` give everyone the same reset.
- Choose the period before anyone uses coaching. An account that already has usage is refused with
  `usage_period_policy_changed` after a switch to a different period rule.

`GET /v1/usage` returns the signed-in person's limits, what is left, and `period.endMs`, the moment they reset.
