# Form app UI surface map

A project-owned map of what a person can see and drive in the native Form app (`apps/form`): which screens exist, how to reach them, which ones the shipped app actually mounts, and which stable selectors automation can rely on. It is written for people and agents who design, test or change app UI and need to find the right surface without reading the whole source tree.

## Header

| Field | Value |
| --- | --- |
| Repository | `lift` (public code snapshot of Form; every code change has a paired Form PR, see [PAIRED-DEVELOPMENT.md](../../../PAIRED-DEVELOPMENT.md)) |
| Declared scope | `apps/form`: the Expo app that ships as the iOS app and also exports to web for the gallery |
| Source revision | `bd826867e98043abb451a9d72584e5de62f400de` |
| Coverage basis | Static reading of every non-test `.tsx` file under `apps/form/src` and `App.tsx`; the route, phase, tab, body, onboarding and gallery unions; selectors extracted from source. Runtime evidence is limited to the web gallery and the signed-out entry of a local web export of the source revision (see [Evidence](#evidence)). |
| Completeness | `partial`. Allowed values: `partial`, `complete`, `unknown`. Every product and gallery `.tsx` file is mapped or listed with a reason, but authenticated screens, native behaviour and the E2E journeys were not run, and the headless lanes are inventory only. |
| Freshness | `current` at the source revision above. The [drift check](#drift-check) catches moved or removed anchors; it cannot tell that behaviour changed. |
| Owners | Whoever changes `apps/form` UI owns the matching map update, in the same PR (and the paired Form PR). There is no separate map owner. |
| Consumers | UI designers and design-handoff reviewers; front-end builders; test authors, including the Maestro journeys in `apps/form/e2e`; agents that need a surface, selector or state by name. |
| Machine-readable form | [surfaces.json](surfaces.json), schema `lift-ui-surface-map/v0` (see [Schema](#schema)) |

## Included and excluded

**Included**

- The shipped app shell (`App.tsx`, `FormRuntime`, `FormAccountApp`): phases, route stack, tab slot, fallback home.
- Sign-in and account creation, onboarding, Today, workout, plans, cues, progress (stats, history, session detail), body, settings and account.
- Voice coaching, activity, community, feature board, membership and wearables. These are **inventory only**: the code exists but the shipped app does not mount them (each area page says exactly why).
- The web gallery (`?gallery=1`): the foundation and figure pages and the three design variants.
- Shared components and the consumers of each, as a snapshot of the import graph.

**Excluded**

- `services/api`, the website under `apps/`, `packages/`, and the Swift native modules under `apps/form/modules`: their UI, if any, is not mapped.
- `design/form-onboarding` at the repository root: design reference material, not app source.
- External design files linked from the gallery hub. The links are intentionally not reproduced here.
- Test files (`*.test.cjs`, `tests/renderer`) except where an E2E journey or the drift check is cited.
- Pixel layout, copy review and visual design. This is a structural map, not a design spec.

## Areas

| Area page | Area id | Mounted in the shipped app | Surfaces | Evidence |
| --- | --- | --- | --- | --- |
| [Shell and navigation](shell-navigation.md) | `shell-navigation` | yes (the root of the shipped app) | 7 | unverified |
| [Sign-in and account creation](auth.md) | `auth` | yes (signed-out phase of the shipped app) | 5 | 2 verified, rest unverified |
| [Onboarding](onboarding.md) | `onboarding` | yes (onboarding phase of the shipped app) | 5 | unverified |
| [Today and the Training tabs](today.md) | `today` | yes (the home of the shipped app) | 4 | unverified |
| [Workout start and the active workout](workout.md) | `workout` | yes | 5 | unverified |
| [Plans and plan edit](plans.md) | `plans` | yes (legacy-format plans only) | 4 | unverified |
| [Cues](cues.md) | `cues` | yes | 2 | unverified |
| [Progress, history and session detail](progress.md) | `progress` | yes | 3 | unverified |
| [Body assessment (manual, session-only)](body.md) | `body` | yes (the default Body renderer) | 4 | unverified |
| [Settings, account and form access](settings-account.md) | `settings-account` | yes (credentials and account security are not; see below) | 8 | unverified |
| [Voice coaching (standard, realtime and native drivers)](voice-coaching.md) | `voice-coaching` | no (dictation is reached only through the onboarding voice sheet) | 3 | unverified |
| [Activity, community, feature board and other unmounted seams](activity-community-board.md) | `activity-community-board` | no (inventory only) | 8 | unverified |
| [Membership](membership.md) | `membership` | no (the Form access screen only offers a code field) | 3 | unverified |
| [Wearables and health import](wearables-health.md) | `wearables-health` | no | 2 | unverified |
| [Gallery, design previews and variants A, B and C](gallery.md) | `gallery` | gallery-only (web, behind `?gallery=1`; not in the product navigation) | 11 | 6 verified, rest unverified |
| [Shared components and the foundation (W1-FOUND)](shared-components.md) | `shared-components` | partial (the kit is mounted; most of the foundation is not) | 10 | 1 verified, rest unverified |

84 surfaces in all: 49 mounted, 1 partly mounted, 15 gallery-only and 19 not mounted.

## How to reach and drive views

### Web gallery (the quickest way to see a screen)

From `apps/form`:

```sh
npm ci
npm run web          # expo export --platform web; writes static files to apps/form/dist (git-ignored)
```

Serve `apps/form/dist` with any static file server on loopback, then open the query strings below. `npm run start` runs the Expo dev server instead.

| URL query | Opens |
| --- | --- |
| `?gallery=1` | Gallery hub: page index and direction chooser |
| `?gallery=1&page=foundation` | Foundation page (alias `&foundation=1`) |
| `?gallery=1&page=figure` | Paper figure page |
| `?gallery=1&direction=a&screen=<today\|plan\|workout\|coach\|progress>` | Variant A screen, default state |
| `...&state=<state>` | A named state. Variant A: plan `rest-day`, `changed`; workout `field-error`, `resting`, `finish-review`; coach `review`, `applied`; progress `empty` |
| `...&showcase=1` | Variant A component showcase (sections: system, color, type, data, controls, feedback, components, pages) |
| `?gallery=1&direction=b\|c&...` | Variants B and C (B uses named presets; C uses fixtures `default`, `moved`, `confirmed`, `saved`, `applied`) |
| `?capture=3&device=iphone-17-pro-max` | Capture-scale rendering (3x, large device frame); combine with the gallery |

Without `?gallery=1`, web renders the real signed-out shell. On web, react-native-web renders `testID` as `data-testid`.

### Native deep links

The app scheme is `formprivacy` (see `apps/form/app.json`). **No deep-link route is wired**: `App.tsx` mounts the gallery only on web, and nothing else reads an incoming URL. A comment in `GalleryShell.tsx` names a different scheme (`form2directions`) that the app does not declare. Treat any native deep link as unsupported until a route exists. See `gallery.native-deep-link` in [the gallery page](gallery.md).

### iOS simulator

Follow [BUILD.md](../../../BUILD.md). In short: run the `Lift iOS simulator` workflow (`form-ios-simulator.yml`), download `Form-simulator-arm64.zip` from the run, then:

```sh
xcrun simctl install booted /path/to/Form.app
xcrun simctl launch booted com.jonessystems.form.private
```

That build embeds a disabled API destination, so it shows the signed-out shell and cannot sign in. It is a launch check, not a way to drive authenticated screens.

### E2E journeys (Maestro)

The advisory `Lift native E2E` workflow (`lift-ios-e2e.yml`) builds an E2E-mode app against a disposable loopback backend with synthetic accounts (reserved `synthetic.invalid` domain) and runs the flows in `apps/form/e2e/maestro/` in the order set by `config.yaml`. Fixture inputs live in `apps/form/e2e/journeys.json`. There is no documented local one-line run; the workflow is the supported route (see BUILD.md for the dispatch command and the helper checks).

| Journey | Reaches |
| --- | --- |
| `01-account-first-plan` | Cleared launch, sign-in, email screen (invalid credentials, then create account), every onboarding screen, `a-go-today`, `screen-today` |
| `03-workout-log` | Today, workout start, `a-start`, active workout, log, edit, remove, finish, session detail and history |
| `04-session-lifecycle` | Sign out through the Settings sheet, sign-in screen, sign in, relaunch without clearing state; revokes sessions through `revoke-sessions.js` |
| `06-settings` | Mode switch, name row to the account screen, load-unit rows, privacy page, relaunch |
| `07-body-session-only` | Body flow: setup, a session-only measurement, results |

The flows and helpers use 103 distinct `id:` selectors. The drift check requires every one to be covered by a mapped selector (exact, a dynamic-suffix `*` entry, or a derived entry). Flows also match accessible text such as the name row and the height row; those names are listed on the account and body pages.

## Variant dimensions

| Dimension | Values | Where it lives | Status |
| --- | --- | --- | --- |
| App mode (`appMode`) | Basic, Advanced | Server-backed `account.preferences.appMode`. `appModeFrom(account)` returns basic unless the value is `advanced`; `FormRuntime` holds the state. Only Settings sets it (`a-mode-basic`, `a-mode-advanced`). | **supported** |
| Text size | Standard, Large | There is no in-app setting. Large system text is handled by `useTextScale` (switches at font scale 2 or more) and `useAccessibilityPrefs` in the variant A theme. `allowFontScaling` is not used anywhere. | **planned** as a selectable variant; system scaling is partly handled today |

Screens that branch on app mode: Today, workout start, active workout, stats, history, session detail, cues, plan edit, body and activity presentation. Some selectors exist in only one mode (for example `a-setlog-<n>` and `a-workout-cue` in Basic; `a-target-table`, `a-cue-settings` and `a-workout-totals` in Advanced). Each surface in [surfaces.json](surfaces.json) carries `variants.appMode`, `variants.textSize` and `variants.dynamicType`, and the area pages say which mode a selector belongs to.

## Reading an area page

Every area page has the same sections: purpose and entry points; states and subviews (loading, empty, error, offline, permission-denied where they exist); actions and observable outcomes; stable selectors with `file:line` anchors; accessibility names; shared components and consumers; source anchors; gotchas; evidence status.

- A trailing `*` in a selector (for example `a-setlog-*`) is a dynamic suffix: the source builds the id with a template literal.
- A selector marked as derived is produced by a shared component from a parent id that is set in the screen.
- **Mounted** is one of `yes` (the shipped app mounts it), `partial` (some entries mounted), `gallery-only` (web gallery only) or `no` (headless, orphaned, or it needs a slot the app does not supply).
- **Evidence** is one of `unverified` (read from source only), `verified` (driven and observed), `blocked` (could not be reached) or `inconclusive` (driven but the observation was not conclusive). Treat `unverified` as a lead, not a fact.
- `file:line` anchors are a snapshot of the source revision. Symbols are the durable part; lines drift and the drift check reports them without failing.

## Evidence

Driven on 2026-12-01 against a local `expo export --platform web` of the source revision, on loopback, in a throwaway browser profile. No evidence files are stored in the repository.

- **verified**: gallery hub; page index; foundation page ids; figure page ids; variant A workout `resting`; the product signed-out screen; the email screen.
- **inconclusive**: the toast host (the toast auto-dismissed before it could be observed).
- **blocked**: native deep links (no route is wired).
- **unverified**: everything authenticated, everything native, and every area not listed above.

## Drift check

`apps/form/ui-map/check.test.cjs` is a dependency-free `node:test` file. Run it from `apps/form`:

```sh
node --test ui-map/check.test.cjs
```

It runs in the `app-breadth` group of [scripts/public-test-placement.json](../../../scripts/public-test-placement.json), which is the advisory **Public eligible breadth** job (nightly and manual), not the required **Public app, API and portable checks** merge check. See [TEST-PLACEMENT.md](../../../TEST-PLACEMENT.md).

**It checks**

- every `sourceAnchors` path exists and its symbol text is still in the file;
- every listed `testID` still appears in the declared source file (dynamic-suffix entries need their template literal); a moved id fails with where it went, and moved line numbers are reported without failing;
- every listed accessibility name still appears in its file;
- every `doc` link, relative link and `path:line` anchor in these pages resolves;
- the route, session phase, tab, progress route, body route, onboarding screen, gallery page, direction and screen-id unions in source are each mapped or excluded with a reason (a new route or phase fails until it is added here);
- every `*Screen`, `*Screens`, `*Flow`, `*Slot`, `*Sheet` and gallery `.tsx` file maps to a surface that anchors it, and every non-test `.tsx` file under `apps/form/src` is anchored or excluded with a reason;
- every Maestro `id:` is covered by a mapped selector.

**It does not check**: that the described behaviour is still true, that copy or layout is unchanged, that a surface is still reachable, the consumer tables, or anything about native code. It also does not fail when source gains a `testID` the map does not list; it only reports the count. At the source revision every literal `testID` or `captureId` in the product screens is listed, and the 45 that are not (of 308) are all layout ids in gallery variants A and C (`variants/a/screens.tsx`, `variants/c/*.tsx`). A passing check means the map still points at real code, not that the map is right.

## Keeping the map current

Update the map in the same PR as the UI change, and name it in the paired Form PR. When you add or remove a screen, route, phase, tab or `testID`, edit [surfaces.json](surfaces.json) and the area page together; the drift check fails until the two agree with source.

The consumer tables on the [shared components page](shared-components.md) are a snapshot of the import graph at the source revision. No script that recomputes them is committed, so refresh them by hand when you change who imports `ui.tsx`, `parts.tsx` or the foundation modules.

## Schema

The `schema` field of [surfaces.json](surfaces.json) is `lift-ui-surface-map/v0`. This is a local v0 adaptation, **not** the `ui-surface-map/v1` contract used elsewhere: it is JSON plus Markdown rather than Markdown alone and uses different field names, so it does not claim that contract and may change without a version bump until a shared schema exists.

Each entry has `id`, `kind` (`surface`, `feature`, `action`, `component`, `resource`, `state`, `transition` or `fixture`), `title`, `area`, `sourceAnchors`, `selectors`, `entryPoints`, `states`, `variants`, `mounted`, `evidence` and `doc`. Entries may also carry `accessibleNames`, `notes` and `evidenceDetail`. The file also holds the `inventories` the drift check compares with source, and the `areas` index.
