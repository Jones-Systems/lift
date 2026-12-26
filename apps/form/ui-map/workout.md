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
- States: loading; load error; no plans; plans; newer plans omitted; choose again when the selected plan disappears; resume available; start pending; start unknown; start failed; resume failed; a workout was already in progress; shortened; shortened version expired; sets or a finish waiting to save; a set was refused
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
- How you get there: Active workout > Finish; Finish workout after the last movement; Reopen an active workout at least three hours after the last confirmed set or start
- Reachable: Shipped
- Source: [features/training/WorkoutScreen.tsx](../src/features/training/WorkoutScreen.tsx)
- States: ready; waiting for saves; pending; unknown; failed; a set did not save; return prompt with confirmed sets; return prompt without confirmed sets
- Test ids: `a-finish-sheet` `a-finish-confirm` `a-finish-notice`
- Note: Return to a synthetic workout with a confirmed set at least three hours old. The question waits for pending saves, a fresh workout read and confirmed set times. On a server that only returns corrected times in history, delay the history response after syncing an offline set. The question waits for that page. Try returning after another phone logged a recent set or finished the workout. The recent set keeps the workout open without the question, and a finish opens the completed session. A failed read leaves the question for a later visit. Finish at last set opens the completed session. With zero confirmed sets, the action is Finish workout. Keep going or Close leaves the workout open and dismisses the question.

## Leave workout sheet

- Map id: `workout.leave-sheet`
- How you get there: Active workout > Back, when a set is not stored on this phone, a finish is not confirmed, or refused sets are kept
- Reachable: Shipped
- Source: [features/training/leaving.tsx](../src/features/training/leaving.tsx), [features/training/TrainingSlot.tsx](../src/features/training/TrainingSlot.tsx)
- States: set not stored on this phone; trying again; removing unsaved sets; removal failed; couldn’t store the server’s refusal; finish not confirmed; refused by a finished workout; refused in a workout in progress
- Test ids: `a-leave-sheet` `a-leave-retry` `a-leave-stay` `a-leave-anyway`
- Note: Back leaves without asking when this phone holds every waiting set and there are no other warnings. Today shows how many wait. If the phone still holds a request without its refusal, Back offers Try again and Stay until the answer is stored. During a retry, Leave without it waits for removal. If removal fails, stay to keep the set or try leaving without it again. A restart during removal leaves that set for review and never sends it automatically.

## Sets still on this phone: notice and “Check what saved” sheet

- Map id: `workout.kept-sets`
- How you get there: A Training tab, when this phone still holds sets or changes for a finished workout > Check what saved; Active workout, when the server refused a set or a change > Check what saved
- Reachable: Shipped
- Source: [features/training/keptSets.tsx](../src/features/training/keptSets.tsx), [features/training/TrainingSlot.tsx](../src/features/training/TrainingSlot.tsx)
- States: checking; not confirmed yet; storage temporarily unavailable; couldn’t check for stored changes; interrupted leave; refused and kept; add to a finished workout; unreadable; discard confirmation; this phone holds something but the workouts did not load
- Test ids: `a-kept-open` `a-kept-sheet` `a-kept-said` `a-kept-discard`
- Note: If another phone finished the workout, a new set refused for that reason offers Add to this workout or Discard. Adding it keeps the workout finished and updates totals and records. Edit an earlier set on another phone, open the updated detail and add the kept set while reads fail. The set count increases and the old minutes disappear until timing is confirmed. Repeat with an older kept set that has no tap time. Have the other phone sync another set after detail opens. Minutes stay hidden until a refresh includes both additions. The choice survives a restart. Form warns if it can’t check for stored changes. It retries failed reads and unconfirmed changes at increasing intervals and when the app returns to the foreground. An open workout lists refusals, unreadable changes and sets left for review. A conflicting edit stays here if another page covered the workout or the app was inactive or in the background when the answer arrived. A removal has its own Retry removal action. After rows move, a second tap within half a second cannot activate the next row. Discard is available only when no request can still arrive.

## Source workout and rest timer seam

- Map id: `workout.source-workout-seam`
- How you get there: Accounts with source-format sessions
- Reachable: Nobody can reach it
- Source: [features/training/TrainingSlot.tsx](../src/features/training/TrainingSlot.tsx)
- States: unavailable notice
- Note: The presenter is never supplied; rest timing exists only in the headless workout machinery and gallery variant A.
