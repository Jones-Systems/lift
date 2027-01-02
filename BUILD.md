# Simulator builds

Use the `Lift iOS simulator` workflow on the `build/lift` default branch.
Manual dispatch accepts an optional full lowercase SHA in this repository.
Without it, the selected ref's commit is used. A blank dispatch on `build/lift`
only builds if a shared cache key is missing. Supply the exact SHA when you
need a downloadable app even if all caches are warm.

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
iOS 27 simulator. After booting that simulator, install and launch the app
(on a Mac with `build-gate`, boot it with `build-gate sim-boot UDID`):

```sh
xcrun simctl install booted /path/to/Form.app
xcrun simctl launch booted com.jonessystems.form.private
```

The job uses the standard arm64 `xcode-27` runner, Xcode 27.0 / 27A266a,
Node 24.24.0, CocoaPods and the locked Expo dependencies. The driver rejects toolchain
drift. Native modules, fonts, local bundle identity and Form scheme are retained.
It does not use a private npm registry or fetch private source during the build.

On a Mac with `build-gate`, the driver queues `pod install`, `xcodebuild`,
simulator creation and boot behind other builds on that machine. `xcodebuild`
then gets at most `--jobs` jobs and compiles whole Swift modules on one thread.
The driver exits 75 if there was no room in time: the step did not start and
nothing failed. Without `build-gate`, including on GitHub, the commands are unchanged.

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

## Shared caches

The `seed` job in `form-ios-simulator.yml` is the only publisher. On
`build/lift` it runs daily at 04:43 UTC, 100 minutes before nightly E2E,
on a tip dispatch, and on pushes affecting these inputs.

- App inputs include `package.json`, `package-lock.json`, `tsconfig.json`,
  `app.json`, `app.config.*`, `babel.config.*`, `.babelrc*`, `metro.config.*`,
  `scripts/ship-config.cjs` and non-Markdown files under `modules/` and
  `plugins/` in `apps/form/`.
- Tooling inputs include both iOS Python drivers in `apps/form/scripts/`,
  the simulator workflow and `scripts/native-impact.py`, which supplies
  the shared exact Node version to both workflows.

A scheduled run, qualifying push or blank tip dispatch looks up the five
exact keys without downloading archives. Five hits finish the seed without
a build, upload or execution receipt. A miss triggers a verified build and
publication of missing entries after the evidence upload. An explicit tip
SHA always builds. Other dispatches, same-repository PRs and E2E are
read-only. An unknown source or workflow identity disables restores.
A writer requires the full verified input digest. Scheduled runs verify the
repository and `refs/heads/build/lift` even when the payload omits the default
branch. Pushes and dispatches require an explicit matching default branch.

| Key family | Contents and fallback |
| --- | --- |
| `lift-ios-deps-v3` | npm, CocoaPods, React Native Maven tarballs and pinned Expo template. Fallback within one toolchain. |
| `lift-ios-xcas-v6` | Content-addressed Swift and Clang compiler results only. Fallback within one toolchain. |
| `lift-ios-metro-v1-<node>-<lock>-<namespace>` | Exact key only. Launch transforms for one namespace. |
| `lift-ios-pods-v1` | Exact key only. Immutable `strip -S` Pod archives and the manifest- and arm64-verified ExpoModulesJSI slice. |
| `lift-maestro-v1` | Exact pinned Maestro CLI archive, verified again by E2E. |

The launch driver uses the checked-out source for both the Metro key and the
transform directory. It hashes the namespace schema, `package.json`,
`package-lock.json`, `tsconfig.json`, `app.json`, `scripts/ship-config.cjs`,
and all `app.config.*`, `babel.config.*`, `.babelrc*` and `metro.config.*` files.
The seed only saves Metro when the driver exports files into the expected
namespace. Empty exports, zero-byte files, links and leftover namespaces
prevent publication.

