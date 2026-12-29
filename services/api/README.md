# Form private API

One Node 24+ Hono process with Better Auth 1.7.7 and better-sqlite3 13.0.3. This module owns source and deterministic synthetic verification. Service activation, provider provisioning, live migration and native delivery belong to the parent continuity owner.

## Build and checks

Run from `services/api`, under the parent’s exclusive serial check window and fresh same-host admission:

```sh
node scripts/install.mjs
npm run build
npm test
node scripts/audit.mjs
```

`npm run build` also needs private research files. Without them, use `npm run build:server`, described in the repository's BUILD.md.

Installation runs `npm install --no-fund --no-audit` with a unique cache and `TMPDIR` below `.scratch`, removed on success, failure and handled cancellation. `node_modules` and `dist` are intentional task outputs, reused across checkpoints. Tests allocate unique `.scratch/http-*` and `.scratch/migration-*` roots, close database/listener handles and remove their exact root in `finally` and on SIGINT/SIGTERM. Unconditional host/process termination cannot run cleanup. Production audit evidence is retained in `evidence/npm-audit-production.json`; the script never applies updates. No `/tmp` scratch is required.

`createServer(config)` is exported by `src/server.ts` / `dist/src/server.js`. It returns `app`, `auth`, `domain`, `db`, `handleRequest(request, directPeerAddress)`, `migrationBackups`, `stop(waitMs)` and `close()`. `handleRequest` removes forwarded-IP headers and counts request limits by the direct peer address, or by the visitor address from a configured `trustedProxy`. Use it for an actual HTTP listener; `app.fetch` is the framework seam. On SIGINT or SIGTERM the CLI refuses new requests, gives running ones five seconds, closes the database and exits. A stop during startup closes the database without serving.

## Runtime configuration

The CLI requires these environment values; it neither searches for credentials nor installs a service:

