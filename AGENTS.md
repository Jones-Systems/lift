# lift working agreements

This is an intentionally public, code-only Form snapshot for simulator builds.
Start with README.md, BUILD.md and SOURCE-SNAPSHOT.json. Follow the
[3-Lane + Asynchronous Trunk-Sync workflow](PAIRED-DEVELOPMENT.md).

- Lane 1 — Explore in Lift `var/*` or `work/*` branches and drafts without
  Form PRs, markers or CI.
- Lane 2 — Promote winners to `build/lift` under Lift's required checks and
  review policy. Form pulls batched checkpoints with `tools/lift/sync.py`
  and records `Lift-Sync: <full-sha>`.
- Lane 3 — Keep private research, designs and overlays in Form, including
  `docs/`, `sources/` and `configs/`.

Tier 0 public-boundary violations block Lift. Form sync lag, overlays, private
checks and Form-side conflicts are resolved in Form while Lift work continues.

## Shared guidance and agent roles

Read AGENT-GUIDANCE.md before substantive work. It defines how Lift combines
application-specific rules with the shared guidance and roles delivered to the
current provider at user scope. Follow the delivered shared startup bridge and
read the guidance it selects; a link alone is not a completed read. Keep Lift
policy here and in PAIRED-DEVELOPMENT.md. Shared methods belong to Codex V3;
shared roles belong to Universal Agents. Route changes to those owners rather
than copying their definitions into this public repository.

A repository instruction file does not install shared guidance or prove that a
provider loaded it. Missing required guidance, stale delivery or an unresolved
source conflict holds dependent work; report the exact gap and continue only
independent work within the known scope. Preserve current owner instructions
and existing feature-review, dependency and integration holds.

## Public source and development boundaries

Preserve notices and source provenance. Do not add private research, account or
health data, screenshots from private accounts, credentials, signing material,
private host settings, or the private repository's Git history. Run
`python3 -B scripts/public-boundary.py` and scan every new export before
publishing it. Keep the default API disabled unless an explicit public-safe
configuration is selected.

Use a non-main task branch and isolated worktree, verify identity and status
before edits, preserve other writers and declare one Git owner. Use the portable
build-driver checks for workflow changes and an exact-SHA hosted run for native
qualification. Keep compilation, downloadable artifacts, visual inspection and
authenticated product acceptance as separate claims.

Do not enable paid runners, alter billing, deploy services, use signing accounts,
or delete unrelated artifacts as part of a simulator build.

## Local testing

While editing, run only the tests the change affects, such as one renderer file
with `npm run test:renderer -- --runTestsByPath <file>` in `apps/form`. For
types, `npm run typecheck` in `apps/form` or `services/api` rechecks only what
changed. Run the full public checks at most once per PR candidate, or leave them
to CI; `scripts/run-public-checks.py --group <id>` runs one affected group. Every
required check still has to pass before merge.

On a Mac with `build-gate`, start heavy builds with the build driver
(`apps/form/scripts/ci-ios-simulator.py`), which queues them; do not type
`xcodebuild` or `pod install` by hand. If a direct call is needed, use
`build-gate run --label Lift -- xcodebuild -jobs {jobs} SWIFT_USE_PARALLEL_WHOLE_MODULE_OPTIMIZATION=NO ...`,
`build-gate sim-boot UDID` to boot, and `build-gate run` for `simctl create`,
`clone` or `erase`. Exit 75 means waiting for room, not a failed build; do not
retry in a loop.

## CI placement and budget

`Public app, API and portable checks` is required for routine Lift merges.
Its first check after exact-source verification is the Tier 0 public boundary.
`Synthetic installed-app journeys` is advisory: native E2E runs nightly,
manually, or for relevant same-repository PRs carrying `native-e2e`. Preserve
its exact-source evidence, assertions and cleanup when changing placement.
Lift public checks and simulator builds use PR opens, synchronizations and
reopens, plus manual dispatch. Simulator PR runs retain their path filters.
PR metadata edits do not queue either workflow. `Form-PR:` and `Lift-PR:`
are optional compatibility markers for in-flight legacy pairs only.

Target required-check PR-to-green latency is median 10 minutes and p90
20 minutes, including queue time; target required-job duration is 390 seconds.
These are measurement budgets, not permission to skip checks, relax assertions,
or add retries. Scope native E2E PR execution by paths and label, and cancel
superseded qualifying runs without letting ignored events cancel active work.

The `ci-placement` workflow contract is `scripts/ci-placement.test.py`, run by
`python3 -B scripts/ci-placement.test.py` in the public job. It covers workflow
triggers, public guard placement, E2E opt-in/trust, cancellation isolation and
exact-source wiring.
Keep this small contract alongside the existing public groups; their runner
and PUBLIC-TESTING.md are maintained separately.

The advisory public breadth workflow owns `public-breadth-contract`, checked by
`python3 -B scripts/run-public-breadth.test.py`, which the required public job
also runs. Its exhaustive placement lists,
eligible groups, unavailable-input holds and full execution command are documented
in TEST-PLACEMENT.md. Add new test modules to their placement list and affected
group in the same change; public eligibility never implies private or real-provider
qualification.
