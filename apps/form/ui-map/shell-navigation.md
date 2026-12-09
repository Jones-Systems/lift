# Shell and navigation

Area id: `shell-navigation`. Mounted in the shipped app: **yes (the root of the shipped app)**. Evidence: **unverified (signed-out entry only was driven, on web)**.
Schema `lift-ui-surface-map/v0` (see [README](README.md)); overall completeness is `partial`.

## Purpose

Everything that decides which screen is on display: the Expo entry (`App.tsx`), `FormRuntime`, which wires ports into the shell, and `FormAccountApp`, which renders one of six session phases and, once signed in, a push/pop route stack above the Today home. It also owns the Training tab bar mount (the bar itself is a shared component) and two small screens that no feature file owns: the fallback Today (`TodayEntry`) and the Cues movement list (`CuesIndex`).

## Entry points

- Product launch: `apps/form/App.tsx` mounts `FormRuntime` with only `renderSettings` (Settings slot) and `renderHome` (Training slot).
- Web gallery: `?gallery=1` mounts `GalleryShell` instead (see [gallery](gallery.md)). There is no other switch between the two.
- Capture scale mode: `?capture=3&device=iphone-17-pro-max` is read by `App.tsx`; it changes scale only, not content.
- `FormRuntime` always supplies a default `renderBody` (the Body flow). It supplies activity, community and feature-request renderers only when its caller passes them, and `App.tsx` passes none.
- Route stack: `home` is the root. `Today` avatar, Settings rows, Account rows and Today entry rows push other routes; Back pops. The home slot stays mounted and hidden underneath pushed routes.

## States and subviews

| State or subview | How it is reached | What is observable |
| --- | --- | --- |
| Restoring / loading | Session phase `restoring` or `loading` while the stored session is restored or the account is fetched. | `screen-loading` with a spinner. |
| Error | Phase `error` after a failed restore or account load (network or server). | `screen-error` with a notice and a **Try again** action that calls restore again. |
| Signed out | Phase `signed-out`, or no account or session after a load. | [Auth](auth.md) (`screen-sign-in` and children). A one-shot notice appears after a 401. |
| Onboarding | Phase `onboarding` when the account has not completed onboarding. | [Onboarding](onboarding.md) (`screen-onboarding-*`). |
| Ready, home | Phase `ready` with route `home`. | The home slot: Training tabs ([Today](today.md), [Workout](workout.md), Coach, [Progress](progress.md)). |
| Ready, pushed route | A route above `home`. Routes: account, plans, plan-edit, source-plan-detail, cues-index, cues, access, settings, account-security, membership, health, body, community, activity, context-confirmation, feature-requests. | The route screen is drawn over the hidden home. A route whose slot renderer is absent renders nothing and the home stays visible. |
| Navigation blocked | A context-confirmation save is pending or its result is unknown. | Push and pop are ignored until it resolves. |
| Fallback Today | Only when the caller omits `renderHome`. | `screen-today` drawn by `TodayEntry`, with the avatar, a greeting and **Create a plan**. It is not what the app shows today (the Training slot is). |

## Actions and observable outcomes

| Action | Control | Observable outcome |
| --- | --- | --- |
| Retry after error | **Try again** on `screen-error` | Restores the session again; phase returns to loading. |
| Open Settings | Today avatar (`a-account-entry`, label `Settings, <name>`) | Pushes route `settings` ([Settings](settings-account.md)). |
| Back | `a-back` (label `Back to <previous screen>`) | Pops the route stack one level. Ignored while navigation is blocked. |
| Open a Cues movement | A row on `screen-cues-index` | Pushes route `cues` for that exercise ([Cues](cues.md)). |
| Switch tab | Tab bar item (role `tab`, label Today, Plan, Workout, Coach or Progress) | Today, Workout, Coach and Progress change the Training tab. **Plan** does not change tab; it pushes the `plans` route. |

## Stable selectors

A trailing `*` marks a dynamic suffix. In the shipped app the tab bar carries **no** `testID`; drive it by role and name (below).

