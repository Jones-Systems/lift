# Simulator builds

Use the `Lift iOS simulator` workflow on the `build/lift` default branch.
Manual dispatch accepts an optional full lowercase SHA in this repository.
Without it, the selected workflow ref's commit is built. To request an exact
pushed revision:

```sh
gh workflow run form-ios-simulator.yml --repo Jones-Systems/lift \
  --ref build/lift -f source_sha=FULL_40_CHARACTER_LIFT_SHA
```

Find the run in Actions and download its named artifact, or use:

```sh
gh run list --repo Jones-Systems/lift --workflow form-ios-simulator.yml
gh run download RUN_ID --repo Jones-Systems/lift --dir ./lift-build
```

Extract `Form-simulator-arm64.zip` on an Apple Silicon Mac with the compatible
iOS 27 simulator. After booting that simulator, install and launch the app:

```sh
xcrun simctl install booted /path/to/Form.app
xcrun simctl launch booted com.jonessystems.form.private
```

The job uses the standard arm64 `xcode-27` runner, Xcode 27.0 / 27A266a,
Node 24, CocoaPods and the locked Expo dependencies. The driver rejects toolchain
drift. Native modules, fonts, local bundle identity and Form scheme are retained.
It does not use a private npm registry or fetch private source during the build.

Portable driver cleanup/diagnostic checks:

```sh
PYTHONDONTWRITEBYTECODE=1 python3 apps/form/scripts/ci-ios-simulator.test.py
```

The hosted job has a 60-minute limit and its build step a 55-minute limit.
Requests for the same source/ref serialize. A PR synchronize event cancels
older work in that PR's existing concurrency group. Reopens and manual dispatch
preserve active runs. Use the latest exact head for native qualification.
The workflow builds the exact head of same-repository PRs matching its path
filters (`apps/form/**` excluding non-runtime test/doc/Maestro paths
`apps/form/tests/**`, `apps/form/jest.config.cjs`, `apps/form/src/**/__tests__/**`,
`apps/form/src/**/tests/**`, `apps/form/scripts/*.test.cjs`,
`apps/form/scripts/*.test.py`, `apps/form/e2e/**`, and `apps/form/**/*.md`, plus
`.gitattributes`, `.github/workflows/form-ios-simulator.yml`,
`scripts/native-impact.py`, and `scripts/native-impact.test.py`), including drafts.
API-only, website-only, unrelated package, and excluded test/doc/Maestro PRs do not
queue a macOS runner; `scripts/ci-placement.test.py` enforces in `public-checks`
that every non-type runtime import from included `apps/form/` sources stays covered
by those PR path filters. PR opens, synchronizations and
reopens trigger the public checks and eligible simulator builds. PR body edits
and base retargeting do not queue either workflow.

