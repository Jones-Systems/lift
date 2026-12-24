# Coaching usage limits

Off by default. With no setting, the server counts nothing and `GET /v1/usage` returns 404.

## Turning limits on

Set `FORM_USAGE_LIMITS` (or `usageLimits` in `createServer`) and restart. It needs the storage that
`FORM_RUNTIME_MODULES` provides; without it the server refuses to start. `node dist/src/cli.js --check-config`
validates the setting without starting anything.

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

Every value is required and none has a default. `live_voice_ms` must be exactly 9,000,000 (150 minutes), the cap
the ledger already enforces. One set of limits applies to every account that holds the capability.

This setting limits coaching; it does not switch coaching on. The composition that mounts the coaching provider
receives the server's ledger in `forTurn(scope, turn, ledger)` and passes it to `createStandardTurnUsageBinding`.
The deployed server has no such composition yet, and the `FORM_RUNTIME_MODULES` startup path refuses one.

## What counts

- One coaching message is charged when the coach's written reply is returned, even if its speech could not be made.
- A turn that returns no written reply is not charged: it failed, was cancelled, ran past the deadline, was cut off by a
  restart, or its reply was too large to send. Cancelling gives the message back at once, even if the provider never
  finishes; a result that arrives later is ignored.
- A turn holds its unit while it runs, so two turns at once cannot both use the last one.
- Each turn needs one `Idempotency-Key`. Sending the same key again neither runs nor charges the turn again. The server
  does not keep replies, so a repeated key cannot return a lost reply; asking again is a new turn. The answer to a
  repeated key says whether the first turn was charged, was not charged, or is not decided yet.
- A reply that was finished but lost on its way to the phone is charged.

## When limits reset

- `calendar_month_account` resets at the start of the month in the time zone saved with the person's schedule, then the
  one on their activity calendar, then `fallbackTimeZone`.
- A month already in use keeps its reset time when the person changes time zone. The next month starts where that one
  ended, so moving never adds a second allowance.
- `calendar_month_zone` (`timeZone`) and `calendar_month_utc` give everyone the same reset.
- Choose the period before anyone uses coaching. An account that already has usage is refused with
  `usage_period_policy_changed` after a switch to a different period rule.

`GET /v1/usage` returns the signed-in person's limits, what is left, and `period.endMs`, the moment they reset.
