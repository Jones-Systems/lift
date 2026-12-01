# Progress, history and session detail

Area id: `progress`. Mounted in the shipped app: **yes**. Evidence: **unverified**.
Schema `lift-ui-surface-map/v0` (see [README](README.md)); overall completeness is `partial`.

## Purpose

The Progress tab root (`StatsScreen`) shows totals, optionally four weeks of bars and per-movement stats in Advanced mode, and the three most recent workouts. **See all workouts** pushes `HistoryScreen`; a row opens `SessionDetailScreen`, a read-only view of one session. These three screens share a small stack inside the Progress tab.

## Entry points

- Tab **Progress** (accessible name Progress): `screen-stats`. Selecting it refreshes history and stats.
- After **Finish workout**, the Training slot jumps here with the finished session's detail on top of the stack, back label `Progress`.
- Stats > **See all workouts** (`a-history-all`): `screen-history`. A row there opens `screen-session` with back label `History`.
- E2E: `03-workout-log` and `04-session-lifecycle` reach `screen-session` after finishing, then `screen-stats` and `screen-history` (see the README).

## States and subviews

| State or subview | How it is reached | What is observable |
| --- | --- | --- |
| Stats: loading | Stats are loading. | Skeleton inside `screen-stats`. |
| Stats: error | The stats request failed. | Error notice with **Try again**. |
| Stats: empty | No completed sessions and no confirmed sets. | `a-progress-empty` block "No workouts logged yet." with an action (`a-progress-primary`) that goes to the Workout tab. |
| Stats: populated | There is data. | Heading `a-progress-heading` ("Look what adds up."), `a-progress-stat` (workouts finished), confirmed sets and reps, and recent workouts. |
| Stats: stale | A refresh failed after a successful load. | Info notice with **Retry**; the old numbers stay. |
| Stats: advanced | Advanced mode. | Adds total volume, "Last 4 weeks" bars (when history covers them) and a "By movement" list. |
| Recent workouts | Below stats. | Up to three `SessionRow`s; **See all workouts** when any exist; an error notice or spinner for the history request. |
| History: list | History loaded. | `screen-history` with `a-history-title` and one row per session. |
| History: empty | No sessions. | The same empty block as Stats. |
| History: paging | More pages exist. | **Show more** (`a-history-more`); a spinner while loading; an error notice with **Try again**; the end line `a-history-end` ("That’s everything.") when there are no more. |
| Session: loading / error | Detail is loading or failed. | Skeleton or an error notice with **Try again** inside `screen-session`. |
| Session: completed | A finished session. | Title `a-session-title`, date, minutes and "Completed"; Basic lists movements with set counts; Advanced shows each movement's target table and a totals line. |
| Session: not finished | An active session opened from history. | "Not finished" and **Resume workout** (`a-session-resume`). |
| Source-format data | History, stats or detail contain source-format records. | The screen reports an error ("source training display is unavailable"); a mixed page is never shown as complete. |

## Actions and observable outcomes

| Action | Control | Observable outcome |
| --- | --- | --- |
| Open history | `a-history-all` | Pushes `screen-history`. |
| Open a session | A row `a-history-<id>` | Pushes `screen-session` for that id. |
| Show more | `a-history-more` | Loads the next page. |
| Resume | `a-session-resume` | Opens the active workout ([workout](workout.md)). |
| Start a workout (empty) | `a-progress-primary` | Switches to the Workout tab. |
| Back | `a-back` ("Back to Progress", "Back to History") | Pops one level in the Progress stack. |
| Retry | **Try again** or **Retry** on a notice | Reloads stats, history or the session. |

## Stable selectors