Shared simulator caches (`lift-ios-deps-v3-*` for `npm`, `cocoapods`,
`react-native` Maven tarballs synced with `~/Library/Caches/ReactNative`, and
the hash-pinned `expo-template`; `lift-ios-xcas-v6-*` for the
content-addressed Swift/Clang compilation CAS (`xcode-cas`) only;
launch-only `lift-ios-metro-v1-*` for the config-namespaced `metro-cache`,
keyed by toolchain plus the app lockfile, `app.json`, app config and optional
`babel.config.*` / `metro.config.*` (absent files hash to `none`, so they never
disable a cache) and restored and seeded only by `form-ios-simulator.yml`;
`lift-ios-api-deps-v1-*` for the E2E `services/api` npm tarballs
(`~/.lift-ios-cache/api-npm`), keyed by OS, Node version and the API
`package-lock.json`, warmed by the `seed` job from a clean temporary copy of
the API manifest and lockfile with `npm ci --ignore-scripts` and restored
read-only by E2E with a prefix fallback; exact-key `lift-ios-pods-v1-*` with
no `restore-keys:` fallback for immutable
atomic-generation `prebuilt-pods/<Pod>/<build-hash>/` `strip -S` archives and
full-manifest + `arm64`-verified `expo-modules-jsi`; plus exact-key
`lift-maestro-v1-*` seeded only by `form-ios-simulator.yml`'s `seed` job)
are read-only on PR, manual dispatch and E2E runs (with toolchain-scoped
`restore-keys:` fallback only for download, compiler CAS and Metro caches and an
OS/Node-scoped fallback for the API npm cache, and no
`restore-keys:` for `lift-ios-pods-v1-*` or `lift-maestro-v1-*`) and are
seeded only by
verified `build/lift` builds — automatically on `push` to `build/lift` for
cache-key paths (`apps/form/package-lock.json`, `services/api/package-lock.json`,
`apps/form/app.json`, `apps/form/app.config.ts`, `apps/form/babel.config.*`,
`apps/form/metro.config.*`, `apps/form/modules/**`, `apps/form/assets/**`,
`apps/form/plugins/**` (excluding Markdown), `apps/form/scripts/native-fingerprint.mjs`,
`apps/form/scripts/ci-ios-simulator.py`,
`.github/workflows/form-ios-simulator.yml`) or on manual tip dispatch. Cache
keys hash the OS image name (`$ImageOS`), Xcode, SDK, Node and CocoaPods
versions but never the runner image version (`$ImageVersion`), so an image
rollout without a toolchain change keeps every cache; `$ImageVersion` is
recorded only in the driver manifest as `runner_image_version`. Both workflows
compute identical `toolchain`, `prebuilt_pods` and `api_deps` keys for the same
inputs. DerivedData and complete Form.app bundles are still never restored from
cache; only a mode-separated, JS/asset-stripped, two-layer-verified native shell
(`lift-ios-shell-v1-{launch,e2e}-*`, exact-key, zero `restore-keys:`) may be
restored on eligible consumer runs, with `main.jsbundle` and `assets/` always
freshly compiled from exact `SOURCE_SHA` via `react-native-xcode.sh`
(`--reset-cache` in E2E) and `verify_e2e_simulator` re-run on every E2E build;
any mismatch falls back automatically to full `pod install` + `xcodebuild`. The
pre-migrated simulator container cache (`lift-ios-simimg-v2-*`) is disabled in
both workflows: neither restores nor seeds it, and every run cold-boots a fresh
slim simulator. The driver keeps `--sim-image-cache` and `--save-sim-image`
with their tests, so re-enabling it is a one-commit workflow revert. Workflows
pass `--cache-mode write` only from the trusted `seed` job and
`--cache-mode read` everywhere else; a read run never exports, syncs or prunes
the local `react-native`, `expo-template`, `expo-modules-jsi`, `prebuilt-pods`
or `metro-cache` caches and skips the post-build `du -sk` size scan. The driver
sets `EXPO_PRECOMPILED_FLAVOR=release` before `pod install`, runs `xcodebuild`
with `-jobs 2`, `-showBuildTimingSummary`,
`COMPILER_INDEX_STORE_ENABLE=NO`, Swift/Clang CAS (`SWIFT_ENABLE_COMPILE_CACHE`,
`CLANG_ENABLE_COMPILE_CACHE`, `SWIFT_ENABLE_EXPLICIT_MODULES`,
`SWIFT_COMPILATION_MODE=wholemodule`), `DEBUG_INFORMATION_FORMAT=dwarf` /
`DWARF_DSYM_FILE_SHOULD_ACCOMPANY_PRODUCT=NO`, `--prefer-offline` on cached
`npm ci`, patches the scratch `ExpoModulesJSI` nested `xcodebuild` to
single-arch `arm64` `dwarf` `-jobs 2`, reparses and validates patched
`Pods.xcodeproj/project.pbxproj` before atomic replacement, enables warm
config-namespaced Metro transforms only in default `launch` mode when no extra
`EXPO_PUBLIC_*` variables are set, merges and atomically writes the 85-job slim
`disabled.plist` (including `com.apple.apsd`, whose push-courier retry storm
competes with boot) inside a `0o700`
`/private/var/tmp/com.apple.CoreSimulator.SimDevice.<UDID>` directory before
booting a slim simulator (`--disabledJob=...` retained as defense-in-depth)
strictly sequentially after `xcodebuild` finishes, verifies disabled jobs via
`launchctl print-disabled system` in an owned process group that is reaped on
timeout (Darwin `EPERM` from an exited group counts as reaped), records
`simulator_boot_breakdown_seconds` (create, restore, disabled-jobs write, boot,
bootstatus, verification, install and total, keeping a failed warm attempt's
timings) with start/end load averages, proves new simulator-image seeds on a fresh
second UDID after deleting the source UDID (with one bounded consumer cold
slim-boot fallback on pre-acceptance warm-hit failures), guards
`simctl bootstatus -b` with one bounded retry on the `SimDeviceSet`
`devicePair` `SIGABRT` race, confirms positive UDID absence before removing
per-UDID temp state dirs, and overlaps owned scratch and simulator cleanup on
every exit path.

Verified Native Shells are seeded and proven by the trusted `seed` job and
reused only by read-only consumers after full re-verification; no complete
built product is ever restored for execution. A shell is `Form.app` with only the outputs
of the "Bundle React Native code and images" phase removed (`main.jsbundle`,
`main.jsbundle.map` and `assets/`), packed as a deterministic PAX tar (sorted
entries, uid/gid 0, empty owner names, mtime 0, regular files only, relative
in-tree symlinks only) inside a gzip with mtime 0 and no file name, next to
`shell.sha256` and a `metadata.json` entry manifest (path, type, mode, size and
SHA-256 or symlink target). Two layers identify a shell. Layer 1 is the
exact-key-only cache locator `lift-ios-shell-v1-{launch,e2e}-<shell_key>`,
never with `restore-keys:`: the `seed` job only checks it with `lookup-only: true`,
while consumers download that exact key; `shell_key` hashes the
toolchain, the raw driver digest, the app lockfile, `package.json`, `app.json`,
the app config, `modules/**`, `plugins/**`, `assets/**` and
`scripts/native-fingerprint.mjs`, and is simply omitted (leaving every other
cache enabled) when any input cannot be hashed. Layer 2 is a deep fingerprint
the driver computes after prebuild and before `pod install`: the exact driver
bytes, the absolute app path, Xcode/clang/swiftc/SDK/CocoaPods/Node identities,
the pinned template, every generated `ios/` entry (path, mode, bytes and
symlink target), the autolinking resolution, `native-fingerprint.mjs` output,
the `hermesc` binary and the bundle-phase scripts, finalized with the build
mode, the embedded API origin and, for E2E, this invocation's DER
entitlements. On a Layer 1 miss, launch builds (and the `seed` job) and E2E
builds run `--prove-shell-on-miss`: the driver packs the shell inside owned
scratch, moves the built `Form.app` aside, extracts the shell at the same
product path, replays the real bundle phase script from the generated
`project.pbxproj` with the Form target's `xcodebuild -showBuildSettings`
environment as recorded in the shell's `metadata.json` (identifier settings
only, with the canonical phase-script digest), requires that the phase writes nothing but stripped paths and that
the recomposed app equals the `xcodebuild` product byte for byte, then restores
and re-verifies the original product. Only the trusted `seed` job publishes
proven shells, from `--save-shell-dir` (launch) and `--save-e2e-shell-dir`
(an incremental `SKIP_BUNDLING=1` E2E relink of the accepted launch build, with
the stale launch `EXConstants` `app.config` removed and E2E signing
re-verified, proven against that relink with only the JS bundle allowed to
differ). Any failure clears both staging directories, and the save steps
publish only complete staging whose archive matches `shell.sha256`.

