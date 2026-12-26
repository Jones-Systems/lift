<!-- Generated from surfaces.json by render.cjs. Edit surfaces.json, then run: node ui-map/render.cjs -->

# Plans and plan edit

The plan list, plan editing, its two movement sheets and the question asked when leaving unsaved changes.

All screens: [screens.md](screens.md). About this map: [README](README.md).

## Watch out for

- Only legacy-format plans are listed or editable.

## Plans list

- Map id: `plans.list`
- How you get there: Tab Plan; Today > Create a plan; Settings > Plans
- Reachable: Shipped
- Source: [features/plans/PlansScreens.tsx](../src/features/plans/PlansScreens.tsx), [features/shell/FormAccountApp.tsx](../src/features/shell/FormAccountApp.tsx)
- States: empty; list; a plan newer than this app; load error
- Test ids: `screen-plans` `a-plans-title` `a-plan-active` `a-plan-edit` `a-plan-*` `a-plans-newer` `a-plan-create` `a-back`
- Note: The card at the top is labelled “Last changed”.

## Plan edit and create

- Map id: `plans.edit`
- How you get there: Plans > Create a plan, Edit plan or a plan row
- Reachable: Shipped
- Source: [features/plans/PlansScreens.tsx](../src/features/plans/PlansScreens.tsx), [features/shell/FormAccountApp.tsx](../src/features/shell/FormAccountApp.tsx)
- States: new plan; existing plan; done disabled; banner (stale, unknown, failed); advanced detail; leaving with unsaved changes; merged with another phone’s changes; draft kept with saving disabled when a list or stale edit readback shows a newer, archived, replaced or missing plan, even if exercises fail to load; highest confirmed revision survives a delayed list or save reply; saving one plan leaves another plan unavailable if a refresh shows it is incompatible, archived or missing; Plans reflects the readback after discarding the draft; unconfirmed edit after a reply for another plan; Done stays disabled after an unverified save reply. Try again reuses the original creation key or edit revision
- Test ids: `screen-plan-edit` `a-plan-done` `a-plan-title` `a-plan-move-*` `a-plan-add`

## Movement picker sheet

- Map id: `plans.picker-sheet`
- How you get there: Plan edit > Add a movement; Opens by itself on a new plan
- Reachable: Shipped
- Source: [features/plans/PlansScreens.tsx](../src/features/plans/PlansScreens.tsx)
- States: open; closed
- Test ids: `a-pick-sheet` `a-pick-close`

## Unsaved plan changes sheet

- Map id: `plans.leave-sheet`
- How you get there: Plan edit > Back with unsaved changes
- Reachable: Shipped
- Source: [features/plans/PlansScreens.tsx](../src/features/plans/PlansScreens.tsx)
- States: default; Save disabled for an unavailable plan, with Keep editing and Discard still available
- Test ids: `a-plan-leave` `a-plan-leave-close` `a-plan-leave-save` `a-plan-leave-discard` `a-plan-leave-keep`

## Movement sheet

- Map id: `plans.movement-sheet`
- How you get there: Movement picker > a movement; Plan edit > a movement row
- Reachable: Shipped
- Source: [features/plans/PlansScreens.tsx](../src/features/plans/PlansScreens.tsx)
- States: new movement; existing movement
- Test ids: `a-move-sheet` `a-move-close` `a-move-save` `a-move-weight` `a-move-rep-min` `a-move-rep-max` `a-move-sets` `a-move-remove`

## Check your training details

- Map id: `plans.context-review`
- How you get there: Today > New plan from your details
- Reachable: Switch: `EXPO_PUBLIC_FORM_NEW_PLAN=1`; the server also needs `FORM_STARTER_FIRST_PLAN=true`
- Source: [features/training/context-review/ContextReviewScreen.tsx](../src/features/training/context-review/ContextReviewScreen.tsx)
- States: loading; ready; details missing; unreadable or changed; saving; save unconfirmed; save unconfirmed with a conflict (check your plans)
- Test ids: `screen-context-review` `a-context-title` `a-context-confirm` `a-context-notice` `a-context-retry` `a-context-recheck` `a-context-missing` `a-context-settings`
- Note: No Back while a save has no answer.

## Your plan is saved

- Map id: `plans.context-saved`
- How you get there: Check your training details > Make my plan
- Reachable: Switch: `EXPO_PUBLIC_FORM_NEW_PLAN=1`; the server also needs `FORM_STARTER_FIRST_PLAN=true`
- Source: [features/training/context-review/ContextReviewScreen.tsx](../src/features/training/context-review/ContextReviewScreen.tsx)
- States: saved; opening; open failed; plan changed since; verified plan opens even if a different plan needs a newer app; cannot open in this version
- Test ids: `screen-context-saved` `a-context-title` `a-context-notice` `a-context-open` `a-context-another`
