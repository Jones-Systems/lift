<!-- Generated from surfaces.json by render.cjs. Edit surfaces.json, then run: node ui-map/render.cjs -->

# Workout start and the active workout

Start or resume a session, log sets one movement at a time, and finish.

All screens: [screens.md](screens.md). About this map: [README](README.md).

## Watch out for

- Some ids differ between Basic and Advanced mode.
- The source-format workout path is never supplied; the app shows a notice instead.

## Workout start (tab root)

- Map id: `workout.start`
- How you get there: Tab Workout; Today > the main button
- Reachable: Shipped
- Source: [features/training/screens.tsx](../src/features/training/screens.tsx)
- States: loading; load error; no plans; plans; resume available; start pending; start unknown; start failed; resume failed; a workout was already in progress; shortened; shortened version expired
- Test ids: `screen-workout-start` `a-workout-start-title` `a-resume` `a-create-plan` `a-start-plan-*` `a-start`

## Active workout

- Map id: `workout.active`
- How you get there: Workout > Start or Resume; Today > Resume workout; Session detail > Resume
- Reachable: Shipped
- Source: [features/training/WorkoutScreen.tsx](../src/features/training/WorkoutScreen.tsx), [features/training/TrainingSlot.tsx](../src/features/training/TrainingSlot.tsx)
- States: movement view; basic; advanced; required constraints; safety constraints unavailable; target reached; write unknown; refresh error; no movements; starred cues; Show cues off; no star yet (Choose your cue)
- Test ids: `screen-workout` `a-workout-reps` `a-workout-weight` `a-setlog-*` `a-workout-required` `a-workout-constraints-unavailable` `a-workout-finish` `a-workout-cue` `a-workout-target` `a-workout-primary` `a-log-another` `a-cue-settings` `a-workout-totals` `a-all-movements` `a-target-table` `a-workout-held` `a-finish-check` `a-workout-cues` `a-workout-cue-second` `a-workout-choose-cue`
- Note: By default both modes show up to two starred cues or the first kept cue. Advanced also lists the other cues. Show cues takes effect on sync, even after restarting with a queued set. Resume with Show cues off to check that required constraints and the queued set remain visible while optional cues disappear. The tab layout stays in place until the workout is idle. If the catalog refresh fails or the movement is missing, a warning stays alongside any known constraints until current data arrives.

## All movements sheet

- Map id: `workout.movements-sheet`
- How you get there: Active workout > all movements button
- Reachable: Shipped
- Source: [features/training/WorkoutScreen.tsx](../src/features/training/WorkoutScreen.tsx)

## Edit set sheet

- Map id: `workout.edit-set-sheet`
- How you get there: Active workout > a logged set
- Reachable: Shipped
- Source: [features/training/WorkoutScreen.tsx](../src/features/training/WorkoutScreen.tsx)
- States: edit
- Test ids: `a-edit-set` `a-set-save` `a-set-remove` `a-remove-sheet` `a-set-remove-confirm`

## Remove set confirmation

- Map id: `workout.remove-set-sheet`
- How you get there: Edit set sheet > remove
- Reachable: Shipped
- Source: [features/training/WorkoutScreen.tsx](../src/features/training/WorkoutScreen.tsx)
- Test ids: `a-remove-sheet`

## Finish sheet

- Map id: `workout.finish-sheet`
- How you get there: Active workout > Finish; Finish workout after the last movement
- Reachable: Shipped
- Source: [features/training/WorkoutScreen.tsx](../src/features/training/WorkoutScreen.tsx)
- States: ready; waiting for saves; pending; unknown; failed; a set did not save
- Test ids: `a-finish-sheet` `a-finish-confirm` `a-finish-notice`

## Sets still on this phone: notice and “Check what saved” sheet

- Map id: `workout.kept-sets`
- How you get there: A Training tab, when this phone still holds sets or changes for a finished workout > Check what saved
- Reachable: Shipped
- Source: [features/training/keptSets.tsx](../src/features/training/keptSets.tsx), [features/training/TrainingSlot.tsx](../src/features/training/TrainingSlot.tsx)
- States: checking; not confirmed yet; refused and kept; unreadable; discard confirmation
- Test ids: `a-kept-open` `a-kept-sheet` `a-kept-said` `a-kept-discard`
- Note: It stays after a restart, for example when another phone finished the workout first.

## Source workout and rest timer seam

- Map id: `workout.source-workout-seam`
- How you get there: Accounts with source-format sessions
- Reachable: Nobody can reach it
- Source: [features/training/TrainingSlot.tsx](../src/features/training/TrainingSlot.tsx)
- States: unavailable notice
- Note: The presenter is never supplied; rest timing exists only in the headless workout machinery and gallery variant A.