| testID | What it identifies | Anchor |
| --- | --- | --- |
| `form2-root-frame` | Root safe-area frame around everything the app renders (product and gallery, and the capture frame) | `apps/form/App.tsx:19` |
| `screen-loading` | Loading phase | `apps/form/src/features/shell/FormAccountApp.tsx:546` |
| `screen-error` | Error phase | `apps/form/src/features/shell/FormAccountApp.tsx:550` |
| `screen-today` | Fallback Today (`TodayEntry`); the product Today uses the same id in the Training slot | `apps/form/src/features/shell/FormAccountApp.tsx:946` |
| `a-account-entry` | Avatar button on Today; opens Settings | `apps/form/src/features/shell/FormAccountApp.tsx:950` |
| `a-today-title` | Greeting on the fallback Today | `apps/form/src/features/shell/FormAccountApp.tsx:957` |
| `a-today-primary` | **Create a plan** on the fallback Today | `apps/form/src/features/shell/FormAccountApp.tsx:968` |
| `screen-cues-index` | Cues movement list | `apps/form/src/features/shell/FormAccountApp.tsx:982` |
| `a-back` | Back control in every pushed screen's nav bar | `apps/form/src/features/shared/ui.tsx:52` |
| `a-wordmark` | The "form" wordmark in nav bars | `apps/form/src/features/shared/ui.tsx:64` |
| `a-question` | Default testID of a page title when none is given | `apps/form/src/features/shared/ui.tsx:72` |
| `a-tabbar` | Tab bar container. **Set only when `register` is true** (gallery variant A); the product passes `register={false}` | `apps/form/src/variants/a/frame.tsx:29` |
| `a-tab-*` | One tab item per screen id (`a-tab-today`, `a-tab-plan`, ...). Same condition as `a-tabbar` | `apps/form/src/variants/a/frame.tsx:39` |

### Accessibility names

| Accessible name or label | Control | Anchor |
| --- | --- | --- |
| `Today` | Tab item (role `tab`) | `apps/form/src/variants/a/frame.tsx:19` |
| `Plan` | Tab item (role `tab`); opens the plans route, not a tab | `apps/form/src/variants/a/frame.tsx:20` |
| `Workout` | Tab item (role `tab`) | `apps/form/src/variants/a/frame.tsx:21` |
| `Coach` | Tab item (role `tab`) | `apps/form/src/variants/a/frame.tsx:22` |
| `Progress` | Tab item (role `tab`) | `apps/form/src/variants/a/frame.tsx:23` |
| `Back to ` | Back control; the label is `Back to <previous screen name>` | `apps/form/src/features/shared/ui.tsx:45` |
| `Settings, ` | Today avatar; the label is `Settings, <account name>` | `apps/form/src/features/shell/FormAccountApp.tsx:950` |

## Shared components and consumers

- `Screen`, `Nav`, `Notice`, `Spinner`, `Wordmark`, `Art`, `AccountRow` from `shared/ui.tsx` are used by the shell and by nearly every screen (see [shared components](shared-components.md)).
- `TabBar` (`variants/a/frame.tsx`) is shared between the product Training slot and gallery variant A. Product use disables registration of test ids.
- `FormRuntime` builds the identity ports (Apple, phone) and the default Body renderer; the slots it does not receive are listed in [activity, community and feature board](activity-community-board.md), [membership](membership.md) and [wearables and health](wearables-health.md).

## Source anchors

- `apps/form/App.tsx:15` gallery switch: web-only gallery switch
- `apps/form/src/FormRuntime.tsx:53` FormRuntime: wires ports and slots
- `apps/form/src/FormRuntime.tsx:129` appMode state: see [README](README.md) for variants
- `apps/form/src/FormRuntime.tsx:199` default Body renderer: used whenever the caller passes no renderBody
- `apps/form/src/features/shell/FormAccountApp.tsx:37` Route union: every route name
- `apps/form/src/features/shell/FormAccountApp.tsx:814` route switch: which slot renders which route
- `apps/form/src/features/shell/FormAccountApp.tsx:545` phase renders: loading, error, signed-out, onboarding
- `apps/form/src/features/shell/FormAccountApp.tsx:940` TodayEntry: fallback home
- `apps/form/src/features/shell/FormAccountApp.tsx:976` CuesIndex: movement list
- `apps/form/src/features/contract.ts:87` SessionPhase: six phases
- `apps/form/src/features/training/TrainingSlot.tsx:274` selectTab: Plan tab pushes plans
- `apps/form/src/features/training/TrainingSlot.tsx:369` TabBar mount: register false in the product
- `apps/form/src/variants/a/frame.tsx:26` TabBar: tab ids and labels

## Gotchas

- `a-tabbar` and `a-tab-*` exist only in gallery variant A. A journey that targets them in the shipped app finds nothing; the Maestro journeys tap tabs by label (for example "Today").
- The **Plan** tab never selects a tab. It calls `openPlans`, which pushes the `plans` route with back label `Today`.
- Pushed routes hide the home with `display: none` rather than unmounting it, so a `testID` from the Training slot can still be present in the tree under a pushed screen on web. Query the screen id you expect to be on top.
- The fallback Today and the Training Today share `screen-today`, `a-account-entry` and `a-today-primary`, but differ in content. The fallback has no tab bar.
- Routes membership, health, account-security, community, activity, feature-requests, context-confirmation and source-plan-detail exist in the union but their renderers are not supplied by `App.tsx`; they cannot be reached in the shipped app.
- `screen-today` also covers the product Today; see [Today](today.md).

## Evidence status

The signed-out entry at `/` was driven on web (see the README for the recipe and its limits): `screen-sign-in` rendered with the API unreachable. Loading, error, onboarding, ready, pushed routes and the tab bar were **not** driven; they need an authenticated backend. All status `unverified` except the signed-out entry.