The seed checks each archive independently before saving. Downloads require
npm package content, CocoaPods downloads, a React Native tarball and the
hash-pinned Expo template. The compiler cache needs a nonempty regular file.
The Pod archive must pass validation for all six expected generations and
the matching ExpoModulesJSI simulator slice. The summary shows readiness and
each save step's outcome, including skipped saves.

Runner image revisions are diagnostic only. The toolchain key tracks the OS,
Xcode build, simulator SDK, Node and CocoaPods. The Pod key tracks native
tool versions, dependency and config inputs, and `PREBUILT_PODS_CACHE_EPOCH`.
Both workflows use the driver's `--pod-input-digest` on the source app. It
shares the post-install file selection for Expo config, ship config, local
modules and plugins.
Change the epoch for incompatible build or archive changes that the post-install
fingerprints cannot detect. The driver still checks the installed project,
toolchain, headers, sources and generated inputs before using individual Pods.
Each build creates fresh DerivedData, Form.app and simulator state. The Actions
summary separates archive matches (exact hit, prefix, miss or unavailable)
from compiler reuse, xcodebuild time and Maestro journey time.

The driver sets `EXPO_PRECOMPILED_FLAVOR=release` before `pod install`, runs `xcodebuild`
with `-jobs 2`, `-showBuildTimingSummary`,
`COMPILER_INDEX_STORE_ENABLE=NO`, Swift/Clang CAS (`SWIFT_ENABLE_COMPILE_CACHE`,
`CLANG_ENABLE_COMPILE_CACHE`, `SWIFT_ENABLE_EXPLICIT_MODULES`,
`SWIFT_COMPILATION_MODE=wholemodule`), `DEBUG_INFORMATION_FORMAT=dwarf` /
`DWARF_DSYM_FILE_SHOULD_ACCOMPANY_PRODUCT=NO`, `--prefer-offline` on cached
`npm ci`, patches the scratch `ExpoModulesJSI` nested `xcodebuild` to
single-arch `arm64` `dwarf` `-jobs 2`, reparses and validates patched
`Pods.xcodeproj/project.pbxproj` before atomic replacement, enables warm
config-namespaced Metro transforms only in default `launch` mode when no extra
`EXPO_PUBLIC_*` variables are set, merges and atomically writes the 84-job slim
`disabled.plist` inside a `0o700`
`/private/var/tmp/com.apple.CoreSimulator.SimDevice.<UDID>` directory before
booting a slim simulator (`--disabledJob=...` retained as defense-in-depth)
strictly sequentially after `xcodebuild` finishes, verifies disabled jobs via
`launchctl print-disabled system`, guards
`simctl bootstatus -b` with one bounded retry on the `SimDeviceSet`
`devicePair` `SIGABRT` race, confirms positive UDID absence before removing
per-UDID temp state dirs, and overlaps owned scratch and simulator cleanup on
every exit path.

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
in parallel with the read-only macOS job. The cache writer waits for the
portable checks. On macOS, the post-checkout identity step records a
versioned SHA-256 fingerprint of the head's app tree and root attributes, the
checked-out tooling's driver tree, workflow, helper and self-test. A separately
domain-separated record digest binds these inputs to explicit source/tooling/
workflow provenance. Equal content can retain its fingerprint across heads;
the provenance record still changes. Head and tooling are separate revisions.
An absent root `.gitattributes` is recorded as absent, never as an
empty file. Missing objects, ref mismatches or unsupported file types/modes
leave the fingerprint unavailable and select full/unknown.

A same-repository PR may target a stacked branch. A merge commit with exactly
two parents and the exact PR head as its second parent can still read caches
if its first parent differs from the event base and all other provenance and
checkout checks pass. That mismatch leaves both digests empty and suppresses
the execution receipt. The shadow comparison still requires both exact parents.

