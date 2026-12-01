# Workout start and the active workout

Area id: `workout`. Mounted in the shipped app: **yes**. Evidence: **unverified (the gallery rest-state variant was driven on web, not this screen)**.
Schema `lift-ui-surface-map/v0` (see [README](README.md)); overall completeness is `partial`.

## Purpose

The Workout tab root (`WorkoutStartScreen`) lets the user pick a plan, start it or resume an in-progress session. Starting creates a server session and swaps the tab content for `WorkoutScreen`, which logs sets one movement at a time and finishes the session. Sets are written as commands that can be pending, unknown or failed, and the screen shows each state.

## Entry points

- Tab **Workout**, or Today **Start** / **Resume workout** (`a-today-primary`), or **Resume** on Progress session detail.
- Workout start: `screen-workout-start`. Active workout: `screen-workout`, drawn while an open session exists (the tab bar is still mounted; the start screen is replaced).
- E2E: `03-workout-log` (start, log, edit, remove, finish) and `04-session-lifecycle` (see the README).

## States and subviews

| State or subview | How it is reached | What is observable |
| --- | --- | --- |
| Start: loading | History for the resume check is loading. | A loading skeleton above the plan list. |
| Start: load error | The history request failed. | Error notice with **Try again**. |
| Start: no plans | The account has no legacy plan. | Heading "No plans yet." and **Create a plan** (`a-create-plan`); opens the plans route. |
| Start: plans | One or more plans. | A radio list `a-start-plan-<id>`; the first plan is selected by default; **Start** (`a-start`). |
| Start: resume available | An active session exists. | "In progress" summary and **Resume <plan>** (`a-resume`); **Start** becomes a secondary action. |
| Start: pending / unknown / failed | The start command is in flight, has an unknown result, or was rejected. | **Start** shows loading; a warning with **Try again** for unknown; an error notice for failed or conflict. |
| Advanced start | Advanced mode. | Plan rows add movement and set counts and a per-movement target list. Basic shows minutes only. |
| Workout: movement view | An active session. | `screen-workout` with plan name, "Movement n of m", exercise name, the target line and Reps / Weight steppers. |
| Workout: basic | Basic mode. | Illustration, first kept cue (`a-workout-cue`), set chips and a list of logged sets `a-setlog-<n>`. |
| Workout: advanced | Advanced mode. | A target table (`a-target-table`), best confirmed load, the full cue list, **Cue settings**, a totals block; **no** `a-setlog-*` rows. |
| Workout: required constraints | The exercise carries required cues. | `a-workout-required` lock rows, in both modes. |
| Workout: target reached | Confirmed sets reach the target. | The primary action changes to **Next: <movement>** or **Finish workout**; **Log another set** appears. |
| Set row states | Per logged set. | Saved, saving, removing, removed (struck), unconfirmed with **Try again**, draft with **Confirm**. |
| Write unknown / error banner | A set write has an unknown result or a notice is raised. | Warning notice with **Try again** and **Check what saved**; other notices as info or error. |
| Refresh error | Reconciling the session failed. | Error notice with **Try again**. |
| No movements | The session snapshot has none. | Info notice "This workout has no movements." |
| Edit set sheet | Tap a logged set (active session only). | `a-edit-set` with Reps and Weight steppers, **Save changes** or **Confirm**, and **Remove set** when voiding is available. |
| Remove set confirmation | **Remove set** in the edit sheet. | `a-remove-sheet` with a confirm primary (`a-set-remove-confirm`) and a cancel. |
| Movements sheet | **See all n movements**. | A sheet listing each movement with "done of target"; picking one focuses it. |
| Finish sheet | **Finish** in the nav or **Finish workout**. | `a-finish-sheet` with a summary, **Finish workout** (`a-finish-confirm`), **Keep going**; waiting, unknown and failed states. |

## Actions and observable outcomes

