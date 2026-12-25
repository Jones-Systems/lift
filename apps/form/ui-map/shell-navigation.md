<!-- Generated from surfaces.json by render.cjs. Edit surfaces.json, then run: node ui-map/render.cjs -->

# Shell and navigation

`App.tsx` picks the build switches, `FormRuntime` wires the ports, and `FormAccountApp` draws one of six session phases and, once signed in, a push/pop route stack above the Today home.

All screens: [screens.md](screens.md). About this map: [README](README.md).

## Watch out for

- The **Plan** tab is never selected: it pushes the Plans route.
- Pushed routes hide the home instead of unmounting it, so a Today `testID` can still be in the tree under another screen.
- `a-tabbar` and `a-tab-*` exist only in the design gallery. In the app, select tabs by their labels.
- The routes `community`, `feature-requests` and `source-plan-detail` exist in code, but nothing supplies their renderers. `health` is supplied only with `EXPO_PUBLIC_FORM_APPLE_HEALTH=1`, `activity` only with `EXPO_PUBLIC_FORM_ACTIVITY=1`, and `context-confirmation` only with `EXPO_PUBLIC_FORM_NEW_PLAN=1`. Nothing opens `account`.

## App entry and runtime

- Map id: `shell.entry`
- How you get there: Open the app; On the web, `?gallery=1` opens the design gallery instead
- Reachable: Shipped
- Source: [App.tsx](../App.tsx), [FormRuntime.tsx](../src/FormRuntime.tsx)
- States: product; gallery (web `?gallery=1`)
- Test ids: `form2-root-frame`
- Note: App.tsx reads the build switches here: membership, guided photos, Apple Health, activity, new plan, adaptive coach and adaptive changes. On iPhone it also deletes an export file left by an interrupted share.

## Loading and restoring phase

- Map id: `shell.phase-loading`
- How you get there: Automatic while the app restores the session or loads the account
- Reachable: Shipped
- Source: [features/shell/FormAccountApp.tsx](../src/features/shell/FormAccountApp.tsx)
- States: loading
- Test ids: `screen-loading`

## Fatal error phase

- Map id: `shell.phase-error`
- How you get there: Automatic when restoring or loading the account fails
- Reachable: Shipped
- Source: [features/shell/FormAccountApp.tsx](../src/features/shell/FormAccountApp.tsx)
- States: error; offline
- Test ids: `screen-error`

## Route stack above Today

- Map id: `shell.route-stack`
- How you get there: Today avatar; Settings rows; Tab Plan
- Reachable: Shipped
- Source: [features/shell/FormAccountApp.tsx](../src/features/shell/FormAccountApp.tsx)
- States: home; pushed; navigation-blocked
- Test ids: `a-back`

## Training tab bar mount

- Map id: `shell.tab-bar`
- How you get there: Visible on every Training tab
- Reachable: Shipped
- Source: [features/training/TrainingSlot.tsx](../src/features/training/TrainingSlot.tsx), [variants/a/frame.tsx](../src/variants/a/frame.tsx)
- States: today; workout; coach; progress
- Test ids: `a-tabbar` `a-tab-*`
- Note: In the product the bar renders without testIDs (`register={false}`); the ids exist only in gallery variant A.

## Fallback Today screen

- Map id: `shell.today-fallback`
- How you get there: Nothing: the app always supplies the training home
- Reachable: Nobody can reach it
- Source: [features/shell/FormAccountApp.tsx](../src/features/shell/FormAccountApp.tsx)
- States: no plan; has plan
- Test ids: `screen-today` `a-account-entry` `a-today-title` `a-today-primary`

## Cues: movement list

- Map id: `shell.cues-index`
- How you get there: Settings > Cues
- Reachable: Shipped
- Source: [features/shell/FormAccountApp.tsx](../src/features/shell/FormAccountApp.tsx)
- States: list
- Test ids: `screen-cues-index`
