# Live coaching (off)

## Design

An authenticated phone offers audio and an event channel to Lift. Lift alone
[creates the WebRTC session](https://developers.openai.com/api/reference/resources/live/methods/create)
and owns the [sideband](https://developers.openai.com/api/docs/guides/voice-server-controls).
The phone receives SDP only after the server has saved the provider ID and
attached. The server measures one hour from admission, including negotiation,
silence and standby. Earlier provider expiry wins. Authenticated status requests
renew a short presence lease and carry remaining time, five-minute and one-minute
warnings, control state and any fixed safety reply.

One server process exclusively owns a dedicated durable SQLite journal. Reserve
before dispatch. Never retry creation after uncertain dispatch. After restart, recover known
open IDs by attaching **only to close**, even in drain mode. Keep the ID and
block a second call until the provider confirms closure. A crash between
provider acceptance and durable ID capture cannot be made atomic with HTTP.
No answer has reached the phone at that point. Keep the unknown reservation
for operator reconciliation.

A refused creation frees the account. Only a complete reply with a
[documented refusal status](https://developers.openai.com/api/docs/guides/error-codes)
(400, 401, 403, 404 or 429) that names no session counts. The caller gets
503 `live_start_refused` and can try again with a new operation ID. The refused
ID is never sent again. Server errors, other statuses, timeouts, dropped
connections, malformed success replies and any reply naming a session keep the
reservation, because that session may already be billing.

Neither client disconnect nor a close command proves billing ended.

The phone plays WebRTC audio directly. Normal conversation and interruption
stay on the media path. Client delegation asks Lift for facts, numbers, research
and plan details. The instructions require grounded facts and forbid plan changes.
No plan-writing tools are available. A missing, rejected or oversized lookup
returns an inability to check, and conversation continues.

Lift screens what the person says with the same two wording checks as text. Its
own speech gets the coach rules alone, because the wider check misreads cues
such as "Keep your chest up and squeeze".
On detection, wake the pending phone request, mute both tracks on the device
and speak the exact fixed text locally. Keep it on screen through teardown.
An explicit resume referencing that warning permits another question.
The clock keeps running during a warning. Only live media ends at the deadline.
Independently of local teardown, the stop request waits up to two seconds for
a late warning or terminal event. A fragment that never arrives, arrives after
that window, or is lost with connectivity cannot be guaranteed delivery.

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
  coaching, and return short commentary preserving qualifications
  and conflicts. That private mapping is **missing**. The provider can paraphrase
  commentary. The 500-byte bound conservatively fits a 500-token append.
- Use a qualified native client with reliable local track muting and speech,
  background and call notifications and an authenticated, non-retrying transport. Review audio consent, privacy notices and retention before release.
  This code adds no screen.

Use POST `/v1/coaching/live/session` with a fresh UUID `operationId` per attempt.
`action: 'start'` includes an audio-only `sdp` offer with an `oai-events` channel.
Apply the answer. Keep one `events` request outstanding with the last
`revision` (initially -1), wait for `session.started`, use `resume` with
`warningId` after a warning and `stop` to end. A new operation ID cannot bypass a pending call. Only `closed` confirms
termination. Never retry a lost start.
Only `live_start_refused` proves that no call was created. After ten seconds
without presence the server closes the call.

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
against provider records. Verify exact safety speech even at timeout.
Measure detection-to-mute delay and unsupported claims in a noisy gym, including
late and overlapping phrases. The model can say words before a match arrives.
Free speech cannot be checked sentence by sentence in advance. Prompting alone
cannot guarantee delegation. A transcript can omit symptoms entirely.

A sideband loss wakes the phone to mute. Reattach once and deduplicate by event
ID. Require acknowledgement of a new instruction after replay within 2.5 seconds
of last contact, inside the documented three seconds. Otherwise close. Verify
replay ordering, acknowledgement and phone mute latency before relying on this.
A lost phone control request also mutes locally. Gym noise and silence have no
transcript deadline. The phone compares delivered transcript ranges with the
server's progress. Persistent divergence, or sustained model speech without
captions, ends the call. A missing phrase on both streams can still go unnoticed.

Decide before activation: one failed `events` request (three-second deadline)
ends the whole call in the app (`live.ts`). That protects safety supervision
but may drop calls on poor gym Wi-Fi. Whether to tolerate a brief failure, and
how long to stay muted while retrying, is an open product decision.

To switch off, first stop new phone starts, then use `mode: 'drain'` with the
same credentials and storage. Restart attaches only to close pending IDs.
Investigate unresolved records with the provider, including any creation that
returned no usable ID. Verify no active sessions or charges remain before
removing the configuration. A server outage delays closure until recovery.
