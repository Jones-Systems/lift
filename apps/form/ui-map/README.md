# Form app screen map

What a person can see in the Form app (`apps/form`): every screen, sheet and in-screen page, how to get there, which file draws it, and whether it is in the shipped setup or behind a switch.

- **[screens.md](screens.md)** is the list: one line per screen.
- The area pages below add test ids, states and notes.
- [surfaces.json](surfaces.json) is the source for both. The list and the area pages are generated from it.

## Optional free release

With `FORM_FREE_RELEASE=true` the release build uses email sign-in, onboarding,
the first plan and the Today, Plan, Workout and Progress tabs. Progress links
to history. Settings keeps privacy, security and account deletion. Manual
measurements, movement checks and on-device dictation remain available.
The app omits Coach, social features, activity, Body Scan, Apple Health,
live voice, membership, code redemption, other sign-in providers and build
diagnostics. It filters saved layouts in memory and falls back to working
tabs if the saved set would lose Workout or Progress. The screen inventory
below covers all builds.

## Areas

- [Shell and navigation](shell-navigation.md)
- [Sign-in and account creation](auth.md)
- [Onboarding](onboarding.md)
- [Today and the Training tabs](today.md)
- [Adaptive coach (behind a switch)](coach.md)
- [Workout start and the active workout](workout.md)
- [Plans and plan edit](plans.md)
- [Cues](cues.md)
- [Progress, history and session detail](progress.md)
- [Form Check (movement review)](form-check.md)
- [Body assessment and Body Scan](body.md)
- [Settings, account and form access](settings-account.md)
- [Voice answers and voice coaching](voice-coaching.md)
- [Activity, community, feature board and other code](activity-community-board.md)
- [Membership](membership.md)
- [Apple Health](wearables-health.md)
- [Gallery, design previews and variants](gallery.md)
- [Shared components](shared-components.md)

## Shipped setup and switches

"Shipped" means the release build settings in [BUILD.md](../../../BUILD.md): the release profile and the service address, with none of these set.

| Switch | What it turns on |
| --- | --- |
| `EXPO_PUBLIC_FORM_ADAPTIVE_COACH=1` | The adaptive coach on the Coach tab |
| `EXPO_PUBLIC_FORM_ADAPTIVE_CHANGES=1` (with the one above) | Reviewing and applying plan changes |
| `EXPO_PUBLIC_FORM_GUIDED_PHOTOS=1` (iPhone) | Body Scan |
| `EXPO_PUBLIC_FORM_MEMBERSHIP=<sandbox configuration>` (iPhone) | Sandbox purchases on the membership screen |
| `EXPO_PUBLIC_FORM_APPLE_HEALTH=1` (with a build and server that include Apple Health) | The Apple Health screen and its sync |
| `EXPO_PUBLIC_FORM_ACTIVITY=1` (with a server that has activity on) | Logging activity done outside a Form session |
| `EXPO_PUBLIC_FORM_NEW_PLAN=1` (with a server that has starter plans on) | New plan from your details, on Today |

Phone, Apple, Google and Facebook sign-in, password reset, changing email, account deletion and account export depend on what the server says it offers, not on a build switch. Google and Facebook also need their iPhone module set up in the build.

On iPhone, [Membership](membership.md) also opens for accounts the server approves for a no-charge Form Plus preview, even without the sandbox switch.

The policy links and the agreement sentence need `FORM_SITE_URL`, which BUILD.md asks of a release; a build without it shows neither.

## Opening screens

**Web gallery.** From `apps/form`, run `npm ci` and `npm run web` (writes static files to `apps/form/dist`), serve that folder on loopback, then open:

| URL query | Opens |
| --- | --- |
| `?gallery=1` | Gallery hub |
| `?gallery=1&page=foundation`, `figure`, `cues` or `trends` | A component or screen page |
| `?gallery=1&direction=a\|b\|c&screen=today\|plan\|workout\|coach\|progress` | A design variant screen |

Without `?gallery=1`, web shows the real signed-out screens.

**iOS simulator.** See [BUILD.md](../../../BUILD.md) and the `Lift iOS simulator` workflow. That build has no working service address, so it cannot sign in.

**Journeys.** The advisory `Lift native E2E` workflow runs the Maestro flows in `apps/form/e2e/maestro/` against a disposable local service with synthetic accounts.

There are no deep links into the app's screens.

## Keeping the map true

From `apps/form`:

```sh
node --test ui-map/check.test.cjs   # check
node ui-map/render.cjs              # rewrite screens.md and the area pages after editing surfaces.json
```

The check runs in the `app-breadth` test group, which is advisory (nightly and manual), not a required merge check. See [TEST-PLACEMENT.md](../../../TEST-PLACEMENT.md). Run it yourself when you change app screens.

**Adding a screen, sheet or modal** fails the check until you:

1. add a surface for it in `surfaces.json` (`screen: true`, how you get there, the file and a symbol in it, `mounted`, and `switch` if it needs one);
2. add its id to `inventories.screenTags` for that file, one id per `<Screen>`, `<Sheet>` or `<Modal>` in source order;
3. run `render.cjs`.

The check also fails when a route, session phase, tab, progress, body or activity page, onboarding, sign-in, Form Check, Body Scan or answer-sheet step, or `.tsx` file is added without an entry, when a listed symbol, test id or name disappears, when a Maestro `id:` is not covered, or when a written page is out of date.

**It cannot tell** that an entry is true: how you get there, whether it is reachable, and the notes are written by hand. It does not notice a screen made only of plain views with no new file or step name, or new test ids (it only counts those it does not list). Gallery variant screens are covered by the gallery's screen-name lists only.

## What was checked

Entries were written from source at the revision in `surfaces.json`. No screen was opened on a device, simulator or browser at that revision, so every entry is marked `unverified`, and the map's completeness is `partial`.

## Entry format

Each entry in `surfaces.json` has `id`, `kind`, `title`, `area`, `sourceAnchors` (the first is the file that draws it), `selectors` (test ids; a trailing `*` is a built suffix), `entryPoints`, `states`, `variants`, `mounted` (`yes`, `partial`, `switch`, `gallery-only` or `no`), `evidence` and `doc`, and may have `screen`, `switch`, `notes` and `accessibleNames`.

## Saved layouts on iPhone

[Today and the Training tabs](today.md) and [Progress and History](progress.md)
also support a saved v2 layout. With a synthetic signed-in account, save a
custom screen and include its destination and History in navigation. Bring the
app back to the foreground. The custom tab uses the saved label or screen title
and opens `screen-custom`. Its heading (`a-custom-title`) uses the full title.
Visible Today and Progress blocks appear in saved order. History opens
`screen-history` directly. Progress returns to totals when both tabs are present.

[TrainingSlot](../src/features/training/TrainingSlot.tsx) keeps the current
layout while a workout is open or changes are waiting to save. The
[provider](../src/features/shared/customization/provider.tsx) applies colors,
lettering and figure selection within the signed-in session. An unavailable
figure renderer falls back to the paper figure. A failed refresh retains the
previous layout. A new account starts from its own defaults.

The [Studio sync journey](../e2e/maestro/08-studio-sync.yaml) runs last in the
[synthetic simulator suite](../../../BUILD.md#synthetic-installed-app-journeys).
It saves from a second session while the app is backgrounded, then checks
Numbers, Studio summary, Ask Coach and History. The driver owns the disposable
database and simulator cleanup. Installed-app execution remains unverified.
