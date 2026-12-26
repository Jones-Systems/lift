# Live coaching (off)

## Design

An authenticated phone offers audio and an event channel to Lift. Lift alone
[creates the WebRTC session](https://developers.openai.com/api/reference/resources/live/methods/create)
and owns the [sideband](https://developers.openai.com/api/docs/guides/voice-server-controls).
The phone receives SDP only after the server has saved the provider ID and
attached. The server measures one hour from admission, including negotiation,
silence and standby. Earlier provider expiry wins. Authenticated status requests
renew a short presence lease and carry remaining time, five-minute and one-minute
warnings, playback decisions and any fixed safety reply.

One server process exclusively owns a dedicated durable SQLite journal. Reserve
before dispatch. Never retry creation after uncertain dispatch. Recover known
open IDs by attaching **only to close**, even in drain mode. Keep the ID and
block a second call until the provider confirms closure. A crash between
provider acceptance and durable ID capture cannot be made atomic with HTTP.
No answer has reached the phone at that point. Keep the unknown reservation
for operator reconciliation. Neither client disconnect nor a close command
proves billing ended.

Use client delegation. Only Lift may supply grounded coaching text. Keep remote
playback gated, screen rolling input and output independently with the shared
safety rules, and terminate on lost supervision. A fixed reply travels outside
model audio and survives call teardown. Tests use synthetic events, an injected
clock, the real route and an isolated journal. Real provider timing, transcript
accuracy, audio isolation and native compatibility require separate qualification.

## What to supply

- Use one server with account lifecycle enabled, a stable authentication secret,
  and private, durable writable storage next to the account database. Keep its
  `.live` journal with it. A second process cannot take over the file. Do not
  rotate secrets, restore snapshots or discard the journal with sessions open.
- Supply `ServerConfig.liveCoaching` in the trusted server composition. Set
  `apiKey` from protected project credentials, `model` (target `gpt-live-1.2`),
  `voice`, `authorized` (consent and entitlement), `grounding` and finally
  `mode: 'accept'`. There is no CLI or public environment switch. Without
  configuration no Live routes, journal, timers or provider requests exist.
- The grounding hook must map transcript context to a reviewed retrieval
  request, supply the same currentness and disclosure guards as standard
  coaching, and select a short approved spoken answer preserving qualifications
  and conflicts. That private mapping is **missing**. Missing evidence, gaps or
  rejected disclosure end the call. A model-generated claim cannot grant itself
  permission to play.
- Use a qualified native client with a muted remote track, local speech,
  interruptible mono PCM16LE playback at 24 kHz and an authenticated, non-retrying
  transport. Review audio consent, privacy notices and retention before release.
  This code adds no screen.

Use POST `/v1/coaching/live/session` with a fresh UUID `operationId` per attempt.
`action: 'start'` includes an audio-only `sdp` offer with an `oai-events` channel.
Apply the answer. Keep one `events` request outstanding, wait for
`session.started`, use `interrupt` to discard interrupted speech and `stop` to
end. A new operation ID cannot bypass a pending call. Only `closed` confirms
termination. Never retry a lost start. After ten seconds without presence the
server closes the call.

## Time and cost

Usage limits stay off. Live never reads or debits coaching messages. The server
rejects accepting Live alongside enabled limits until an independent time policy
is selected. The existing ledger requires 9,000,000 ms per period. If adopted,
reserve time against the remaining period allowance, stop at the earlier of the
hour and exhaustion, and settle by period with trusted evidence. Decide how to
handle period crossings, standby, prepayment and missing evidence first. The
synthetic allocation helper is insufficient for production settlement.

[WebRTC initialization](https://developers.openai.com/api/docs/guides/voice-webrtc)
can incur 15 credited seconds. Speech wakes inference and 30 idle seconds return
it to standby. Muting does not stop the clock. The journal records the final
[cumulative billable seconds](https://developers.openai.com/api/reference/resources/live/sideband-websocket)
and optional active and paused components, never sums updates or infers elapsed
time from them. No conversation content is stored.

## Qualification and shutdown

With separate approval and a real key, check creation, standby wake, restricted
events, delegation timing, repeated interruptions, transcript loss, expiry,
one-hour cutoff, revocation, deletion, phone calls, restart and final charges
against provider records. Verify exact safety speech even at timeout. Reflected
audio is held until the output transcript matches the entire approved response.
This adds latency. Model paraphrases can stop the session. Missing, late or
incorrect transcripts, timestamp alignment and dropped frames can still cause
missed warnings or incorrect playback. These properties remain unproven.
Keep disabled unless device and provider tests establish acceptable behavior.

To switch off, first stop new phone starts, then use `mode: 'drain'` with the
same credentials and storage. Restart attaches only to close pending IDs.
Investigate unresolved records with the provider, including any creation that
returned no usable ID. Verify no active sessions or charges remain before
removing the configuration. A server outage delays closure until recovery.