| Action | Control | Observable outcome |
| --- | --- | --- |
| Pick a plan | `a-start-plan-<id>` | Selects the plan. |
| Start | `a-start` | Creates the session; on success the active workout replaces the start screen. |
| Resume | `a-resume` | Opens the existing active session. |
| Step reps or weight | `a-workout-reps`, `a-workout-weight` steppers | Changes the draft; the unit follows the account load unit. |
| Confirm a set | `a-workout-primary` (label Confirm)  | Logs a confirmed set; a new `a-setlog-<n>` row appears in Basic. |
| Edit a set | Tap `a-setlog-<n>`, then `a-set-save` | Saves changes through an edit command. |
| Remove a set | `a-set-remove` then `a-set-remove-confirm` | Voids the set; the row shows as removed. |
| Next movement | `a-workout-primary` (label Next: ...) | Focuses the next movement. |
| Log another set | `a-log-another` | Logs one more set beyond the target. |
| Open cue settings | `a-cue-settings` (Advanced) | Pushes the Cues route for the movement ([cues](cues.md)). |
| Finish | `a-workout-finish` then `a-finish-confirm` | Completes the session; the shell moves to Progress with the session detail open. |
| Leave | `a-back` (label "Back to Workout") | Returns to the start screen unless a command is unresolved, in which case it does nothing. |

## Stable selectors

| testID | What it identifies | Anchor |
| --- | --- | --- |
| `screen-workout-start` | Workout tab root | `apps/form/src/features/training/screens.tsx:103` |
| `a-workout-start-title` | Workout heading | `apps/form/src/features/training/screens.tsx:104` |
| `a-resume` | Resume the active session | `apps/form/src/features/training/screens.tsx:112` |
| `a-create-plan` | Create a plan (no plans) | `apps/form/src/features/training/screens.tsx:119` |
| `a-start-plan-*` | Plan rows; the suffix is the plan id | `apps/form/src/features/training/screens.tsx:126` |
| `a-start` | Start the selected plan | `apps/form/src/features/training/screens.tsx:145` |
| `screen-workout` | Active workout root | `apps/form/src/features/training/WorkoutScreen.tsx:56` |
| `a-workout-reps` | Reps stepper (input draft) | `apps/form/src/features/training/WorkoutScreen.tsx:108` |
| `a-workout-weight` | Weight stepper (input draft) | `apps/form/src/features/training/WorkoutScreen.tsx:110` |
| `a-setlog-*` | Logged set rows (Basic only); the suffix is the set number | `apps/form/src/features/training/WorkoutScreen.tsx:119` |
| `a-workout-required` | Required-constraint cue block | `apps/form/src/features/training/WorkoutScreen.tsx:149` |
| `a-workout-finish` | Finish control in the nav bar | `apps/form/src/features/training/WorkoutScreen.tsx:163` |
| `a-workout-cue` | First kept cue (Basic only, when present) | `apps/form/src/features/training/WorkoutScreen.tsx:174` |
| `a-workout-target` | Target line: sets, reps, load | `apps/form/src/features/training/WorkoutScreen.tsx:175` |
| `a-workout-primary` | Confirm, Next or Finish primary action | `apps/form/src/features/training/WorkoutScreen.tsx:206` |
| `a-log-another` | Log another set | `apps/form/src/features/training/WorkoutScreen.tsx:207` |
| `a-cue-settings` | Cue settings (Advanced only) | `apps/form/src/features/training/WorkoutScreen.tsx:218` |
| `a-workout-totals` | Workout totals (Advanced only) | `apps/form/src/features/training/WorkoutScreen.tsx:219` |
| `a-all-movements` | See all movements | `apps/form/src/features/training/WorkoutScreen.tsx:230` |
| `a-edit-set` | Edit set sheet | `apps/form/src/features/training/WorkoutScreen.tsx:309` |
| `a-set-save` | Save or confirm the edited set | `apps/form/src/features/training/WorkoutScreen.tsx:313` |
| `a-set-remove` | Remove set | `apps/form/src/features/training/WorkoutScreen.tsx:317` |
| `a-remove-sheet` | Remove confirmation sheet | `apps/form/src/features/training/WorkoutScreen.tsx:297` |
| `a-set-remove-confirm` | Confirm removal | `apps/form/src/features/training/WorkoutScreen.tsx:300` |
| `a-finish-sheet` | Finish sheet | `apps/form/src/features/training/WorkoutScreen.tsx:340` |
| `a-finish-confirm` | Confirm finishing the workout | `apps/form/src/features/training/WorkoutScreen.tsx:343` |
| `a-target-table` | Per-set target table (Advanced) | `apps/form/src/features/training/parts.tsx:87` |

### Accessibility names

