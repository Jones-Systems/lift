# Public snapshot checks

`Lift public checks` runs on every same-repository pull request and manual
dispatch, using a standard `ubuntu-latest` runner and Node 24. It checks out the
exact PR head SHA, uses a read-only token without persisted credentials, and
requires no repository secrets or live provider accounts. Fork PRs do not run
this trusted-head workflow. The app's default API stays disabled at
`http://127.0.0.1:9`.

Run the same contract locally from the repository root:

```sh
python3 -B scripts/run-public-checks.py --list
python3 -B scripts/run-public-checks.py --install --output public-check-evidence
```

`--install` runs `npm ci` in both copied projects. Without it, the
runner reuses existing `services/api/node_modules` and `apps/form/node_modules`
through read-only-use dependency links; it does not install or change those
trees. Node 24 is required for the selected TypeScript source tests, hooks and
the runner contract's actual API/app source-import regression.
Use a fresh evidence output path for each invocation; an existing one is
refused. Dependencies must be installed for compilation, app checks and product
tests. The simulator driver and static ratchet checks need only Python; the
portable runner contract also needs Node 24, without installed npm dependencies.

| Group ID | Selected checks | Public claim |
| --- | --- | --- |
| `runner-contract` | `python3 -B scripts/run-public-checks.test.py` | Group selection, baseline enforcement, actual API/app source-import resolution, subprocess status, evidence and scratch cleanup, SIGINT/SIGTERM cancellation |
| `static-ratchet` | `python3 -B scripts/static-ratchet.test.py`; `python3 -B scripts/static-ratchet.py` | Planted-fault proof of every rule, then exact per-file violation counts for the copied Python and TypeScript/JavaScript sources against `scripts/static-ratchet-baseline.json` |
| `lifecycle-runtime` | API lifecycle, runtime modules, canonical account composition, request-factory, provider-revocation, action-reauthentication purchase/reconciliation/status, codec and Source27 tests, and in-app account deletion | Synthetic generation-bound scoped evidence, purge authority, rollback/residuals, relocated restore admission, closed runtime boundaries and bounded canonical codec/ordering; source-only dedicated email/phone action proof, intent-free Source26 upgrades and quiescent synthetic restores; fresh unmounted Source27 cohort with verified synthetic status-to-ledger consumption, conservative projection, atomic History/notification/delivery invalidation and original-producer fencing; injected synthetic Apple material only; no live provider, real purge or restore qualification |
| `lifecycle-wire-v2` | New API wire-v2 suite; APP contracts-v2 interop and existing v1 lifecycle suites | Unmounted v2 syntax, bounds, subject/evidence consistency, actual backend encoder to independent client parser and v1 compatibility; no producer, transport or evidence-authority qualification |
| `plan-revision` | API `tests/planning/plan-revision-port.test.ts` and `tests/backend.test.ts` after compilation | Legacy unmounted PLAN16 transactional revision, receipt/replay/undo and test-only backend disposal role/identity assertions; no arbitrary asynchronous-hook safety or mounted product acceptance |
| `grounding-synthetic` | API `tests/grounding/ranked-matching.test.ts` after compilation | Ranked question matching, abstention, filters, repeatable order and unchanged keyword lookup over invented entries; no private corpus, retrieval-quality or clinical claim |
| `cohort-report` | API `tests/cohort-report.test.ts` after compilation | Cohort counts against a made-up database, including a real server deletion, unfinished workouts, time limits and read-only access; no live database |
| `api-compile` | `node node_modules/typescript/bin/tsc -p tsconfig.json` in `services/api` | TypeScript compilation and fresh emitted API/test modules |
| `web-api` | Compiled API tests for UI customization, custom exercises, local Coach, social sign-in, test commerce, web hosting and the web backend journey | Synthetic accounts, account export, SQLite checks, backup and local purge |
| `web-live` | Website tests for auth, build, Coach, Studio, workouts, PCM capture and the live journey | Node exercises the website modules and in-process API with synthetic data. Browser and live provider behavior remain unverified. |
| `app-static` | `node --test` on `scripts/ship-config.test.cjs`, `scripts/app-config.test.cjs` and `scripts/check-token-styles.test.cjs`; `npm run typecheck`; `npm run check:tokens` in `apps/form` | Expo config for development, internal and release builds, without a prebuild or native build; App TypeScript; token styles across `App.tsx` and `src/` with strict `src/variants`, ratcheted product debt in `scripts/token-style-baseline.json` and a planted-canary contract |
| `form104-139` | Every `*.test.mjs` recursively in API `tests/wearables/` and `tests/direct-provider-transport/` | Synthetic wearable ingestion/providers/suggestions, persistence/checkpoints, upload/purge, canonical consumer and provider transport/auth coverage present at this SHA |
| `form196` | API board `correction`, `board`, `persistence-races`; APP feature-board `controller` | Board correction and controller state, persistence and race regressions |
| `form203` | APP API `community-group-role-controller`; community matching `controller` | Community role and matching controller regressions |
| `form208` | API voice `standard-wire`, `turn-controller`; planning `warning-advice`, which fails if a warning sign gets slower advice or the phone, server and voice disagree; usage `standard-observation`, `standard-composition`, `live-composition`, `ledger`, `policy`; coaching route `standard-coaching-usage`; APP Standard `wire-codec` | Wire bounds and app/API interoperability, turn and synthetic usage accounting, including last-unit races, retries, failed and cancelled turns and per-account monthly resets |
| `simulator-portable` | `python3 -B scripts/ci-ios-simulator.test.py`; `python3 -B scripts/ios_e2e.test.py`; `python3 -B scripts/try-form.test.py` in `apps/form` | Portable build-driver and E2E helper lifecycle, evidence and diagnostic checks; the signing and test-server rules of `try-form.py`; without native compilation |
| `native-e2e-backend` | API `tests/e2e/native-backend.test.ts` after compilation | Real local no-Origin authentication, allowlist, onboarding, saved starter week from confirmed answers, persisted workout/profile state, session revocation and owned-backend cleanup |
| `native-e2e-app` | APP integration `account-switch-session`, `settings-mode-http`, `manual-progress-session`, `runtime-lifecycle-composition`; renderer `tests/renderer/onboarding-save.test.tsx` | App authentication, settings/manual-session lifecycle and injury save/navigation concurrency regressions affected by native journeys |
| `app-journey` | Renderer `tests/renderer/journey.test.tsx` after `api-compile` | One person's first day through the app's own screens over a real local server process, from sign-up to Progress, with lost replies, a killed server and the app closing on the way; synthetic account, no device |

