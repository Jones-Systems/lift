# Work Note — Lift test-suite optimization

<!-- codex-section:begin id="worknote.lift-test-suite-optimization#ctx.artifact-header.001" -->
Artifact Type: `work-note`

Artifact ID: `worknote.lift-test-suite-optimization`

Purpose: Keep the baseline, decisions, and delivery evidence for Lift's cross-repository test-suite sweep.

Governing artifact: Cross-Repo Test Suite Optimization owner brief, December 1, 2026.

Continuity owner: Lift test-suite coordinator, sole writer of this Work Note.

Consumers: Sweep root and Lift implementation and verification lanes.

Authority effect: none
<!-- codex-section:end id="worknote.lift-test-suite-optimization#ctx.artifact-header.001" -->

<!-- codex-section:begin id="worknote.lift-test-suite-optimization#ctx.outcome.001" -->
## Outcome

Audit all Lift tests and all four hosted workflows. Deliver measured reductions in the slowest job or shard while preserving supported versions, coverage and verification outcomes. Document every justified test removal and the retained coverage. Deliver qualifying sweep PRs and the exact leftover Lift/Form pair through merge and readback. Keep private Form limited to that pair.
<!-- codex-section:end id="worknote.lift-test-suite-optimization#ctx.outcome.001" -->

<!-- codex-section:begin id="worknote.lift-test-suite-optimization#ctx.current-evidence.001" -->
## Current State And Evidence