| Variable | Contract |
| --- | --- |
| `FORM_DATABASE_PATH` | Absolute durable SQLite file outside API source and the Form application checkout, e.g. `/path/to/Form`. Existing path symlinks are resolved; an unrelated ancestor dotfiles repository does not define the application boundary. |
| `FORM_BASE_URL` | Exact origin: `http://localhost:8766` for the parent’s private route |
| `BETTER_AUTH_SECRET` | Explicitly supplied high-entropy secret of at least 32 characters; keep stable across restarts |
| `FORM_HOST` | Explicit listener address, which must be an address of this computer; parent’s private route is `127.0.0.1`; default `127.0.0.1` |
| `FORM_PORT` | Integer TCP port; default `8766` |
| `FORM_RELEASE_ID` | Optional name of the running release, such as a commit ID: up to 64 letters, digits, dots, underscores, plus signs or hyphens. `/health` returns it as `release`, or `unknown` when unset |
| `FORM_REGISTRATION` | Strict JSON `{"mode":"closed"}` (default), `{"mode":"open"}` for public email and configured social signup, or `{"mode":"allowlist","emails":["approved@example.invalid"]}` |
| `FORM_PROMOS` | Strict JSON array of `{code,entitlement:"form_plus",days,maxRedemptions,expiresAt}`; default empty |
| `FORM_PLUS_PREVIEW_ACCOUNT_IDS` | Optional server-only JSON array of up to five distinct lowercase Form account UUIDs from `GET /v1/me`. Omit it or use `[]` to disable the preview. Keep the list private. |
| `FORM_SOCIAL_PROVIDERS` | Strict JSON with optional `google`, `facebook` and `apple` entries. Each requires `clientId` and `clientSecret` and accepts `disableSignUp`. Apple also accepts `appBundleIdentifier`. Defaults to `{}`. |
| `FORM_LIBRARY_ROOT` | Optional absolute directory of published article JSON files. See [Public Library](#public-library). |
| `FORM_WEB_ROOT` | Optional absolute directory path. At startup the server reads `live-manifest.json` and serves only the listed files and routes. The API and health routes take priority. |
| `FORM_REQUIRE_SUBSCRIPTION` | Set to `true` to require active `form_plus` access on workspace endpoints of an API-only server. Serving a live site with `FORM_WEB_ROOT` always enables this check. An active purchase or promo grant qualifies. Account settings, export, deletion, billing and redemption keep their own availability rules. |
| `FORM_WEB_TEST_COMMERCE` | Optional [persistent test configuration](src/integration/commerce/persistent-test-admission.ts). Startup validates the JSON and `--check-config` reports readiness without values. This setting enables neither checkout nor charges. |
| `FORM_BROWSER_ORIGINS` | Strict JSON array of up to20 unique exact canonical HTTPS browser origins; default `[]`; no credentials/path/query/fragment/wildcard. HTTPS browser/API transport and actual cookie behavior must be qualified before web credentials are enabled |
| `FORM_TRUSTED_PROXY` | Optional strict `{addresses,header?}` for a reverse proxy in front of the server, e.g. `{"addresses":["127.0.0.1"]}`. `addresses` is 1 to 8 exact IPs the proxy connects from; `header` is `x-forwarded-for` (default) or `x-real-ip`. Absent means limits use the direct peer address, so everyone behind one proxy shares them. When set, a request from a listed address is counted by the last address in that header, and that visitor address is also stored on the session row (`session.ipAddress`) when they sign in; anything else, or a missing or malformed value, uses the direct peer. The proxy must append to or overwrite the header itself; if it passes a visitor’s own header through unchanged, visitors can choose their address. Behind several proxies only the last hop is read. Any process that can connect from a listed address is trusted |
| `FORM_PHONE` | Optional strict server-only managed Verify configuration; see [phone contract](phone.md). Absent means no SMS/check effects |
| `FORM_CREDENTIAL_MAIL` | Optional strict `{provider?:"postmark"\|"resend",apiKey,from}`; `provider` defaults to `postmark` and `from` is a bare address the provider has verified. Absent means no password-reset or email-change mail, and the app hides **Forgot password?**. Each code is sent once with a 10-second limit; a failure logs only the provider and status |
| `FORM_APPLE_PURCHASES` | Optional strict `{bundleId,products,environment?:"Sandbox"}` configuration; see [purchase contract](purchases.md). Absent means no purchase grants |
| `FORM_USAGE_LIMITS` | Optional strict `{policy,grants}` for coaching usage limits; see [usage limits](usage-limits.md). Needs `FORM_ACCOUNT_DELETION` or `FORM_RUNTIME_MODULES`. Absent means nothing is counted or limited and `GET /v1/usage` does not exist |
| `FORM_GROK_STT_ENABLED` | Default disabled; only literal `true` enables the supplied Grok adapter. Enabling is a separately authorized provider-usage effect |
| `FORM_ACCOUNT_EXPORT` | Boolean, default `false`. Set to `true` for password-authorized `POST /v1/me/account-export`. Requires the separate ledger configured and set up under `FORM_ACCOUNT_DELETION`. Use `"acceptRequests":false` there to keep new deletion requests off. |
| `FORM_ACCOUNT_DELETION` | Absent by default, which leaves account deletion off. Strict JSON `{"ledgerPath":"/absolute/path/ledger.sqlite","acceptRequests":true}` lets eligible people delete their account in the app. See [Account deletion](#account-deletion) |
| `FORM_STARTER_FIRST_PLAN` | `true` or `false` (default). `true` lets the app ask for a starter plan made from a person's details. While it is off, every attempt ends with a message that starter plans are unavailable |
| `FORM_RUNTIME_MODULES` | Optional strict `{"version":1,"mode":"private-modules","authorityDirectory":"/absolute/path/authority","authorityId":"<UUID>","ownerUid":1000,"publicLifecycle":"disabled","communityLimiter":"bounded-single-process-v1"}`, with an optional `"activity":"on"` or `"off"`. Absent means the runtime modules are off. `authorityDirectory` is outside the server's folder and apart from the database and its backups. `ownerUid` has to be 1000, and that user has to run the server and own the database and that folder. After a kill or a restore, see [Unlocking a server with runtime modules](#unlocking-a-server-with-runtime-modules) |
| `FORM_APPLE_SANDBOX_CHECKOUT` | `true` or `false` (default). `true` turns on Apple Sandbox checkout and also needs `FORM_APPLE_PURCHASES` and `FORM_RUNTIME_MODULES` |
| `FORM_GROK_STT_KEY` | Explicitly supplied xAI key, only needed when Grok is enabled; never sent to the app |

When a setting is wrong, `node dist/src/cli.js --check-config` and startup name the first one and what it accepts, never its value.

`--check-config` also makes the server's own checks on what the settings point to: the database path, the `backups` folder if an upgrade is due, an existing database's history, tables and integrity, whether `FORM_PROMOS` gives a known code other terms, the account deletion ledger, and whether `FORM_HOST` is an address of this computer. It changes nothing, leaves no file behind and works while the server runs. With account deletion on it refuses until the [set-up](#account-deletion) is done, just as the server does. It does not look for a port that is already in use, and it checks only the settings of runtime modules.

A name that starts with `FORM_` and is not a setting, such as a misspelled one, gets a warning at startup and in the check. The server still starts.

When the server does not start, `Form did not start:` gives the reason in Form's own words. Anything else, such as an error from SQLite, is a `Form stopped` line with only its code and place, because its message could repeat a value.

When it is ready, the server prints `Form is ready on http://127.0.0.1:8766` with the address it really listens on. If it cannot listen, `Form listener failed:` says why. `/health` answers from the same moment.

An unexpected error writes one line to standard error: `Form unexpected error` and JSON with `time`, a random `reference`, `method`, the `route` pattern and the `error` code or class. It never holds the message, address, body or anything about the person. An `internal_error` answer carries the same `reference`. Each kind of failure logs at most 5 times a minute and the server at most 60; `skippedBefore` on the next line counts what was left out, and an answer whose line was left out has no `reference`.

Better Auth prints raw errors to the console, so its calls run inside `errorLog.quietly`, which turns them into the same line. Wrap any new Better Auth call the same way, and write Form's own lines with `writeLine`. If the server stops on an unhandled error, it prints one `Form stopped` line with the time, the error code or class and, when known, `at`: where in `dist` Form's code failed.

No promo is invented or enabled by default. Promo terms are immutable once configured, code comparison is case-insensitive, and capacity and grant insertion commit together. A matching replay returns the original grant; a new key cannot redeem the same promo twice for one account. Removing a promo from configuration does not revoke previously retained terms or grants; operational revocation needs an explicit future contract. No payment is charged.

The base origin and `formprivacy://` are trusted exactly. Additional `trustedOrigins` are strict canonical HTTPS browser origins, configured by `FORM_BROWSER_ORIGINS` or the server factory; malformed/non-HTTPS origins and wildcards are rejected before opening storage. The current API base and approved native scheme remain built-in. CORS exposes `set-auth-token` only to an allowed origin. Better Auth’s origin/CSRF checks remain enabled and cookie caching is disabled. Cookie-authenticated domain mutations require an allowed Origin; native signed bearer requests work without a browser Origin. Cookies retain Better Auth’s HttpOnly/SameSite=Lax defaults and Secure behavior derived from an HTTPS API base. Credentialed CORS is not a cross-site cookie override or TLS provisioning: use a qualified same-site HTTPS browser/API topology, or separately decide and test a different cookie topology before enabling browser credentials. The loopback tests send cookies explicitly and do not prove an actual browser cookie store or HTTPS deployment. Tailscale protects the parent’s private transport; this source does not provision Tailscale, certificates, DNS or public routes.

Parent-owned service template (review and recheck paths/address before activation):

```ini
[Unit]
Description=Form private API
After=network-online.target

[Service]
Type=simple
WorkingDirectory=/path/to/Form
EnvironmentFile=/path/to/Form
ExecStart=/absolute/verified/node dist/src/cli.js
UMask=0077
Restart=on-failure
RestartSec=5
TimeoutStopSec=15
NoNewPrivileges=true

[Install]
WantedBy=default.target
```

The parent owns `/path/to/Form`, the state directory, restricted environment-file creation and unprivileged user-service lifecycle. The builder performs none of these operations. Node executable must be resolved by the operator rather than copied from an unverified example. Idle serving, request work and client rendering are separate workloads; no CPU usage promise is made.

## Native API contract

**Facebook Limited Login.** A Facebook entry in `FORM_SOCIAL_PROVIDERS` enables browser redirects by default.
To also accept Limited Login, set `facebook.limitedLogin` to `true` with the numeric Meta app ID as the
`clientId` string and keep `clientSecret` on the server. Check for `authentication.facebook.nativeChallenge`
equal to `"nonce-v1"` in `GET /v1/capabilities` before starting. The status remains `configured_unverified`.

Send `{}` to `POST /api/auth/facebook/challenge`. Pass the returned `nonce` unchanged to Limited Login and
request email permission. Send `{"provider":"facebook","idToken":{"token":"<authentication JWT>","nonce":"<same nonce>"}}`
to `POST /api/auth/sign-in/social` on the same server instance. A nonce expires after five minutes and is
spent on the first verification attempt. Start again with a new nonce after failure or a server restart.
Use the signed `set-auth-token` header for the Form session. The server rejects Graph access tokens on
this route and stores no Facebook tokens. New accounts require an invitation and sign-up must be enabled.
Returning members sign in by Facebook subject. Matching email alone never links accounts.

`POST /api/auth/sign-up/email` accepts `{name,email,password,callbackURL?,rememberMe?}` and `sign-in/email` accepts `{email,password,callbackURL?,rememberMe?}`. Passwords are 12–128 characters. Registration is independently gated in the route and auth user-creation hook. Read the signed `set-auth-token` response header and keep it in native SecureStore. Supply `Authorization: Bearer <signed-token>` on domain requests. The JSON body’s raw `token` is deliberately rejected by `bearer({requireSignature:true})`. `POST /api/auth/sign-out` revokes that session. Neither an email claim nor a client account ID creates a Form identity; the verified auth user maps to one immutable Form account.

Domain JSON resources are returned directly. Lists use `{items}`. Failures use `{error:{code,message,details?}}`. Missing/cross-account private resources return the same `404 not_found`. Strict schemas reject ownership, privilege, verification, payment and unknown fields. JSON requests are at most 64 KiB. Numeric canonical units are centimetres and kilograms; display-unit preferences never reinterpret stored kilograms.

Never add a field to a reply that confirms a purchase, an account deletion, a consent, a saved measurement, plan, workout or set, or an applied coaching change. An older app doesn’t know the field, and it could contradict the rest, so the app refuses such a reply. Give the request a new version that only newer apps send. The tests of these replies compare every field.

| Routes | Request/response contract |
| --- | --- |
| `GET /v1/capabilities` | Public readiness report; source configuration alone never reports a provider as verified |
| `GET /v1/me` | `{accountId,appAccountToken,profile,preferences,onboarding}`, plus `firstPlanPending: true` while the starter plan is on, setup is finished, and the account has no plan and no final refusal of one for its current details |
| `GET /v1/me/settings` | Sanitized own identity/methods and supported Form-session actions; deletion unavailable unless [configured](#account-deletion), reminders preference-only, body privacy awaiting separate contract |
| `GET/PATCH /v1/me/profile` | `{revision,name,age,heightCm,weightKg,trainingBackground,injuryHistory,goals}`; PATCH sparse fields plus `expectedRevision` |
| `GET/PATCH /v1/me/preferences` | `{revision,appMode:"basic"|"advanced",loadUnit,heightUnit,coachVoice,communication,trainingDaysPerWeek,sessionMinutes,equipment,remindersEnabled}`; PATCH sparse fields plus `expectedRevision` |
| `GET/PATCH /v1/me/onboarding` | `{revision,step,answers,preferences,status,completedAt}`; PATCH `{expectedRevision,step,answers?,preferences?}` merges drafts |
| `POST /v1/me/onboarding/complete` | `{expectedRevision}`; atomic merge of draft profile/preferences and explicit completion |
| `GET /v1/exercises[/:exerciseId]` | Shared immutable catalog with provenance, required constraints and replaceable general-fitness cues |
| `GET/POST /v1/plans`, `GET/PATCH /v1/plans/:planId` | `{id,revision,name,minutes,items,archived,createdAt,updatedAt}`. Creation `{name,minutes,items:[{id,exerciseId,setTarget,repMin,repMax,targetKg}]}`; patch sparse fields plus revision |
| `POST /v1/plans/:planId/archive` | `{expectedRevision}`; creates a retained archived revision |
| `POST /v1/workout-sessions` | `{planId,expectedPlanRevision}`; snapshot plan and ordered exercise occurrences |
| `GET /v1/workout-sessions/:sessionId` | `{id,revision,planId,planRevision,status,planSnapshot,occurrences,sets,startedAt,completedAt}` |
| `POST /v1/workout-sessions/:sessionId/sets` | `{expectedRevision:sessionRevision,occurrenceId,setNumber,reps,weightKg,status:"draft"|"confirmed"}` returns `{set,sessionRevision}`. To add as the next set, send `{next:true,id,occurrenceId,reps,weightKg,status}` instead: see below |
| `PATCH /v1/workout-sessions/:sessionId/sets/:setId` | `{expectedRevision:setRevision,reps,weightKg,status}` returns `{set,sessionRevision}` |
| `POST /v1/workout-sessions/:sessionId/sets/:setId/void` | `{expectedRevision:setRevision}` returns `{set,sessionRevision}`; retains the original and corrected revisions |
| `POST /v1/workout-sessions/:sessionId/complete` | `{expectedRevision:sessionRevision}` returns session; never implicitly confirms drafts |
| `GET /v1/history?limit=20&before=...` | `{items,nextBefore}`; `nextBefore` is an opaque compound cursor, passed unchanged as `before`; limit 1–50; compressed with gzip for a client that accepts it |
| `GET /v1/stats` | Confirmed-set totals and per-exercise volume; only `confirmed` counts, including active sessions. Volume is kg-repetitions; completed-session count is separate |
| `GET/PATCH /v1/exercises/:exerciseId/cue-preferences` | Personal `{revision,kept,rejected,order,replacementRequested}` plus immutable `requiredConstraints` and `availableCues`; request cannot rewrite/reject required constraints |
| `GET /v1/entitlements`, `POST /v1/promo-redemptions` | Redemption `{code}` returns `{grant,charged:false}`; entitlement response `{accountId,appAccountToken,grants,active,purchases}`; active grants are server-authoritative and Apple non-consumable expiry is nullable |
| `GET /v1/me/plus-preview`, `POST /v1/me/plus-preview` | Both return `{accountId,eligible,skipped}` for the signed-in account. GET also returns `requiresPlus: true` for eligible accounts that have not chosen Skip when plans require Plus. Only send POST on Skip, with `Idempotency-Key` and exactly `{accountId}`. An account mismatch or missing eligibility returns 403. |

Listing an account makes Skip available. The first Skip adds a persistent `form_plus` grant with source `preview`, environment `zero_charge` and `expiresAt: null`. No payment, subscription or promo code is involved. Removing the ID and restarting the server withdraws that grant even on a retry. The Skip record stays in the account history, so re-listing the same account restores its preview.

`Idempotency-Key` is required for every domain POST command and every set PATCH; Better Auth owns its separate `/api/auth` contract. Keep the caller’s key and payload unchanged after an uncertain response. Receipts retain `(account,operation,key,intent hash,result)` indefinitely in this first version. Authentication and parent/child authorization happen before receipt replay. Changed intent returns `409 idempotency_mismatch`. A refusal with `final: true` in its error is itself saved as the key’s receipt: every repeat gets the same answer, and nothing is ever saved under that key. After a lost reply, any other refusal leaves the first attempt unresolved. Stale mutation returns `409 stale_revision`; refresh before composing a new edit. Plan item IDs must be unique within a plan and cannot later identify a different exercise. Session occurrence IDs distinguish repeated exercises. A voided set remains retained and cannot be restored by ordinary PATCH; corrections preserve audit revisions.

**Add as the next set.** With `next:true` the caller names the set by a UUID of its own and sends neither a set number nor a revision. The server gives it the number after the highest one the movement has used, removed sets included, and checks the limit of 100 in the same transaction. Another device's changes therefore never refuse it; only a finished workout (`409 session_completed`), the limit (`409 set_limit_reached`) or invalid fields do. The same key returns the same set, also after the workout is finished. Reusing a set's ID under another key returns `409 set_id_exists`, and the ID in a later read shows that the set was saved. Source-plan sets take the same fields with their `schema` and `performance`. The numbered form is unchanged for earlier apps. A server from before this form answers it with `422 invalid_request` and saves nothing.

Catalog names come only from Open Mat `apps/form/src/variants/a/generatedfixtures.ts` at imported source commit `9d3523697a0d1348c7a68e2178f4d1ec0d7813f0`. Provenance includes the source fixture item ID. API IDs are new stable canonical IDs, never reused. Retirement is a one-way database flag through a reviewed operator migration, not an account-level API. Retired exercises remain in historical snapshots/catalog and cannot be newly assigned to a plan. No demo account, performance, plan, workout history, or clinical/research instruction is seeded. General cues authored here do not promote retained scientific claims or prove movement-engine integration.

## External seams and remaining qualification

Google, Apple and Facebook are wired to Better Auth through bounded configuration, including its provider-token lifecycle. Configuration reports `configured_unverified`; actual native OAuth/client audience, Apple bundle/nonce checks, callback provisioning and on-device flows require separate activation tests. Automatic email account linking is disabled. Open registration needs no address list. Reserved phone addresses remain unavailable to email and social signup. Email signup allows ten attempts per minute per client address. The managed [phone login module](phone.md) is composed into the actual auth handler, including durable bound challenges and the strict approved-subject creation guard. Its default is `unconfigured`; strict explicit provider configuration reports only `configured_unverified`. There is no fake OTP endpoint, real SMS qualification or automatic identity linking. Email recovery is also unconfigured by default; `FORM_CREDENTIAL_MAIL` reports only `configured_unverified`, and real delivery needs its own qualification. A reset answers every wrong, expired, exhausted or ineligible attempt with the same `INVALID_OTP`, so it never shows which emails have a password. Asking again while a code is live resends that same code for another 10 minutes, up to 30 minutes after it was first issued, and keeps its used attempts, so limited, refused or late mail cannot cancel a code already received. Requests for one person run in turn, so simultaneous ones send the same code. One that waits more than 10 seconds is refused with 503 `credential_request_busy` and never runs. Changing `BETTER_AUTH_SECRET` ends live codes; asking again issues a new one.

`POST /v1/transcriptions` accepts an authenticated `audio/wav` body and an idempotency key. The dormant adapter validates RIFF/WAVE, mono signed 16-bit PCM at a permitted sample rate, 2 MiB maximum and 60 seconds maximum, then claims a durable attempt before upload. It sends one multipart request to `https://api.x.ai/v1/stt` with `model=grok-voice-transcribe-2.0`, `language=en`, `file`, bounded response and a 30-second deadline. It stores text/outcome, never audio or provider keys. Success returns `{id,status:"succeeded",text,errorCode:null}`. `GET /v1/transcriptions/:attemptId` is private. Ambiguous send/response produces `409 transcription_outcome_unknown` with `attemptId`; restart or replay cannot upload the same attempt again. Tests use an injected synthetic fetch only. Key, usage authorization, budget and a real bounded transcription are absent; activation is unproved.

`POST /v1/purchases/apple/verify` accepts exactly `{transactionId,productId,jwsRepresentation,idempotencyKey}`. A supplied `Idempotency-Key` header must match. Malformed requests fail with `422`; valid requests fail closed with `501 purchase_verification_unconfigured` when configuration is absent. Explicit Sandbox composition uses Apple's pinned library 3.1.0 to verify the certificate chain/signature, bundle/environment, product allowlist and immutable account token before the module's atomic private ledger/receipt grant. Decisions are `delivered`, `rejected` or `unknown`; native finish follows only a matching committed receipt. No runtime synthetic verifier is accepted. Offline verification does not discover unreceived refunds or current certificate revocation. Production purchases, server notifications/history, grace periods and a real signed positive Sandbox proof remain unqualified. See the exact [purchase contract and limits](purchases.md).

`appAccountToken = accountId` is the server-created immutable UUID shared across native and website consumers. Automatic email-equality linking stays disabled. `/v1/entitlements` combines active preview, promo and cryptographically verified Sandbox grants with their sources. A historical receipt never overrides expiry or revocation. Website billing ingestion is not implemented here. Basic/Advanced is one account-wide presentation preference, defaults to Basic, uses optimistic revisions and does not change entitlement authority or discard stored workout data. `remindersEnabled` is a saved preference; device permission, scheduling and delivery are separate. Account deletion and sensitive body retention require their own supported lifecycle contracts; ordinary document history is not a no-save store.

## Migrations, backup and recovery

Every SQLite connection uses foreign keys, WAL, `busy_timeout=5000` and `synchronous=FULL`. Migrations are ordered and checksummed; missing/unknown/changed applied migrations stop startup. The pinned auth schema is checked against Better Auth’s own migration inspection and mismatches require a reviewed migration, rather than an automatic unversioned auth change.

Before each pending migration on an existing database, SQLite’s backup API writes a unique `backups/before-<version>-<uuid>.sqlite` beside the live file. The copy is written in a private folder and checked for integrity/foreign keys, and gets that name only then, before migration begins. Migration SQL, ledger and verification are transactional. Backups remain intentional operator-owned recovery artifacts. Current additive migrations: 1 auth/domain, 2 query indexes/history protection, 3 transcription attempts and immutable histories/snapshots, 4 one-way catalog retirement, 5 phone subjects/challenges, 6 Apple Sandbox ledger/receipts, 7 legacy preferences receive Basic mode with retained history and a new revision. Starting an already-current database creates no new migration backup and does not reset seeded entries or durable account data.

Operator commands after separate scope/target verification:

```sh
node dist/src/storage-cli.js check /path/to/Form
node dist/src/storage-cli.js backup /path/to/Form /new/backup/file
```

`check` accepts a database only if the server would: the exact migration history, every table, index and trigger those migrations make, and SQLite's own integrity and foreign-key checks. `backup` makes the same check first, copies into a private folder, verifies the copy, and only then gives it its name. It never replaces anything, even if two backups want the same name at once. A database with [account deletion](#account-deletion) on needs its ledger in both commands; see [Backing up](#backing-up). Other databases newer than version 7 belong to the runtime modules, and these commands refuse them. Do not copy just a live WAL-mode database file as a backup. There is no live restore/reset endpoint or destructive migration helper. On startup/migration failure keep the service stopped, preserve the database and backups, and reconcile state. Recovery requires a parent-selected backup, stopped API, new isolated destination, integrity/foreign-key checks and synthetic auth/profile/history readback with outbound provider work disabled. Switching a service to a restored database or reverting source is a separately bound operational effect; the builder does not replace/delete live state or assume old source can read a newer schema. Keep the auth secret and source revision binding stable for meaningful session recovery.

Going back to a server from before saved refusals (`final: true`, December 2026) loses nothing, but that server can't read a saved refusal of a first plan. For an account that has one, repeating that request gives `503 first_plan_receipt_invalid`, and exporting the account's data gives `503 account_export_invalid_data`. Both work again once the newer server is back. These are the accounts concerned:

```sql
SELECT DISTINCT account_id FROM command_receipts WHERE operation='plan.first' AND status>=400;
```

### Unlocking a server with runtime modules

With `FORM_RUNTIME_MODULES`, the server records in `authorityDirectory` which database it uses and how it closed. After a hard kill or a power cut it stays locked on purpose, and it refuses a database file that was put in place of the one it knows. `prepare-admission` tells it that you have checked this and that it may start.

1. Make sure the old server is stopped and cannot come back by itself. The command cannot check that: `oldWriterStopped` below is your statement.
2. Copy the database, its `-wal` and `-shm` files and `authorityDirectory` to a safe place. Leave the originals where they are.
3. Only to go back to a backup: put it at the path in `FORM_DATABASE_PATH`, owned by the server's user, with `chmod 600` and no `-wal`, `-shm` or `-journal` file beside it. Do this after a normal stop; after a kill, unlock the current database first. Keep today's `authorityDirectory`, because it lists the closed accounts. The server refuses to start with a backup that does not have one of those accounts at all.
4. Run this in `services/api` as the server's user, with the server's own `FORM_DATABASE_PATH` and `FORM_RUNTIME_MODULES` exported. `MODE` is `recovery` after a kill and `restore` for a backup. Write your own `REASON` and `PROVENANCE`.

```sh
export MODE=recovery REASON='The server was killed' PROVENANCE='The same database as before'
input=$(node --input-type=module <<'EOF'
import { createHash, randomUUID } from 'node:crypto';
import { copyFileSync, existsSync, lstatSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import Database from 'better-sqlite3';

const { FORM_DATABASE_PATH: mainPath, MODE: mode, REASON: reason, PROVENANCE: provenance } = process.env;
const configuration = JSON.parse(process.env.FORM_RUNTIME_MODULES), folder = configuration.authorityDirectory;
const json = path => JSON.parse(readFileSync(path, 'utf8'));
const digest = path => createHash('sha256').update(readFileSync(path)).digest('hex');
const identity = path => {
  const { dev, ino, uid } = lstatSync(path, { bigint: true });
  return { device: String(dev), inode: String(ino), uid: Number(uid) };
};
const previous = json(join(folder, 'admission.json')), signature = join(folder, 'owner.lock', 'owner.json');
const wal = `${mainPath}-wal`, shm = `${mainPath}-shm`;

// What the database will be once its log is written into it, worked out on a private copy.
let expectedCandidateDigest = digest(mainPath);
if (existsSync(wal)) {
  const room = mkdtempSync(join(dirname(mainPath), '.unfinished-')), copy = join(room, 'copy.sqlite');
  try {
    copyFileSync(mainPath, copy);
    copyFileSync(wal, `${copy}-wal`);
    const db = new Database(copy);
    db.pragma('wal_checkpoint(TRUNCATE)');
    db.close();
    expectedCandidateDigest = digest(copy);
  } finally { rmSync(room, { recursive: true, force: true }); }
}
console.log(JSON.stringify({
  configuration, mainPath, mode, operationId: randomUUID(), reason, provenance, oldWriterStopped: true,
  expectedRevision: previous.revision, expectedGeneration: previous.databaseGeneration,
  expectedPredecessorDigest: previous.closedDigest, expectedCandidateDigest,
  ...(existsSync(signature) && lstatSync(signature).size ? { priorLock: json(signature) } : {}),
  ...(existsSync(wal) ? { recoverySource: {
    mainDigest: digest(mainPath), main: identity(mainPath), walDigest: digest(wal), wal: identity(wal),
    ...(existsSync(shm) ? { shm: identity(shm) } : {}),
  } } : {}),
}));
EOF
) && node dist/src/storage-cli.js prepare-admission "$input"
```

It prints `{"action":"prepare-admission","prepared":true,"listener":false}`. Then start the server as usual. That start signs everyone out and ends sign-in codes and confirmations that were under way.

| Input | What it is |
| --- | --- |
| `configuration`, `mainPath` | What `FORM_RUNTIME_MODULES` and `FORM_DATABASE_PATH` hold |
| `mode` | `recovery` for the same database after a kill, `restore` for a backup in its place |
| `operationId` | A new UUID |
| `expectedRevision`, `expectedGeneration`, `expectedPredecessorDigest` | `revision`, `databaseGeneration` and `closedDigest` from `admission.json`, so an outdated input is refused |
| `expectedCandidateDigest` | SHA-256 of the database, once its `-wal` file is written into it |
| `reason`, `provenance` | Why, and where the database comes from: up to 256 characters each, without names or email addresses |
| `oldWriterStopped` | Only `true`: you made sure that the old server is stopped |
| `priorLock` | What `owner.lock/owner.json` holds; leave it out if that file is missing or empty |
| `recoverySource` | Only if there is a `-wal` file: SHA-256 and identity (device, inode and user) of the database and of that file, and the identity of the `-shm` file if there is one. Only for `recovery` |

If the command refuses, the server stays locked. Look at the reason, then run the whole block again, because it reads everything anew. `Unknown lock content retained` names a file in the lock that the server did not make. Nothing in the lock is removed until you have looked at that file and moved it away.

### Schedule documents

A schedule is one revisioned `documents` row. Passed days, and sessions whose workout has started, are written into it as records before each change; the dated changes and weekly saves decide only later days. Schedules written by the previous server open unchanged. **The previous server cannot open a schedule this one has written** (`503 stored_schedule_invalid`). Deploy the API before the app, and read [Schedule rollout and rollback](../../BUILD.md#schedule-rollout-and-rollback) before rolling back.

## First-user cohort report

After compiling, one command shows how far each sign-up week got. Give it the absolute path of the server's database:

```sh
node dist/src/cohort-report-cli.js /path/to/form.sqlite
```

It only reads: the connection is read-only and the output is week dates and counts, with no name, email, account ID, injury or weight. It can run beside the server. Run it as the server's own user: when the server is stopped, SQLite creates empty `-wal` and `-shm` files beside the database, and it fails if it cannot.

All times are the server's UTC timestamps. A time limit is elapsed time (7 days = 168 hours), so nobody's local time zone changes it.

| Column | Definition |
| --- | --- |
| Sign-up week | The Monday that starts, at 00:00 UTC, the week the sign-in account was created. |
| Accounts | Sign-in accounts, including people who never opened the app after signing up. |
| Onboarded | Onboarding is completed. |
| Plan | At least one plan exists, starter or hand-made, archived or not. |
| Workout | At least one workout was finished. A started, unfinished workout does not count. A finished workout counts even if no set was saved, as in the app's own total. |
| 2nd in 7 days | Of the accounts with a finished workout: `yes` finished a second within 7 days of the first (the same day counts); `no` did not and the 7 days are over; `open` has not yet and still can. |
| Active week 2 | Of all accounts: `yes` finished a workout 7 days or more, and less than 14 days, after sign-up; `no` did not and day 14 has passed; `open` has not yet and still can. |

Accounts the server has disabled for deletion are left out of every column and counted on their own line. A deletion that was requested but not confirmed is not disabled. An account whose rows have been removed altogether cannot be counted. The report does not read the separate suppression ledger, so after restoring an older database, start the server first so it re-applies deletions.

A week is printed only if it has at least 5 accounts. Smaller weeks are still in `Total`. If their accounts add up to fewer than 5, the smallest printed week is also folded into `Total`, so they cannot be worked out by subtraction. With fewer than 5 accounts in all, only `Total` is printed. The report does not filter out your own or test accounts.

## Public Library

`GET /v1/library/articles` returns `{"schemaVersion":1,"articles":[]}` when no directory is configured.
Each entry has `schemaVersion`, `slug`, `area`, `title`, `summary`, `contentHash` and the distinct source `kinds`.
Combine `area`, source `kind` and case-insensitive text `q` to filter the list.
`GET /v1/library/articles/:slug` returns the full article or 404. Both routes are public and support ETag revalidation.

Set `FORM_LIBRARY_ROOT` (or `libraryRoot` in `createServer`) to a dedicated directory containing only published
`<slug>.json` files. The server validates and snapshots these at startup. Restart to publish a new snapshot.
Use lowercase letters, digits and single hyphens for slugs and areas. Links, nested paths, reserved slugs,
additional fields and hash mismatches fail startup. Each file is limited to 512 KiB, the directory to 1,000 files and 32 MiB.

Use version 1 with `slug`, `area`, `title`, `summary`, nonempty `sections` and `sources` arrays, and `contentHash`.
Each section has a heading, paragraphs and an optional checklist. Each source has a title, HTTPS URL (`url`) and
`kind` of `guideline`, `review_of_trials`, `trial`, `observational_study` or `other`. Optional source fields are
`publisher`, `accessed` (ISO date) and `supports`. Compute the lowercase SHA-256 hex digest over the UTF-8
[canonical JSON](src/canonical.ts) of all article fields except `contentHash`, including `schemaVersion: 1`.
Only publish reviewed material intended for anonymous readers. A matching hash verifies content consistency only.

## Account deletion

`FORM_ACCOUNT_DELETION` turns on in-app account deletion for the ordinary CLI, with runtime modules off. Read this before setting it:

- **It needs one setup step, and you say which kind it is.** Stop the server, set the variable, run the command, then start the server. Without that step the server refuses to start.
  - Deletion was never on for these accounts: `node dist/src/cli.js --set-up-account-deletion --first-time`. It makes an empty ledger for this one database, and refuses a ledger that is already there. A second database needs a ledger path of its own. If the command is interrupted, run it again: it goes on with the same ledger.
  - Deletion was on before, and the note beside the database is gone: put the newest ledger in place and run `node dist/src/cli.js --set-up-account-deletion --ledger ID --closed-accounts NUMBER`, with the ID and number from the last ledger line you kept. It never makes a ledger, and refuses one that has another ID or lists fewer accounts. Never use that ledger with the other database again.
  - Without either option, setup only repeats one that is already recorded beside the database. A database from before deletion was turned on looks the same as one that never used it, so setup never guesses.
- **It is a one-way database change.** The next start applies the numbered migrations up to 16, and an earlier server refuses that database afterwards. Take a backup first. That start also rebuilds the database file, so rows removed before then can no longer be read from it. That start needs free disk space of about 12 times the size of the database. Nine copies made before the upgrades stay in the `backups` folder beside it. The rest is only needed for the rebuild: the database's log, beside it, and one more copy in SQLite's temporary folder, `/var/tmp` unless `SQLITE_TMPDIR` or `TMPDIR` names another. If it is interrupted, the next start does it again.
- **The ledger is a second file to keep.** `ledgerPath` must be an absolute path outside the API source and in a different directory from the database. Give the ledger a folder of its own: only the user that runs the server may open the folder (`chmod 700`) and the file (`chmod 600`), or the server refuses to start. That user must also be able to change the file and make files in the folder. Set-up makes both that way if the folder does not exist yet. It records which accounts were closed, so a restored database backup cannot reopen them. A small note beside the database, `<database>.deletion-ledger.json`, names the ledger and counts its closed accounts. The server refuses to start if the ledger is missing, belongs to another database, or is older than the note or the database. It also refuses to start with an empty database when the ledger lists closed accounts, because then the real database is missing. At every start and after each deletion the operator log says `Account deletion ledger <ID> lists <number> closed accounts. Keep this line and a new copy of the ledger somewhere else.` Do both, on another computer: losing the ledger stops the server, and recovering without the note asks for the ID and number. If the ledger becomes unusable while the server runs, everyone is refused and the log says `The account deletion ledger cannot be used`, once, with the reason. If it can still be read but not changed, only deleting an account fails, and the log says `The account deletion ledger cannot be changed`.
- **To pause, set `acceptRequests` to `false`.** New requests stop and requests already made still finish. Do not remove the setting once it has been used: the server refuses to start without it while the note is there, even on a database from before deletion was turned on, because that could reopen closed accounts.
- `FORM_RUNTIME_MODULES` and this setting cannot be used together: each keeps its own list of closed accounts. [Usage limits](usage-limits.md) work with this setting alone.

In Settings, an eligible account confirms with its password, a fresh Apple, Google or Facebook sign-in, or a new text message code. The server requires one verifiable sign-in method. Social sign-in needs the configured native verifier (including Limited Login for Facebook) and a matching provider ID. Phone verification needs the previously verified number, its original verification record and an enabled phone service. A recent phone code can delay a new one by up to ten minutes. No sign-in method can confirm deletion for a different account. Export still needs a password.

**Membership.** Deleting Form does not cancel an Apple subscription. The app warns about billing, explains cancellation and offers [Manage subscriptions](https://apps.apple.com/account/subscriptions) when it sees active Apple access. It doesn’t wait for cancellation. The CLI still refuses runtime modules alongside deletion. Sandbox checkout depends on those modules. They own a separate record of closed accounts and restore checks, and open shared Community data. Combining these settings would require one shared suppression authority, a verified migration of existing closures and restore checkpoints, and coverage for Community and purchase retention before enabling checkout. A subscription requirement alone does not block deletion.

**Sign in with Apple.** The server tries to exchange a new native authorization code after closure and revoke the resulting token. The code, then the verified token, are encrypted separately per request for up to three attempts within five minutes. The queue checks again every 30 seconds and at startup. It clears the encrypted value on success, exhaustion or the first pass after expiry. A stopped server or older backup may still hold it. Keep the auth secret stable. The configured Apple client secret must work for the native audience. A missing code, a lost exchange response or failure at Apple never keeps the Form account open. New apps request `?receipt=sign-in-v1` on Apple confirmation and on status checks. Only those receipts add `appleRevocation` with pending, acknowledged or unavailable. If removal can’t be confirmed, remove Form under Sign in with Apple in iPhone Settings. Removing a local sign-in link does not delete an account at another provider.

Accounts with Community data stay open. The server also holds deletion when it can’t remove everything, such as a connection to a health service other than Apple Health, or an AI request or bug report whose outcome is unknown. The account stays open and unchanged. The server checks again at confirmation. Starting over replaces an unconfirmed request and requires fresh verification. After the person confirms, the server closes the account, signs it out everywhere, and removes its name, email, sign-in details, reset and email-change codes, plans, workouts, activity, Body Scan and form-check results, imported Apple Health data, usage, bug reports and local purchase access. A deletion is reported as finished only after the note counts the closed account and SQLite's log file, which can still hold deleted rows, has been emptied. Until then the person sees that it is still going on. If the server stops part-way, it carries on at the next start, and it looks again every five minutes. One stuck request does not hold up the others. The operator log gives the request ID and a reason code, never a name or email: `account_deletion_waiting:<categories>` means those parts still hold data, `account_deletion_note_not_saved` means the note could not be written, so nothing was removed yet, `account_deletion_log_not_cleared` means something else is still reading the database, so its log could not be emptied, `account_deletion_id_conflict` means the ledger and the database disagree about whose account is whose, `account_deletion_restore_incomplete` means a restored database could not record the closure or the request, and `account_deletion_unclassified_table` means a table has no deletion rule yet. The account stays closed in every case, because the ledger is read on every request. Each is tried again. Codes sent to an address the account used earlier are removed once they expire. If the server or computer stopped while the ledger or the note was being written, the next start finishes or undoes that write before trusting either file.

These things stay:

- the random account ID, a record that the account was closed, the deletion request and its steps, and the ledger entry. None of them holds a name or email;
- Apple purchase records, still linked to that account ID, so this is not anonymous data. Deleting an account does not cancel a subscription;
- database backups made earlier, including the ones made by `migrate`, until the operator removes them. Nothing here clears them;
- counts of recent sign-in attempts by network address, which carry no account;
- the email or phone number on an operator’s allowlist, and any earlier phone challenges that cannot be attributed to this account.

On the phone that confirmed the deletion, the app removes unsent workout sets, reminder times, scheduled reminders and its place in Apple Health. The data in Apple Health itself is not touched. Before it confirms, it lists the account's workouts to know which stored sets to clear, and confirms nothing if it cannot. If the app is closed too early or part of the cleanup fails, checking the deletion status there tries again. If the server can no longer confirm the saved request, for example after an older database was put back, the same screen offers to clear the phone anyway. Another phone keeps any sets it never sent and its place in Apple Health.

**Community.** An account with any Community data is not offered deletion, and it stays open and unchanged. Closing a group owner's account would end the group for everyone in it, and there is no approved rule for that yet. This is checked again at the moment of confirmation. If a restored backup brings Community data back for an account that was already closed, the account stays closed, nothing is deleted, and the log says `account_deletion_waiting:community`.

### Something another service still holds

A restored backup can bring back a connection to a health service other than Apple Health, or an AI request or bug report whose outcome is unknown, for an account that is already closed. This server cannot end those. The account stays closed, the rest of its data is removed, the row that shows what is still open is kept, and the log says `account_deletion_waiting:` followed by `wearables`, `usage_limits` or `bugIntake`. Every start looks again.

End the access or remove the data at that service first. Then stop the server and run `node dist/src/cli.js --finish-account-deletion REQUEST_ID` with the request ID from the log. It removes those rows, finishes the deletion and prints what it settled. If something else still waits, it prints `"finished":false` and exits with 1. It is your statement that the outside part is done; nothing here can check it.

### Backing up

```sh
node dist/src/storage-cli.js check /path/to/Form /path/to/ledger
node dist/src/storage-cli.js backup /path/to/Form /new/folder /path/to/ledger
```

Both work while the server runs. `check` also makes sure that the ledger belongs to the database and knows every closure that the database and the note know. `backup` makes a new folder with `database.sqlite` and `ledger/closed-accounts.sqlite`. It copies the database first and the ledger second, checks the two copies together, and only then gives the folder its name, so there is never half a backup. A folder on the way to the new one may be a link; `restore` prints the real path, which is the one the server accepts. It prints the ledger ID and the number of closed accounts. Keep a copy of the folder away from this computer. Make backups on the computer's own disk and copy them from there: a file system without hard links, such as exFAT, cannot take them directly.

A copy from before account deletion was turned on records no ledger, so check it without one. Of the copies the server made while turning it on, `before-8` is the one to keep; `before-9` to `before-16` hold the same data in the middle of the upgrade, and these commands refuse them.

Stopping a backup or restore with Ctrl-C or `SIGTERM`, or by closing its terminal, removes what it had made. After a power cut or `kill -9`, a folder whose name starts with `.unfinished-` can stay beside the new backup, in the new folder's parent, or in the `backups` folder beside the database. It can hold everyone's data. Delete it when no backup or restore is running and the server is not starting.

### Restoring a backup

```sh
node dist/src/storage-cli.js restore /path/to/backup/database.sqlite /new/folder /path/to/ledger --previous /path/to/Form
```

1. Stop the server. Use today's ledger, not the copy made with the backup.
2. Run the command. It takes the `database.sqlite` inside a backup, not the backup's folder, and makes a new folder with a checked and upgraded copy. It never replaces a file. After a crash, reading the previous database and the ledger first finishes their last interrupted write, as the next start would. `--previous` names the database used until now: the command refuses if that database or the note beside it knows a closure that the ledger does not list, because the ledger is then too old. It also refuses a file that records nothing about account deletion, because that cannot be the one used last. If that database no longer exists or cannot be read, say `--previous-gone` instead. The command then prints `Not checked` and what it could not check. It prints the same when there is no note beside the previous database: every database the server has used has one, so this can be an older copy.
3. Set `FORM_DATABASE_PATH` to the `database` path it prints, leave the ledger path as it is, and start the server. Accounts closed since that backup are closed again and their data is deleted again, even if the backup was made before the person asked. Accounts the backup never had are skipped.
4. Keep the previous database until you are sure. It holds personal data, so remove it and old backups when you no longer need them. Never run a server on both.

Upgrading an old backup makes no extra copies: the copy is upgraded inside the new folder, and the backup itself is still there. A person's saved request no longer opens one that had to be rebuilt this way, so their phone says the server can't confirm it and offers to clear the phone.

- **Whose account it is:** the ledger lists each closed person by account ID and by sign-in ID. A backup from before someone first used the app gives them a new account ID, so either ID is enough to keep them closed. The same address can sign up again; that is a new person with new IDs.
- **If the IDs contradict each other**, for example because the database gives a closed account to somebody else's sign-in, nobody can tell which person asked. Everyone concerned is refused, nothing of theirs is changed or erased, and the log says `account_deletion_id_conflict` with the request ID. Everyone else carries on. Put back a backup whose IDs agree with the ledger; waiting does not solve it.
- **A new computer:** copy a backup and the newest ledger, and restore as above. If the database used until now is gone, compare the number that is printed with the last ledger line you kept. Without the setting and the note, a database from before deletion was turned on starts normally and nothing shows that accounts were closed.
- **A lost ledger:** restore its newest copy. The server refuses a copy that is missing closures the note or the database knows about. If that is all you have, the only way back is a database backup no newer than that ledger copy: put the ledger copy in place and restore that backup with `--previous-gone`. Accounts closed after that moment come back open, so delete them again by hand from your own records.
- **Database, ledger and note all put back to the same earlier moment:** nothing on the computer can show that anything is missing. Do not restore the three together unless you mean to lose later deletions.

Setting up deletion storage alone leaves export off. Only `FORM_ACCOUNT_EXPORT=true` enables export. The ledger must remain outside both the database directory and the server checkout. Runtime modules use separate storage and cannot be combined with this setting.

## Account-scoped module source integration

The server factory supports actual ordered1..13 migrations when explicit canonical lifecycle/suppression authority and module bindings are supplied. The ordinary CLI selects1..7 unless [account deletion](#account-deletion) is configured, which selects1..16 and uses the suppression ledger its setup command made; neither path silently activates the newer modules. `moduleMigrations.additions` requires actual Community extension12 and board13 together with `sourceRequestFactories.communityModules: "b2-b4-b5"`. Missing bindings fail closed. One Community lifecycle adapter composes parent groups, accountability extension and feature board; one Activity adapter covers owner-input activity. Purge qualification remains false, and the atomic reserved-friend token bridge is unavailable.

`sourceRequestFactories.activityCommands: "owner-input"` enables the authenticated Activity request lease, released in finally. Real legacy dataset eligibility is unqualified; no legacy reader is injected. Form-controlled no-save body data has no owner-input dispatch/transfer seam. Arbitrary external clients and intentional manual reentry cannot carry verifiable semantic lineage.

The configured feature board mounts at `/v1/community/board` after maintained authentication. Its own request-scoped service does not require a group invitation limiter; group invitations retain their separate required limiter. Pending submissions are visible only to their author. Submission requires explicit policy/audience acknowledgements and an idempotency key. Votes use the current feature revision; withdrawal uses the author's submission revision. Cross-account pending detail/vote/withdrawal is denied, same intent/key replay is stable, and revoked sessions cannot commit after a request body await. Board unknown paths terminate inside the namespace and do not fall through to group handlers.

Browse/detail/submit/vote/withdraw/own-submissions/own-votes and capabilities are mounted. Publication, moderator/steward merge/status actions and release evidence remain internal injected capabilities; no public admin endpoint or staffed moderation is invented. Missing publication/support/safety/retention ports leave the board pending-author-only. Critical feedback is not rejected merely for being negative. Free text has explicit bounded plain-text/link/markup validation; pending status is not permission to publish private health/account information. Account-wide Basic/Advanced, mascot and animation choices retain server revision semantics and do not grant entitlements.

Verification is synthetic maintained-auth handler and SQLite source evidence, not a live private service, real-user moderation, browser TLS/cookie, native UI or deletion/restore/purge proof.