| testID | What it identifies | Anchor |
| --- | --- | --- |
| `screen-stats` | Progress tab root | `apps/form/src/features/training/screens.tsx:165` |
| `a-progress-heading` | Stats heading | `apps/form/src/features/training/screens.tsx:174` |
| `a-progress-empty` | Empty-state block | `apps/form/src/features/training/screens.tsx:181` |
| `a-progress-primary` | Empty-state action | `apps/form/src/features/training/screens.tsx:181` |
| `a-progress-stat` | Workouts-finished statistic | `apps/form/src/features/training/screens.tsx:186` |
| `a-history-all` | See all workouts | `apps/form/src/features/training/screens.tsx:220` |
| `screen-history` | History root | `apps/form/src/features/training/screens.tsx:246` |
| `a-history-title` | History heading | `apps/form/src/features/training/screens.tsx:247` |
| `a-history-end` | End-of-list line | `apps/form/src/features/training/screens.tsx:258` |
| `a-history-more` | Show more | `apps/form/src/features/training/screens.tsx:261` |
| `screen-session` | Session detail root | `apps/form/src/features/training/screens.tsx:277` |
| `a-session-title` | Session plan name | `apps/form/src/features/training/screens.tsx:288` |
| `a-session-resume` | Resume an unfinished session | `apps/form/src/features/training/screens.tsx:292` |
| `a-history-*` | A session row; the suffix is the session id | `apps/form/src/features/training/parts.tsx:164` |
| `a-target-table` | Per-set table in Advanced session detail | `apps/form/src/features/training/parts.tsx:87` |
| `a-back` | Back control | `apps/form/src/features/shared/ui.tsx:52` |

### Accessibility names

| Accessible name or label | Control | Anchor |
| --- | --- | --- |
| `See all workouts` | Plain action on Stats | `apps/form/src/features/training/screens.tsx:220` |
| `Show more` | Plain action on History | `apps/form/src/features/training/screens.tsx:261` |
| `Resume workout` | Primary action on an unfinished session | `apps/form/src/features/training/screens.tsx:60` |
| `Back to ` | Back control; label `Back to Progress` or `Back to History` | `apps/form/src/features/shared/ui.tsx:45` |
| `Progress` | Tab item | `apps/form/src/variants/a/frame.tsx:23` |

## Shared components and consumers

- `SessionRow`, `TargetTable`, `EmptyBlock`, `LoadingSkeleton`, `SessionSummary`, `WeekBars`, `SummaryRow`, `ExerciseStatRow` from `training/parts.tsx`; `SessionRow` and `TargetTable` are also used by the workout screens ([workout](workout.md), [shared components](shared-components.md)).
- `Screen`, `Nav`, `Notice`, `Spinner`, `AccountRow`, `PlainAction` from `shared/ui.tsx`.
- Consumers: `TrainingSlot` renders all three screens; nothing else imports them.

## Source anchors

- `apps/form/src/features/training/screens.tsx:157` StatsScreen: stats
- `apps/form/src/features/training/screens.tsx:240` HistoryScreen: history and paging
- `apps/form/src/features/training/screens.tsx:270` SessionDetailScreen: read-only detail
- `apps/form/src/features/training/screens.tsx:227` historyMeta: row meta by mode
- `apps/form/src/features/training/parts.tsx:160` SessionRow: row and its testID
- `apps/form/src/features/training/TrainingSlot.tsx:35` ProgressRoute: stats, history, session
- `apps/form/src/features/training/TrainingSlot.tsx:279` openDetail: push a session
- `apps/form/src/features/training/TrainingSlot.tsx:351` completedLegacy: jump to Progress after finishing

## Gotchas

- The Progress stack draws only its top route (stats, history or session), so exactly one of `screen-stats`, `screen-history` and `screen-session` is on screen at a time.
- The back label on a session depends on where it was opened: `Back to History` from the list, `Back to Progress` from stats or after finishing.
- History and stats include the active session's confirmed sets only when the server says so; Advanced shows a note when it does.
- Totals "0 kg" are never shown for bodyweight-only sessions; volume is omitted.
- Advanced mode changes content, not ids, except that `a-target-table` appears only there.
- No Standard/Large text-size setting exists; large system text switches layouts at ×2 (see the README).

## Evidence status

Not driven. These screens need an authenticated account with history. Journeys `03-workout-log` and `04-session-lifecycle` exercise them on a hosted simulator but were not run here. All entries `unverified`.