- Repository `Jones-Systems/lift`, integration branch `build/lift`, intake `517a6479b2491613a51059aa778c84a9913edfde`. The clean, separately linked coordination branch `test/suite-optimization-coordinator-20261201` was bound at that revision. The coordinator owns this local note. Implementation belongs in separate task worktrees. No repository-native Work Note location was found. Use the applicable PR description for public-safe delivery evidence and keep this local record for pre-PR continuity.
- Mode `blended_frontier_max`, explicit workstream selection, preference revision 12. Four Jones Code child tasks admitted, none allowed descendants, out of 18 launches. At `2026-12-01T09:01:12.300366Z` the Mini measured 22.1% CPU and admitted two starts. At `2026-12-01T09:02:11.006787Z` it measured 30.0% CPU and admitted two starts. Both samples reported a one-core share of 8.3%, warning memory pressure and 0 MiB/s swap. No tests launched.
- [Plan Lift test-suite optimization](t3-thread://v2/62b43f49-f7ac-46e8-a52c-8640a933c697/thread:delegated-task:command%3Amcp%3Adeaff2a0-ae60-4b55-bb61-3b079034ec57%3Adelegate-task%3Alift-suite-20261201-fable-plan-v1) owns the Claude Fable 5.2 high technical plan. The independent Astra concept review follows its result.
- [Measure Lift hosted CI baseline](t3-thread://v2/62b43f49-f7ac-46e8-a52c-8640a933c697/thread:delegated-task:command%3Amcp%3Adeaff2a0-ae60-4b55-bb61-3b079034ec57%3Adelegate-task%3Alift-suite-20261201-hosted-baseline-v1) owns the four-workflow measurements.
- [Audit Lift app, website and native tests](t3-thread://v2/62b43f49-f7ac-46e8-a52c-8640a933c697/thread:delegated-task:command%3Amcp%3Adeaff2a0-ae60-4b55-bb61-3b079034ec57%3Adelegate-task%3Alift-suite-20261201-source-app-v1) owns the app, website, adapter and native harness inventory.
- [Audit Lift API tests and portable runners](t3-thread://v2/62b43f49-f7ac-46e8-a52c-8640a933c697/thread:delegated-task:command%3Amcp%3Adeaff2a0-ae60-4b55-bb61-3b079034ec57%3Adelegate-task%3Alift-suite-20261201-source-api-v1) owns the API, runners and placement inventory.

### Leftover pair

- Lift #69 (`093908f330b19fbbaf28b4bf1fcb640477745107`, `fix/reuse-lift-migration-history-digests-20261128`) and Form #354 (`78c6d6b48ca38f685c1d791c004e6b4d70a84ba9`, `work/ci-reuse-source27-history-digests-20261128`) carry reciprocal markers and the same six digest-related paths. The exact local Lift commit yields the supplied `git show --format= --binary` patch SHA-256 `4af88c2db6707ebf8d989c1139fc136f744137149530ec5b01f3c5099d7b2493`.
- The supplied same-host Linux measurements were 412.486s to 293.152s for the 101-author regression and 1,281.439s to 1,094.625s for lifecycle-runtime. Existing test outcomes matched, with one new test for valid histories, malformed receipts and rejection precedence. Hosted speedup remains unproved.
- Lift public `46468733479` and simulator `46468733264`, both attempt 1, passed at the exact Lift head against `48d3da7362b4798477ff0a3c2dbe1c27afd31200`. The public job ran 705s and simulator ran 1,966s. Form PR-attached verification `46192193595`, attempt 2, passed at the exact Form head with the prior Lift runs. These are historical after Lift #70 advanced `build/lift` to `517a6479b2491613a51059aa778c84a9913edfde`, changing only `TEST-PLACEMENT.md` and `scripts/run-public-breadth.test.py`.
- Both PRs were open, non-draft and GitHub-mergeable with no reviews and zero review threads on intake. Repository settings admit ordinary merge commits and leave task branches in place. Recheck gates at execution. Form #252 is open and conflicting. Form #348 is open and mergeable. Form #349 is draft. Preserve their scopes and acceptance.
- Form's current pairing guide requires GitHub to retain each Lift run's PR association, head and base consistency fields, and event title after merge. Its documented Lift #1 audit found missing associations after merge. The owner selected Lift-first for this pair. Read back both latest run associations immediately after the Lift merge and hold Form if either is missing.

### Active overlaps

- Lift #71, #65, #55, #46, #22, #14, #13 and #11 touch the public runner or contract. Several also alter selected tests. Hold the two-lane design pending an eligible integration head and a matched hosted comparison that proves test outcome and cleanup parity. #65 and Form #349 own adjacent purchase qualification. #22 owns overlapping simulator-driver work. #66 touches native E2E behavior. #21 and #61 already carry removal edits in the native harness and website. Recheck exact open paths before branching.
- Earlier native partition was rejected because it lost combined backend-state evidence and saved no macOS minutes. Retain the combined ordered native suite.
<!-- codex-section:end id="worknote.lift-test-suite-optimization#ctx.current-evidence.001" -->

<!-- codex-section:begin id="worknote.lift-test-suite-optimization#ctx.next-action.001" -->
## Next Action

- Integrate each completed child result as it arrives. Admit the independent Astra concept review once Fable's plan is available, then reconcile with Fable before implementation. Refresh open PR overlap and base on each implementation branch launch.
- When archived thread reads and custody are established, adopt the paired PRs, link them, refresh Lift public and simulator PR runs at the exact current pair metadata, and inspect the retained simulator evidence. Recheck due reviews, open review threads, native readiness and current head/base. Merge Lift with its expected-head guard and verify retained PR metadata and merge ancestry. Rerun the exact Form PR-attached run in full if it was successful or rerun failed jobs if it was failed. Verify the receipt and both heads before the guarded Form merge and readback.
<!-- codex-section:end id="worknote.lift-test-suite-optimization#ctx.next-action.001" -->

<!-- codex-section:begin id="worknote.lift-test-suite-optimization#ctx.blocker-decision.001" -->
## Blocker Or Decision

- Jones Code `t3_thread_read` denied the exact laptop root and prior CI thread and all seven VPS historical threads because their links expired. The Test Server link is also expired. Old-thread status, exact branch custody and settle readiness cannot be confirmed. Leftover PR refresh and adoption are held on the explicit read-before-action condition. This does not hold independent Lift analysis. The root owns any settlement.
- Jones Code accepted the owner action request `lift-suite-20261201-renew-archive-links-v1` to renew the existing laptop and VPS links. It is pending.
- GitHub REST allowance was exhausted at about 4:03 AM EST, with a reported reset at 4:16:52 AM EST. GraphQL remained available. Retain unavailable artifact and timing fields until a qualified read returns.
<!-- codex-section:end id="worknote.lift-test-suite-optimization#ctx.blocker-decision.001" -->
