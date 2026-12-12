# 3-Lane + Asynchronous Trunk-Sync

Lift is the public code-development and simulator repository for Form. Form
retains private research, design and deployment overlays. The two repositories
exchange scoped source changes and checkpoint references.

## Lane 1 — Rapid Variations & Exploration

Use Lift `var/*` or `work/*` branches and draft PRs to try variations and
compare implementations. Build and test them in Lift as needed. Variations
require zero Form PRs, markers or Form CI. Lift's public boundary applies to
every variation, including drafts.

## Lane 2 — Promoted Product Trunk

Promote selected changes into `build/lift` after Lift's required checks pass
and the change satisfies Lift's review and acceptance requirements. The
required check is **Public app, API and portable checks**, which runs the
Tier 0 guard before dependency setup. See [BUILD.md](BUILD.md) for simulator
qualification and [PUBLIC-TESTING.md](PUBLIC-TESTING.md) for test coverage.

Form pulls batched `build/lift` checkpoints asynchronously with
`tools/lift/sync.py` in Form and records `Lift-Sync: <full-sha>` for the
imported Lift commit. Keep the sync and its verification in Form. Resolve
conflicts and validate any private overlays there. Lift builds and merges
continue while Form sync, tests or conflict resolution are pending.

## Lane 3 — Private Research, Designs & Overlays

Keep private research, designs and overlays in Form, including `docs/`,
`sources/` and `configs/`. Keep private data, operational evidence, account
captures, credentials, signing material, private network settings and source
Git history out of Lift, including its PR bodies, commits and CI logs. Preserve
notices, check publication rights and scan each new export before pushing.

## Public boundary and discrepancies

Tier 0 privacy violations are the only cross-repository discrepancies that
block Lift. Run `python3 -B scripts/public-boundary.py` before pushing. It checks
the checkout for forbidden files, credentials and app transport exceptions.
Use `--private-terms-file` with a local term list outside the checkout for
additional screening. The guard reports rule IDs and file locations. Remove
any flagged private material before publication. Keep the public API disabled
by default.

Form overlays, sync lag and Form-side conflicts are expected to be handled in
Form. Existing Lift review, dependency and feature acceptance holds still
apply. Compilation, synthetic tests and simulator launches provide their own
evidence. Authenticated flows and research projections require separate
qualification.

## In-flight legacy pairs

`Form-PR: NUMBER` and `Lift-PR: NUMBER` are optional compatibility markers
for in-flight legacy pairs. New Lift work has no pairing requirement.
Existing pair owners can retain the markers and use Form's legacy verifier for
their private integration. Lift keeps the `lift-pair/v1` run names so the
verifier can read the tested head and base.

PR body edits and base retargeting no longer queue public checks or simulator
builds. If a legacy pair needs fresh PR evidence after its base changes, its Lift
branch owner can update the branch against the intended base to trigger a
synchronize event. A rerun retains the original event's head/base evidence.
