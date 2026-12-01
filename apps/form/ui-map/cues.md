# Cues

Area id: `cues`. Mounted in the shipped app: **yes**. Evidence: **unverified**.
Schema `lift-ui-surface-map/v0` (see [README](README.md)); overall completeness is `partial`.

## Purpose

`CuesScreen` shows the coaching cues for one movement. Required cues are locked at the top; the user's own cues can be kept, reordered, replaced with a request for new wording, or removed (Advanced mode only). The movement list that leads to it, `CuesIndex`, lives in the shell ([shell](shell-navigation.md)).

## Entry points

- Settings row **Cues** (`a-row-cues`) or Account row **Cues**: route `cues-index` (screen `screen-cues-index`), then a movement row pushes route `cues`.
- Advanced workout: **Cue settings** (`a-cue-settings`) pushes route `cues` for the focused movement, back label `Workout`.
- Not reachable in Basic from a workout; the Cue settings control is Advanced only.

## States and subviews

| State or subview | How it is reached | What is observable |
| --- | --- | --- |
| Loading | Cue preferences have not loaded. | A spinner in place of the lists. A 401 signs the user out. |
| Loaded: basic | Basic mode. | Locked cues (`a-cues-locked`), the user's cues as plain text rows (`a-cue-<n>`), and a footnote (`a-cues-basic-footnote`). No reorder, remove or replace controls. |
| Loaded: advanced | Advanced mode. | Numbered rows with a grip and accessibility actions, a "Drag to change the order. Swipe left to remove, right for new wording." hint, and a "Not for me" list of removed cues with a restore control. |
| Replacement requested | Replace was chosen on a cue. | `a-cue-proposal` block "New wording requested"; Advanced adds **Cancel request** (`a-cue-cancel-request`). |
| Dirty | Any change since load. | **Done** (`a-cues-done`) saves; when clean, **Done** simply goes back. |
| Banner (stale, unknown, failed) | The save returns stale, unknown or failed. | Notice with **Try again** where a retry exists. |

## Actions and observable outcomes

| Action | Control | Observable outcome |
| --- | --- | --- |
| Reorder a cue | Long-press and drag the grip (label Reorder), or the accessibility actions Move up and Move down (Advanced) | Changes the local order. |
| Remove a cue | Swipe left, or the accessibility action Remove (Advanced) | Moves it to "Not for me". |
| Request new wording | `a-cue-replace-<n>` (Advanced), swipe right, or the accessibility action Ask for new wording | Shows `a-cue-proposal`; the old cue stays until replaced. |
| Restore a removed cue | Restore control (`a-cue-restore`, Advanced) | Returns the cue to the list. |
| Save | `a-cues-done` | Saves the order, removals and requests, then goes back. |
| Back | `a-back` ("Back to Cues", "Back to Workout") | Returns without saving. |

## Stable selectors

| testID | What it identifies | Anchor |
| --- | --- | --- |
| `screen-cues` | Cues screen root | `apps/form/src/features/cues/CuesScreen.tsx:97` |
| `a-cues-done` | Done (saves when dirty) | `apps/form/src/features/cues/CuesScreen.tsx:99` |
| `a-cues-title` | Heading "<movement> cues" | `apps/form/src/features/cues/CuesScreen.tsx:102` |
| `a-cues-locked` | Locked required cues | `apps/form/src/features/cues/CuesScreen.tsx:115` |
| `a-cues-mine` | The user's cues list | `apps/form/src/features/cues/CuesScreen.tsx:128` |
| `a-cue-proposal` | New-wording-requested block | `apps/form/src/features/cues/CuesScreen.tsx:139` |
| `a-cue-cancel-request` | Cancel the new-wording request (Advanced) | `apps/form/src/features/cues/CuesScreen.tsx:142` |
| `a-cues-basic-footnote` | Footnote shown in Basic only | `apps/form/src/features/cues/CuesScreen.tsx:150` |
| `a-cue-*` | One cue row; the suffix is the position, starting at 1 | `apps/form/src/features/cues/CuesScreen.tsx:211` |
| `a-cue-replace-*` | Replace control on a row (Advanced); the suffix is the position | `apps/form/src/features/cues/CuesScreen.tsx:233` |
| `a-cue-restore` | Restore a removed cue (Advanced) | `apps/form/src/features/cues/CuesScreen.tsx:247` |
| `screen-cues-index` | Movement list that precedes this screen | `apps/form/src/features/shell/FormAccountApp.tsx:982` |
| `a-cue-settings` | Workout control that opens this screen (Advanced) | `apps/form/src/features/training/WorkoutScreen.tsx:218` |
| `a-back` | Back control | `apps/form/src/features/shared/ui.tsx:52` |

### Accessibility names

| Accessible name or label | Control | Anchor |
| --- | --- | --- |
| `Done` | Nav action | `apps/form/src/features/cues/CuesScreen.tsx:22` |
| `Cancel request` | Plain action (Advanced) | `apps/form/src/features/cues/CuesScreen.tsx:142` |
| `Reorder` | Grip handle (Advanced) | `apps/form/src/features/cues/CuesScreen.tsx:224` |
| `Replace: ask for new wording of` | Replace control; the label ends with the cue text | `apps/form/src/features/cues/CuesScreen.tsx:234` |
| `Restore` | Restore control; the label ends with the cue text | `apps/form/src/features/cues/CuesScreen.tsx:160` |
| `Back to ` | Back control; label `Back to Cues` or `Back to Workout` | `apps/form/src/features/shared/ui.tsx:45` |

## Shared components and consumers

- `Screen`, `Nav`, `Notice`, `PlainAction`, `Spinner`, `Title`, `Subtitle` from `shared/ui.tsx`, and `Icon` from `shared/icons.tsx` ([shared components](shared-components.md)).
- `useTextScale` (variant A theme) switches the large-text row layout.
- `CuesScreen` reads and writes the cue preferences through the resources the shell passes; the active workout reads the same cues through `useCues` ([workout](workout.md)).
- Consumers: `FormAccountApp` (route `cues`) only.

## Source anchors

- `apps/form/src/features/cues/CuesScreen.tsx:31` CuesScreen: editor
- `apps/form/src/features/cues/CuesScreen.tsx:173` CueRow: row, gestures and accessibility actions
- `apps/form/src/features/shell/FormAccountApp.tsx:873` cues route: wiring
- `apps/form/src/features/shell/FormAccountApp.tsx:869` cues-index route: movement list wiring
- `apps/form/src/features/training/WorkoutScreen.tsx:26` open cues from a workout: back label Workout

## Gotchas

- Reordering and removing a cue are gestures or accessibility actions with no testID (the grip has the label Reorder). Only Replace (`a-cue-replace-<n>`) and Restore (`a-cue-restore`) are tappable by id, in Advanced mode.
- Basic shows each cue as plain text with the footnote and offers no edit controls; do not expect `a-cue-replace-*` or `a-cue-restore` there.
- Required cues in `a-cues-locked` cannot be changed and also appear in the workout (`a-workout-required`).
- `a-cue-*` is a prefix: it matches `a-cue-1`, `a-cue-replace-1`, `a-cue-proposal`, `a-cue-cancel-request` and `a-cue-restore`. Use the full id.
- **Done** has two behaviours under one id: save when dirty, plain back when clean.

## Evidence status

Not driven. No Maestro journey opens the Cues screen. All entries `unverified`.