| Accessible name or label | Control | Anchor |
| --- | --- | --- |
| `Resume ` | Resume control; label `Resume <plan name>` | `apps/form/src/features/training/screens.tsx:60` |
| `Start ` | Secondary start control while a session is resumable; label `Start <plan name>` | `apps/form/src/features/training/screens.tsx:139` |
| `Create a plan` | Create a plan control | `apps/form/src/features/training/screens.tsx:68` |
| `Finish workout` | Primary in the finish sheet and when the target is reached | `apps/form/src/features/training/WorkoutScreen.tsx:91` |
| `Save changes` | Primary in the edit sheet for a confirmed set | `apps/form/src/features/training/WorkoutScreen.tsx:313` |
| `Log another set` | Plain action | `apps/form/src/features/training/WorkoutScreen.tsx:207` |
| `Cue settings` | Plain action (Advanced) | `apps/form/src/features/training/WorkoutScreen.tsx:218` |
| `Check what saved` | Reconcile after an unknown write | `apps/form/src/features/training/WorkoutScreen.tsx:201` |
| `Back to ` | Back control; label `Back to Workout` | `apps/form/src/features/shared/ui.tsx:45` |
| `Workout` | Tab item | `apps/form/src/variants/a/frame.tsx:21` |

## Shared components and consumers

- `SetLogRow`, `TargetTable`, `SessionSummary`, `EmptyBlock`, `LoadingSkeleton` from `training/parts.tsx` ([shared components](shared-components.md)); `SetLogRow` and `TargetTable` are also used by session detail ([progress](progress.md)).
- `Sheet`, `StepperField`, `Notice`, `ChoiceRow`, `PrimaryAction`, `PlainAction` from `shared/ui.tsx`. `StepperField` shows `FieldError` through `shared/inline.tsx`.
- `useTextScale` (variant A theme) switches the large-text layout; the illustration is hidden at large text in Basic.
- Consumers: `TrainingSlot` renders both screens; nothing else imports them.

## Source anchors

- `apps/form/src/features/training/screens.tsx:89` WorkoutStartScreen: tab root
- `apps/form/src/features/training/WorkoutScreen.tsx:26` WorkoutScreen: logging screen
- `apps/form/src/features/training/WorkoutScreen.tsx:283` EditSetSheet: edit and remove
- `apps/form/src/features/training/WorkoutScreen.tsx:332` FinishSheet: finish flow
- `apps/form/src/features/training/WorkoutScreen.tsx:37` mode branch: Basic vs Advanced differences
- `apps/form/src/features/training/parts.tsx:27` SetLogRow: row states
- `apps/form/src/features/training/parts.tsx:80` TargetTable: Advanced table
- `apps/form/src/features/training/TrainingSlot.tsx:412` ActiveWorkout: hooks the legacy workout to the screen
- `apps/form/src/features/training/TrainingSlot.tsx:373` ActiveSourceWorkout: source workout seam (renderer not supplied)

## Gotchas

- `a-setlog-<n>` exists only in Basic mode. Advanced shows `a-target-table` rows instead, so a selector written against Basic fails after switching mode.
- The legacy `WorkoutScreen` has **no rest timer UI**. Rest exists in the source-workout machinery (`useSourceWorkout`, source rest timing) whose presenter is never supplied, and in gallery variant A (`a-rest-panel`). See [gallery](gallery.md).
- The source-format workout path (`ActiveSourceWorkout`) renders an unavailable notice because `renderSourceTraining` is not supplied. It is not a second reachable workout screen.
- `a-start` appears twice conceptually: the primary **Start** and, when a session is resumable, a secondary **Start <plan>** with the same id.
- Leaving is blocked while a set command is queued or a completion key is unresolved; `a-back` then does nothing visible.
- Weights are stored in kilograms; the screen converts for display and writes unchanged values back exactly.
- Required-constraint cues (`a-workout-required`) are shown in both modes and are not editable here.

## Evidence status

Not driven in the product. The rest-state workout in **gallery variant A** was driven on web (`direction=a&screen=workout&state=resting`) and is documented in [gallery](gallery.md); that is a fixture screen, not this one. The `03-workout-log` and `04-session-lifecycle` Maestro journeys exercise this screen on a hosted simulator but were not run here. All entries `unverified`.