Shadow prediction never skips a requested build. Dependency closure (including
dynamic imports, config and install hooks) remains unproved. Every app build
starts from source without looking up a prior app or reusing its artifacts. Only after build, smoke checks and artifact
upload succeed does `native executed <fingerprint>` record actual execution for
that run/attempt. A skipped marker or its name alone is not a receipt; the step
and whole job must succeed. Even a successful marker is not reuse authorization
or qualification of another head/base. Live cancellation latency and native
speed improvements have not been measured by these portable checks.

Each build owns a fresh scratch directory and one simulator. Success,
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

## Server build

Follow [Your first server](services/api/first-server.md) for settings, account deletion, startup and backups on Linux.
To build and start the API from this repository alone, use Node 24 or later and export the
[required settings](services/api/README.md#runtime-configuration).

```sh
cd services/api
npm ci
npm run build:server
```

If you set `FORM_ACCOUNT_DELETION`, set up the ledger before `--check-config` or startup.
Use `node dist/src/cli.js --set-up-account-deletion --first-time` only if these accounts have never had deletion
enabled. For existing ledgers and recovery, follow [Account deletion](services/api/README.md#account-deletion).

```sh
node dist/src/cli.js --check-config
FORM_RELEASE_ID="$(git rev-parse --short=12 HEAD)" npm start
```

`build:server` compiles only the server into `dist/`. `npm run build` also builds two research
files from private inputs, so outside the private Form repository it stops after compiling.
A server without those files runs, but reports its research answers as unavailable.
`--check-config` reports a wrong setting or a database or ledger the server would refuse, without starting
the service. `/health` returns `FORM_RELEASE_ID` as `release`, or `unknown` when it isn't set.

## Schedule rollout and rollback

The first schedule change, undo, weekly save or plan archive after this release rewrites that
account's `documents` row of kind `schedule` with new fields. There is no SQL migration.

1. **Deploy the API first.** Installed apps keep working. An app that loaded a suggested schedule
   before the deploy may be asked to load it once more.
2. **Then release the app** with the Your week screen. On an older API that screen says it isn't available yet.

**Rolling the API back:** the previous server refuses a rewritten schedule with
`503 stored_schedule_invalid`, for both reads and changes. It leaves the row untouched. Other
accounts, plans and workouts are unaffected. List the affected accounts with:

```sql
SELECT account_id FROM documents WHERE kind='schedule' AND json_type(data,'$.fixed') IS NOT NULL;
```

**Recovery:** deploy this release again; the schedules open as they were. Prefer that to editing
rows. `document_revisions` still holds each schedule as it was before the rewrite, but restoring
one drops every later change, so it needs its own approval and a verified backup.

## Local shipping hooks

`apps/form/ship.profile.json` supplies the app directory, Node version and
commands for `ios-ship`. Install locked dependencies with `npm ci` in both
`apps/form` and `services/api`. Run `npm run preflight:fast` and `npm run web`
from `apps/form`. The web command writes the public preview to `dist/` when
run with the default config.

`FORM_PRIVATE_OVERLAY_FILE` accepts an absolute path to a JSON file outside
the checkout. Its allowed fields are `name`, `scheme`, `ios.bundleIdentifier`,
`ios.buildNumber`, `ios.infoPlist` encryption and transport security settings,
and `extra.apiBaseUrl`, `extra.siteUrl`, `extra.slotId`, `extra.experimentKey`,
`extra.buildSha`.
An overlay API origin is embedded in the built app. Keep that overlay on the
private build host and omit it from public web exports and simulator jobs.

The ship caller supplies `FORM_IOS_BUILD_NUMBER`, `FORM_IOS_BUNDLE_ID`,
`FORM_IOS_APP_NAME`, `FORM_IOS_URL_SCHEME`, `FORM_SLOT_ID`,
`FORM_EXPERIMENT_KEY`, `FORM_BUILD_SHA` and `FORM_SITE_URL` to override overlay values. The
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

## Try Form with made-up data

`apps/form/scripts/try-form.py` runs the committed source against a server that holds only
made-up accounts. It needs Node 24 on `PATH`, Xcode and CocoaPods, and queues its heavy steps
through `build-gate` where that is installed. Commit first, then run it from anywhere in the
checkout. Files stay in `~/.cache/form-try` (`FORM_TRY_HOME` changes that), so the server and
the apps keep working after the worktree is gone.

**In a simulator.** Boot one with `build-gate sim-boot UDID` or the Jones Code device tools, then:

```sh
python3 apps/form/scripts/try-form.py server
python3 apps/form/scripts/try-form.py sim UDID
```

Open Form, choose **Continue with email**, then create an account with `test1@synthetic.invalid`
to `test10@synthetic.invalid` and a password of 12 characters or more. Other addresses are refused.
On the injury question, choose **Continue** with nothing ticked to get a starter plan: **Skip** means
not answered, and Form then makes none. The app has its JavaScript inside, so Metro is
not needed. Starter plans are on; sign-in with Apple, Google, Facebook or a phone number is not set up.

**On an iPhone, without TestFlight.**

```sh
python3 apps/form/scripts/try-form.py server --phone
python3 apps/form/scripts/try-form.py phone
```

The first command listens only on this Mac's Tailscale address, so the iPhone needs Tailscale on.
The second makes `~/.cache/form-try/phone/Form-Test.zip`, an app named **Form Test** that uses the
`exp-10` slot's identity, so it replaces Form Lab 10 but not Form. It signs with a development
profile and certificate that are already on the Mac and never contacts Apple. If no profile fits,
or the app needs a right the profile lacks, it stops: a new certificate, profile or device needs
the owner's approval. Only devices in the profile can run the app.

On a Mac that is paired with the iPhone, unzip the file and run:

```sh
xcrun devicectl list devices
xcrun devicectl device install app --device DEVICE_ID "Form Test.app"
```

The iPhone must be unlocked, trust that Mac, and have **Settings > Privacy & Security >
Developer Mode** on.

Each server is opened as a small background app, so it keeps running after an agent's session
closes. Nothing starts it at login: after the computer restarts, run its `server` command again.
Accounts are kept.

`stop` and `stop --phone` stop the servers. To start again without accounts, stop the server and
delete `~/.cache/form-try/sim/data` or `~/.cache/form-try/phone/data`.

## Release configuration

`apps/form/app.config.js` holds the policy for a build that people outside the
team can install. `scripts/ship-config.cjs` applies it, then adds the ship
caller's identifiers and build stamps. With `FORM_BUILD_PROFILE` unset or
`development`, the result is exactly `app.json`.

A release needs these two variables at prebuild **and** at the archive's
JavaScript bundle step:

| Variable | Release value |
| --- | --- |
| `FORM_BUILD_PROFILE` | `release` |
| `EXPO_PUBLIC_FORM_API_URL` | Exact `https://` origin with a public host name. Anything else fails config evaluation. |

Do not set `FORM_PRIVATE_OVERLAY_FILE` for a release. An overlay selects an
internal build and **skips this policy completely**, even with
`FORM_BUILD_PROFILE=release`. The bundle identifier and URL scheme default to
the values in `app.json`; the API trusts `formprivacy://` as an exact origin, so
changing the scheme needs a matching API change.

Compared with development, a release:

- removes the local-network and Apple Health purpose strings;
- sets App Transport Security to explicit defaults with no exceptions, because
  the Expo prebuild template otherwise keeps `NSAllowsLocalNetworking`;
- leaves `modules/form-health`, and with it HealthKit, out of the Podfile;
- uses the project slug `form`;
- adds the privacy manifest below.

The camera, microphone and speech strings stay: Form Check uses the camera, and
onboarding offers dictation. Form Check picks videos through the system picker,
which needs no photo permission, but the photo string also stays because the
linked `expo-file-system` references photo library APIs.

Use `expo prebuild --clean`. Reusing an `ios` directory from a development build
keeps its removed Info.plist entries.

### Check a release candidate

In `apps/form`, run `npm run check:release` with the public build settings
available to the build process. Include `FORM_SITE_URL` for the privacy,
terms and support pages. This command reports all missing or incompatible
settings together. A missing setting makes it exit with status 1. Review
items do not change the exit status. An unverified API blocks the optional
free release and is a review item otherwise.

To include server readiness, pass only the sanitized JSON output of the API's
`--check-config` command on standard input to
`npm run check:release -- --server-check`. Keep the API environment separate.
The check reads no overlay or signing files and makes no network requests.
It reports configuration only. Confirm website reachability, recovery,
first-plan creation, access to workouts and deletion on a test account, and
inspect the final archive separately.

### Optional free release

`FORM_FREE_RELEASE` defaults to `false`. To select it, set it to `true`
in each of these separate environments. No app request can change API access.

1. Build the live site with `node live/build.mjs --output <empty-directory>`
   in `apps/form-website`. Supply `FORM_LEGAL_NAME`, `FORM_CONTACT_EMAIL`,
   `FORM_SITE_URL` and `FORM_MINIMUM_AGE`. This produces the iPhone home,
   privacy, terms and support pages. Old workspace and billing links open
   the home page. Review the draft policies before publishing.
2. Give the API that directory as `FORM_WEB_ROOT`. Use
   `FORM_REGISTRATION={"mode":"open"}`, `FORM_STARTER_FIRST_PLAN=true`,
   credential mail and an initialized deletion ledger with
   `acceptRequests: true`. Leave the subscription requirement off.
   The API refuses incompatible paid settings and mismatched manifests.
3. Use `FORM_BUILD_PROFILE=release`, the public `EXPO_PUBLIC_FORM_API_URL`
   and the same `FORM_SITE_URL` for the release check, Expo prebuild and
   bundling. Leave private overlays, membership, Health, guided photos,
   activity and adaptive coaching off. Run the check above with
   `--server-check` and the sanitized API output. A missing or conflicting
   result blocks the check. Rebuild all three together when changing modes.

Only email sign-in is offered. The privacy manifest omits phone numbers and
SecureStore does not add a Face ID prompt. Camera and Photos text covers movement
checks and video selection. Microphone and speech recognition text covers
on-device dictation. Local reminders remain opt-in. No Health, local
network, Apple sign-in or remote notification entitlement is required.
Native dependencies can still link purchase, voice and sign-in code.
Inspect the archived app's usage descriptions, entitlements and privacy
manifest and test permission prompts on device before submission.

### Privacy manifest

No tracking and no tracking domains.

| Required-reason API | Reason | Source |
| --- | --- | --- |
| User defaults | `CA92.1` | React Native, `expo-constants`, `expo-application` |
| File timestamp | `C617.1` | React Native, Folly, glog, boost, `expo-notifications` |
| System boot time | `35F9.1` | React Native, boost, guided photo motion check |
| Disk space | `E174.1` | `expo-file-system`, linked through `expo` |

Every collected type is linked to the account, not used for tracking, and
declared for App Functionality only. This is the draft for the App Store
Connect privacy answers, which the app owner submits.

| Data type | What the release app can send |
| --- | --- |
| Email address | Email sign-in |
| Name | Profile name; Sign in with Apple name |
| Phone number | Phone sign-in, shown only when the server offers it. Omitted from the optional free release. |
| User ID | Account identifier |
| Fitness | Plans, schedule, workouts, sets, and saved Form Check results (joint angles, tempo, bar path, cues) |
| Health | Injury answers and notes; height and body weight |
| Other data types | Age, goals, equipment and other onboarding answers |

Not declared, because the default release does not send them: photos or videos
(Form Check analyzes video on the device and saves only derived numbers), audio
(dictation is transcribed on the device), manual body measurements (kept for the
session), purchases, product interaction, diagnostics and advertising data.
Recheck both tables before setting `EXPO_PUBLIC_FORM_MEMBERSHIP`,
`EXPO_PUBLIC_FORM_GUIDED_PHOTOS`, `EXPO_PUBLIC_FORM_ADAPTIVE_COACH`,
`EXPO_PUBLIC_FORM_ADAPTIVE_CHANGES`, `EXPO_PUBLIC_FORM_ACTIVITY` or
`EXPO_PUBLIC_FORM_NEW_PLAN`, and before mounting Coach, voice coaching, Community
or Apple Health.

`EXPO_PUBLIC_FORM_NEW_PLAN=1` shows **New plan from your details** on Today. It is
off by default. The API server must also run with `FORM_STARTER_FIRST_PLAN=true`,
which is off by default too; otherwise every attempt ends with a message that
starter plans are unavailable.

`EXPO_PUBLIC_FORM_APPLE_HEALTH=1` shows the Apple Health screen in Settings. It is
off by default. A release build still leaves the phone module out, and the server
does not mount `/v1/health/*`, so the switch alone connects nothing.

With all three on, a connection lasts until the person disconnects. Form reads when it is
opened, never in the background, in 14-day windows that run end to end. The phone keeps
its position in the newest two windows of each type, so later changes to older days are
not picked up; the copy already on Form stays. Apple forgets old deletions, so once a week the phone reads those
windows whole. An entry that is gone counts as deleted only if an older one is still visible; otherwise it may just be
hidden, and Form keeps its copy. Connections made under the first wording
stop on their last day until the person agrees to go on. An agreement the app or server doesn't
recognise allows no reading. When the wording changes, add its version to `CONTINUES` in `src/health/connection.ts` and
to `continuingAgreements` in `services/api/src/wearables/service.ts`, and deploy the server first. An account has one
Apple Health connection at a time.

Deploy the server before an app build with this switch on. The app needs two things an older server lacks: the
`/v1/health/connections/healthkit/consent` route, without which **Keep syncing** always fails, and the server's time
in `GET /v1/health/connections`, without which the app reads nothing.

Before turning it on, update the privacy page, which says this version doesn't read Apple Health. Form keeps the
values, the name of the app and the model of the device that recorded each entry. It does not keep device names.

## Privacy, terms and support pages

`apps/form-website` builds `/privacy/`, `/terms/` and `/support/`. Four facts come from the environment:
`FORM_LEGAL_NAME`, `FORM_CONTACT_EMAIL`, `FORM_SITE_URL` and `FORM_MINIMUM_AGE`. For the
[optional free release](#optional-free-release) use the live builder above.
For the standard site, `node build.mjs --public [output]` fails and lists any that are missing. Without `--public`, the pages mark each missing
fact. The app reads the same `FORM_SITE_URL`. Set it
for a release: without it, the app shows no policy links and no agreement sentence.

The pages describe default behavior. A change that collects, sends or keeps something new must update
`apps/form-website/src/policy-pages.mjs` too.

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
simulator, and runs six ordered Maestro journeys against the real local API.
The fixture uses deliberately public synthetic credentials, real HTTP auth and
SQLite, and the built-in starter to save a week from the answers given in the app.
It installs API dependencies once in the archived scratch tree (in parallel with
app dependencies) and runs the TypeScript fixture directly; it does not build
private research projections. E2E uses the verified source checkout for the
driver and the workflow checkout for provenance. It restores the shared
download, compiler, Pod and Maestro caches read-only, builds with `--jobs 2`, and
re-verifies the cached Maestro archive against its pinned SHA-256 via
`LIFT_MAESTRO_CACHE_DIR`; `Form.app` is always rebuilt from scratch.

E2E keeps `--reset-cache` so every bundle uses the synthetic API origin.
It never imports or publishes Metro transforms. Only ordinary launch builds
can reuse a validated Metro cache.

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