To run a group, use `--group GROUP_ID` (repeatable). Board, Standard interop,
both native E2E groups, `app-journey`, `lifecycle-runtime`, `lifecycle-wire-v2`,
`plan-revision`, `grounding-synthetic`, `cohort-report` and `web-api` automatically
include `api-compile` to load fresh emitted JavaScript. The `web-live` group
uses the API source hook and locked API dependencies without waiting for compilation.
The runner can start independent groups together. After `api-compile`,
`lifecycle-runtime` runs as duration-balanced whole-file shards. Each shard runs its files with
`--test-concurrency=1`, and the receipt sums every shard's test, pass and skip counts. The exact argv and selected source paths are available through
`--list` and each run's receipt. Both `web-live` and `form104-139` use the integration
source hook, `--experimental-transform-types` and `--test-concurrency=1`.
Only `form104-139` also disables test isolation for these source tests.
The hook resolves missing relative `.js` imports to
their canonical `.ts` files inside either the API or app source root, preserving
native resolution when JavaScript exists. Its source resolver refuses symlinks
and out-of-root fallback. Both loader files are included in receipt input digests.

The wearable/provider group requires every existing baseline module by name;
missing baseline files fail selection. New modules in those two directories,
including branch-specific direct-connections, bootstrap or provider-controller
tests, join automatically. There is no skip-if-missing fallback. A passing
snapshot with those additions absent only qualifies the tests listed in its
receipt; it does not qualify a later branch's new behavior. Other groups have
explicit module lists in `scripts/run-public-checks.py`; add new test modules to
their owning group, and to the matching `existing-hosted` list described in
TEST-PLACEMENT.md, when extending that contract.

`static-ratchet` checks Python for bare `except:`, mutable default arguments,
`shell=` other than `False`, `eval`/`exec`, duplicate dict literal keys and
unparsable files. It checks TypeScript/JavaScript code, outside comments,
strings and regular expressions, for `as any`, `eval(`, `new Function(` outside
test harnesses, silent empty `catch {}` blocks and `.skip`/`.only` tests, and
comments for `@ts-ignore`/`@ts-nocheck` directives. The baseline records the
existing count per rule and file. A new or moved violation fails, and so does a
removed one until `python3 -B scripts/static-ratchet.py --update-baseline`
lowers the count; that command never raises an allowance and is refused under
CI. Focused `.only` tests, duplicate keys and unparsable Python files can never
be baselined. `--json` prints a deterministic report of every finding.

`services/api/tests/planning/synthetic-lineage/embedded-readonly.typecheck.ts`
is a compile-only regression input selected by the existing `api-compile`
`tests/**/*.ts` inclusion. It is not a runtime test module.

The two Source26 action-reauthentication suites run from fresh API emissions in
`lifecycle-runtime` and belong to core API discovery and existing hosted placement
exactly once. Their shared `lifecycle-reauthentication-fixture.ts` is a required,
digested source input compiled by the API TypeScript configuration, never a
standalone test invocation or counted test module. Registration does not qualify
runtime/default activation, real delivery, arbitrary/crash restore or provider
acceptance.

The purchase, reconciliation and status reader suites, pure subscription status
codec and two Source27 suites run exactly once from fresh compiled JavaScript
in `lifecycle-runtime`. The codec's 18 synthetic cases cover bounded canonical
parsing, identities and conservative ordering; the projection and source suites
cover 57 and 52 synthetic cases respectively. `status-source-fixture.ts` is a
required, digested and compiled input, excluded from discovery, test invocation
and module counts. API discovery registers both new suites exactly once in
purchases.