Eligible consumers (the `simulator` job and E2E, when `cache_keys` is enabled
and produced a `shell_key`) restore the exact launch or E2E shell into
`~/.lift-ios-cache/shell-{launch,e2e}`, clear a miss, symlink or partial
extraction there without affecting any other cache, and pass
`--use-shell --shell-cache <dir>` (still with `--prove-shell-on-miss` on a
miss). The driver accepts reuse only with `--cache-mode read` and re-verifies
the shell before using it: the recomputed Layer 2 digest, schema, mode and API
origin; `shell.sha256` against the archive and metadata; the recorded bundle
phase script and build settings (including the absolute `ios/` and `Pods`
paths) against this run's generated project; the `hermesc` digest; a safe
extraction with no bundle-owned members that matches the entry manifest;
`Info.plist` identity; a freshly resolved `EXConstants` `app.config` (via
`expo-constants`' `getAppConfig.js`) byte-identical to the shell's, with an
API origin matching the mode; an `arm64` slice; and signing
(`verify_e2e_simulator` for E2E, absent entitlements plus
`codesign --verify --strict` for launch). Any mismatch records
`native_shell.status=fallback` with its reason and runs the full
`pod install` + `xcodebuild` path. On a verified hit the driver skips
`pod install`, the ExpoModulesJSI patch and `xcodebuild`, and runs the real
`react-native-xcode.sh` bundle phase with the recorded environment in parallel
with simulator create, boot, `bootstatus` and verification (and, in E2E, the
Maestro precheck). The install waits for that bundle; a bundling failure, a
change to any non-bundle entry, or a missing or wrong-format `main.jsbundle`
cancels the overlapped work and fails the run, and a boot failure cancels
bundling. The manifest records `native_shell.status=hit` with the Layer 2,
archive, executable, `EXConstants` and fresh-bundle digests and timings before
packaging, install and `check_launch` or the journeys run.

## 3-Lane + Asynchronous Trunk-Sync

Lane 1 variations on Lift `var/*` and `work/*` branches use Lift builds and
drafts with zero Form PRs, markers or CI. In Lane 2, promote winners to
`build/lift` once Lift's required **Public app, API and portable checks** job
passes and Lift's review and acceptance requirements are met. The job runs
`python3 -B scripts/public-boundary.py` immediately after verifying the
checked-out SHA and before dependency setup. Form pulls batched trunk
checkpoints with `tools/lift/sync.py` and records `Lift-Sync: <full-sha>`.
Lane 3 keeps private research, designs and overlays in Form's `docs/`,
`sources/` and `configs/`.

Tier 0 privacy violations block Lift. Form overlays, sync lag and Form-side
conflicts are handled independently of Lift builds and merges.
`Form-PR:` and `Lift-PR:` markers are optional compatibility for in-flight
legacy pairs. See [PAIRED-DEVELOPMENT.md](PAIRED-DEVELOPMENT.md).

Required-check PR-to-green targets are median 10 minutes and p90 20 minutes
including queue time; required-job duration targets 390 seconds. These are
measurement budgets, not weaker assertions or a change to timeout limits.

## Simulator evidence

Manual dispatch remains available for any pushed source revision. The read-only workflow token is
not persisted by checkout. No private secrets or signing accounts are required.

The Linux `native-shadow` job runs the portable stdlib self-tests
(`scripts/native-impact.test.py` and `apps/form/scripts/ci-ios-simulator.test.py`)
before macOS allocation. On macOS, the post-checkout identity step records a
versioned SHA-256 fingerprint of the head's app tree and root attributes, the
checked-out tooling's driver tree, workflow, helper and self-test. A separately
domain-separated record digest binds these inputs to explicit source/tooling/
workflow provenance. Equal content can retain its fingerprint across heads;
the provenance record still changes. Head and tooling are separate revisions.
An absent root `.gitattributes` is recorded as absent, never as an
empty file. Missing objects, ref mismatches or unsupported file types/modes
leave the fingerprint unavailable and select full/unknown.

This is shadow recording only: dependency closure (including dynamic imports,
config and install hooks) remains unproved, so identity eligibility and reuse
are always unknown and execution is always full. No prior-run lookup, artifact
reuse or native skipping occurs. Only after build, smoke checks and artifact
upload succeed does `native executed <fingerprint>` record actual execution for
that run/attempt. A skipped marker or its name alone is not a receipt; the step
and whole job must succeed. Even a successful marker is not reuse authorization
or qualification of another head/base. Live cancellation latency and native
speed improvements have not been measured by these portable checks.

Each invocation owns a fresh scratch directory and one simulator. Success,
failure and handled cancellation clean those resources; the disposable VM is
the hard-termination fallback. Logs and deliverables live outside scratch.
An upload error fails the job even if compilation passed: inspect `manifest.json`
and do not treat a missing artifact as a downloadable build. Artifact storage
capacity is independent of free public compute. Retention is one day.

Launch acceptance uses the exact PID returned by `simctl launch`, its simulator
and executable path, a non-zombie process state and at least 15 seconds of
process lifetime. The final process check runs after screenshot capture and
simulator diagnostics. Missing or malformed process evidence fails verification;
a timed-out simulator query is recorded as unavailable rather than app death.
Screenshot capture permits two 60-second attempts with a five-second gap and
separate output paths/logs. A successful PNG capture is still required. Inspect
the resulting `launch.png` before claiming that the initial screen rendered.

## Local shipping hooks

`apps/form/ship.profile.json` supplies the app directory, Node version and
commands for `ios-ship`. Install locked dependencies with `npm ci` in both
`apps/form` and `services/api`. Run `npm run preflight:fast` and `npm run web`
from `apps/form`. The web command writes the public preview to `dist/` when
run with the default config.

`FORM_PRIVATE_OVERLAY_FILE` accepts an absolute path to a JSON file outside
the checkout. Its allowed fields are `name`, `scheme`, `ios.bundleIdentifier`,
`ios.buildNumber`, `ios.infoPlist` encryption and transport security settings,
and `extra.apiBaseUrl`, `extra.slotId`, `extra.experimentKey`, `extra.buildSha`.
An overlay API origin is embedded in the built app. Keep that overlay on the
private build host and omit it from public web exports and simulator jobs.

The ship caller supplies `FORM_IOS_BUILD_NUMBER`, `FORM_IOS_BUNDLE_ID`,
`FORM_IOS_APP_NAME`, `FORM_IOS_URL_SCHEME`, `FORM_SLOT_ID`,
`FORM_EXPERIMENT_KEY` and `FORM_BUILD_SHA` to override overlay values. The
same inputs must reach Expo prebuild and the archive's JavaScript bundle step.
The ship caller owns monotonic build numbering and slot assignment for `main`
and `exp-01` through `exp-10`. Xcode `Release` selects the native build
configuration. The external overlay selects internal distribution identity.
If prebuild changes the Xcode project name, resolve the scheme from the
generated workspace basename.

Run `node scripts/native-fingerprint.mjs` in `apps/form` to print the native
fingerprint and its input labels. Build number, slot, experiment, commit stamp
and API origin can change without invalidating that fingerprint. Native identity
and transport security settings do invalidate it. Settings and the offline
sign-in screen expose the build stamp and a training service diagnostic.

## Synthetic installed-app journeys

`Lift native E2E` (`lift-ios-e2e.yml`) is advisory and runs nightly at
2:23 AM EDT / 1:23 AM EST (06:23 UTC)
on the default branch, on manual dispatch, and on relevant same-repository PRs
carrying the `native-e2e` label. PR opens, synchronizations and reopens qualify
while the label is present; adding that label also qualifies. PR path filters
cover `apps/form/**`, `services/api/**`, `packages/**`, the E2E workflow and its
CI-placement test. PR edits and unrelated label additions do not run journeys.
Qualifying runs share a PR/ref concurrency group and cancel superseded work;
ignored label events cannot cancel an active qualifying run. Manual dispatch
can test a pushed source SHA even when PR path filters exclude the change.

It builds the exact source SHA once, installs it on one owned iPhone 17
simulator, and runs five ordered Maestro journeys against the real local API.
The fixture uses deliberately public synthetic credentials, real HTTP auth and
SQLite, and deterministic first-plan preparation with existing catalog IDs.
It installs API dependencies once in the archived scratch tree (in parallel with
app dependencies) and runs the TypeScript fixture directly; it does not build
private research projections. On trusted `build/lift` and `build/lift`-targeted
PR runs, the workflow operates strictly read-only (`cache-mode: read`, zero
cache saves), restoring `lift-ios-deps-v3-*`, `lift-ios-xcas-v6-*`,
`lift-ios-api-deps-v1-*`, exact-key
`lift-ios-pods-v1-*` (verified `prebuilt-pods` and `expo-modules-jsi`) and
exact-key `lift-maestro-v1-*` caches seeded exclusively by
`form-ios-simulator.yml`'s `seed` job, builds with `--jobs 2 --cache-mode read`,
and re-verifies the cached Maestro archive against its pinned SHA-256 via
`LIFT_MAESTRO_CACHE_DIR`; a complete `Form.app` is never restored. It restores
the exact-key `lift-ios-shell-v1-e2e-*` shell read-only (`shell_e2e_cache`, zero
`restore-keys:`, never saved) and passes `--use-shell --shell-cache` so a
verified hit skips `pod install` and `xcodebuild` and only compiles the JS bundle and assets fresh
with `--reset-cache` while the simulator boots, re-running
`verify_e2e_simulator`; a mismatch falls back to the full build, and a miss
also passes `--prove-shell-on-miss` so the E2E build proves its own native
shell round trip inside scratch. After
`xcodebuild` finishes, the Maestro install and its Java/Maestro version probes
run in the background while the simulator boots, and are cancelled and reaped
if boot fails. The evidence manifest and `summary.md` add per-command-type
Maestro timings (count, total, p95 and max milliseconds) parsed from the debug
`commands` JSON; only command type names and numbers are kept.

E2E keeps `--reset-cache` so every bundle uses the synthetic API origin.
It never restores, imports or publishes Metro transforms and has no Metro cache
step; only ordinary launch builds can reuse a validated `lift-ios-metro-v1-*`
cache. The API `npm ci` restores `lift-ios-api-deps-v1-*` read-only into
`~/.lift-ios-cache/api-npm` and passes it as `npm_config_cache` (falling back to
the shared `npm` cache when it is absent, with `--prefer-offline` unchanged); a
missing or malformed `api-npm` directory is cleared without disabling the other
caches.

```sh
gh workflow run lift-ios-e2e.yml --repo Jones-Systems/lift \
  --ref BRANCH_WITH_E2E_WORKFLOW -f source_sha=FULL_40_CHARACTER_LIFT_SHA
PYTHONDONTWRITEBYTECODE=1 python3 apps/form/scripts/ios_e2e.test.py
python3 -B scripts/ci-placement.test.py
```

Select a branch containing this workflow; after integration that is `build/lift`.
The requested source SHA must also contain the E2E tooling and journeys.

`--mode e2e` embeds `http://127.0.0.1:47621` and produces
`Form-e2e-simulator-arm64.zip`. This artifact requires the synthetic backend to
exercise its authenticated paths. Default `--mode launch` retains disabled
port 9, its process-survival check and `Form-simulator-arm64.zip`.
Only E2E mode adds simulator Keychain entitlements to the generated Form Release
target's link inputs. It embeds XML in `__TEXT,__entitlements` and DER in
`__TEXT,__ents_der`; both contain only `application-identifier` and one
`keychain-access-groups` entry scoped to `com.jonessystems.form.private`.
The driver uses the runner's `/usr/bin/derq` only for DER encoding and
the existing locked `xcode` package for target-specific link settings, preserving
other targets and existing flags. It follows the pinned
[rules_apple linking mechanism](https://github.com/bazelbuild/rules_apple/blob/27c50237cc62dfb8fb08a657ca941f6cb1498274/apple/internal/linking_support.bzl#L501)
and [DER encoding command](https://github.com/bazelbuild/rules_apple/blob/27c50237cc62dfb8fb08a657ca941f6cb1498274/apple/internal/entitlements_support.bzl#L380).

There is no post-build re-signing. The linker-created ad-hoc host signature is
retained, and iOS entitlement slots in that signature are rejected: simulator
entitlements and host code-signature entitlements are separate mechanisms.
Before final executable hashing, packaging or installation, the driver reads
both sections from the arm64 executable and checks the extracted XML's exact
identity. The encoder input XML must parse to the expected entitlement dictionary;
its output must be nonempty and at most 65536 bytes. That invocation's output is
retained in memory across compilation, and the extracted DER section must match
it byte for byte. This proves preservation of the native encoding without a DER
decoder. The driver verifies the executable's original signature with
`codesign --verify --strict --ignore-resources Form.app/Form`. A linker ad-hoc
signature does not seal bundle resources; the resource check is omitted while
executable hashes and strict validation remain required. This follows Apple's
[linker-signature verification guidance](https://developer.apple.com/documentation/macos-release-notes/macos-big-sur-11_0_1-universal-apps-release-notes)
and the pinned [resource/strict validation separation](https://github.com/apple-oss-distributions/Security/blob/db15acbe6a7f257a859ad9a3bb86097bfe0679d9/OSX/libsecurity_codesigning/lib/StaticCode.cpp#L2788).
Before that command, the driver retains `diagnostic-Form-executable.bin` and
`diagnostic-Form-Info.plist`, with SHA256 values in `diagnostic_files_sha256`.
These are diagnostic copies of the exact executable and bundle metadata, not an
installable app or passing acceptance. A verification error still fails the run,
leaves signing unverified and prevents packaging, installation and journeys.
Diagnostic files survive owned scratch cleanup and are included in evidence
hashes on successful and failed verification paths.
Missing, malformed or mismatched evidence fails the build. The manifest records
`signing: linker-ad-hoc-simulator` and `signing_verified: true` only after those
checks, together with the simulator entitlements, `simulator_der_matches_input`
and host signature flags/slots. Input files, extracted sections and verification
logs remain in hashed evidence. No developer account, certificate or provisioning profile is
used. Ordinary launch mode retains `signing: disabled`. Portable checks use
synthetic Mach-O fixtures, the retained native DER fixture and a fake that accepts
only the qualified encoder command; native Keychain and simulator
launch behavior require the hosted journeys. The target-settings check also
uses the repository's existing Node prerequisite.

`apps/form/e2e/journeys.json` owns fixture inputs, expected profile values,
journey names and screenshot basenames. The five ordered journeys are:

1. `01-account-first-plan`: email account creation/error through onboarding and a saved first plan.
2. `03-workout-log`: workout set editing/removal/history.
3. `04-session-lifecycle`: session restore, sign-out, server revocation/401 and sign-in recovery.
4. `06-settings`: unit persistence and navigation.
5. `07-body-session-only`: manual body measurements and session-only clearing.

Settings verifies the existing name survives relaunch; it does not claim an
editable name field. The combined journeys preserve the account-created,
restored/sign-out/sign-in and rejected-session diagnostic screenshots before
their final required screenshots.
No saved body-measurement, external-provider, purchase, signing or private
research acceptance is claimed.

The workflow uses pinned Maestro 2.11.0 (official ZIP SHA256
`5384593cb4e7a106489e75a821d157dd43f4e438df6bc308b72e82c685e1283a`), verified
before execution, and the runner's arm64 Java 17 installation. The helper
requires Java 17 or newer, disables analytics/update checks and routes the
pinned CLI's unused asynchronous API lookup to disabled loopback. Tools and
state stay under invocation scratch; no global installer or paid API is used.
The job limit is 80 minutes, with 75 minutes for build/journeys and 20 minutes
for Maestro. There are no automatic journey retries. Public compute eligibility
does not provide unlimited artifact storage; evidence retention is one day.

Acceptance requires all five exact-name JUnit testcases with Maestro status
`SUCCESS` and no failures, errors or skips; a complete CRC-checked PNG per journey; a finalized MP4 with
video payload and `moov`; and the backend's persisted plan/workout/set/profile
assertions. `manifest.json` records the source, tool pins, synthetic scope and
SHA256 of every other retained evidence file, including `summary.md`. The
Actions summary records the manifest hash. Each journey's screenshot is the
one `maestro-debug/<journey>/takeScreenshot/<journey>.png`, beside that
journey's hierarchy and debug output; `journeys.mp4`
records the entire suite. These validations prove evidence completeness, not
visual correctness. Inspect the actual PNGs and video frames from the same run
before claiming that the journeys rendered correctly.

The parent waits for the owned recorder's ready message before starting Maestro.
Teardown finalizes it with SIGINT before simulator shutdown/delete, then stops
Maestro and the fixture. Handled cancellation gives recorder/Maestro/backend
4/1.5/1 seconds, ignores repeated signals only while unwinding cleanup, and
preserves the original failure alongside cleanup errors. These are per-child
budgets; simulator operations, file cleanup and hashing take additional time.
They do not guarantee completion within a hosting service termination window.
Video validation and backend-root removal are recorded even after a failed or
cancelled journey. Simulator shutdown and delete each get up to 120 seconds
(1 second when cancelled), then the run must see the owned UDID absent from
`simctl list devices -j` within 90 seconds. A shutdown/delete timeout is
recorded in `simulator_cleanup_timeouts` and excused only by that proven
removal; command failures and unconfirmed removal remain cleanup errors.
Any cleanup error fails an otherwise successful run. All scratch/database paths are invocation
owned and outside `/tmp`; retained evidence is outside scratch. Runner loss or
SIGKILL may prevent cleanup/video finalization and cannot produce passing
acceptance. Failure artifacts are diagnostics, not a successful run.