The default `plan-revision` group requires both named source inputs and runs their
fresh emitted JavaScript serially after the full strict API compile. Its planning
suite registers exactly once in ordinary API discovery. Synthetic tests exercise
transactional legacy plan revision, immutable history, receipt failure/rollback,
replay and compensating undo. Rejecting-Promise probes cover their selected
triggers only; arbitrary asynchronous callbacks and custom thenables remain
unqualified. The backend disposal oracle distinguishes original writable,
readonly preflight and late writable handles by identity, exactly-once closure
and order. This is a test-oracle correction on unchanged storage behavior.
The revision port remains unmounted; source/plan/Activity denial and default16,
v1 and default-off behavior remain. Full backend and authenticated product
acceptance, real providers and private Form qualification remain separate.

Source27 qualification is limited to a fresh, repaired, unmounted source-only
`subscription-status-v1` cohort selected explicitly by
`selected-subscription-status-27`. Synthetic file-backed tests exercise numbered
migration27, native continuity/currentness, real ledger consumption, signed-grace
proof correlation, original freshness on replay, conservative conflicts and
atomic invalidation. Older experimental identities may remain held or conflict;
there is no backfill, history rewrite or transparent old-data migration. Default
migration16, v1 and default-off API behavior remain. The purchase suite retains
its genuine Apple-signed Sandbox positive-proof gate skip because the required
signed evidence is unavailable. Synthetic verifier maps do not qualify live
Apple proof, transport, provider activation, native or authenticated product
acceptance, operational restore, retention or adoption. Full backend/PLAN17
completion remains partial.

`lifecycle-wire-v2` is included by default with the other group IDs. Its app
suite requires the freshly compiled real backend encoder and independently
transpiles the client parser with the app's installed TypeScript helper. Missing
inputs or backend emission fail; there is no substitute codec or missing-build
skip. Synthetic scoped-completion fixtures prove wire representation only.
Existing v1 routes, settings and consumers remain unchanged; production mapping,
current evidence, provider methods and consumer exposure require separate qualification.

The helper owns a unique `TemporaryDirectory` under the repository workspace.
It copies `apps`, `services`, `packages` and `scripts`, excluding dependency trees,
`dist`, `.scratch`, `.expo`, Python caches and Git internals. Fresh installs,
compiler output, test scratch and package-cache files stay inside that owned
tree. Success, failure and handled cancellation remove it after stopping its
child process group. Other invocations and existing build/dependency trees
remain untouched. The disposable GitHub runner is the fallback for an
unconditional host/process kill. Local cancellation cannot clean resources
after SIGKILL; reconcile the receipt's exact scratch path before any cleanup.

Evidence remains outside disposable scratch. The one-day Actions artifact
contains `receipt.json` and command logs. The receipt records the checked-out
Git SHA, helper digest, selected group manifest digest, selected input digests,
commands, outcomes, executed test counts, unrun commands and scratch-removal
status. Local dirty-tree results describe the current files, so only a clean
exact-SHA hosted run is publication evidence. A failure stops later commands
and reports them as unrun; it does not turn them into passing checks. Every
Node, unittest or Jest command must print its runner's final summary. A run
that exits 0 without one, or executes zero cases, fails closed: all skipped
or todo counts as zero. So does a Node command naming a file that registers
no tests.

This public snapshot excludes `sources`, `docs`, `vendor` and other private
corpus roots identified in `SOURCE-SNAPSHOT.json`. API `npm run build` also runs
`build-projection.py` and `build-form-coverage.py`, which require that corpus;
the public workflow deliberately invokes the TypeScript compiler separately.
It does not invoke blanket API `npm test`, the full app runner, research
projection/grounding/catalog qualification, the full website suite or adapter suites.
Full private Form qualification still belongs in the canonical private repository.
This contract provides no live provider, medical, deployment, native build
or visual acceptance claim. The
native backend group proves synthetic local HTTP behavior, not installed-app
interaction. Native simulator compilation and launch evidence are separately
provided by `Lift iOS simulator`; installed-app synthetic journeys are provided
by the additional E2E workflow described in `BUILD.md`.

The E2E backend is test-only and starts the real API server with its real SQLite
migrations, catalog and allowlisted `synthetic.invalid` email. The built-in starter
uses the synthetic adult’s confirmed answers to save Full body A and B. The
journey chooses a weight for the first goblet squat. This tests saving and
retrieval without qualifying prescriptions or private source material. It requires a fresh database root,
binds API and control listeners only on `127.0.0.1`, and publishes an atomic ready
file outside that root only after both listeners bind. Tests select random
ports; native builds use the journey contract's fixed ports and fail on collision.

The separate control listener requires the random `E2E_CONTROL_TOKEN` from the
child environment on every request. It can revoke only the allowlisted user's
sessions or assert final persisted state. Acceptance requires completed
onboarding, both saved workouts, one completed workout with one genuinely
edited confirmed set and one voided set, and the expected profile name/load
unit. Responses expose only aggregate counts; neither token nor password is
logged. Handled SIGINT/SIGTERM closes both listeners and storage before removing
the exact owned database root; the ready file remains available as evidence.
Startup failures also clean owned state without adopting preexisting roots.
