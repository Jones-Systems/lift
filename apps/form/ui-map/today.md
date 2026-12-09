# Today and the Training tabs

Area id: `today`. Mounted in the shipped app: **yes (the home of the shipped app)**. Evidence: **unverified (needs an authenticated, onboarded account)**.
Schema `lift-ui-surface-map/v0` (see [README](README.md)); overall completeness is `partial`.

## Purpose

`TrainingSlot` is what `App.tsx` passes as `renderHome`, so it is the signed-in home. It keeps a four-value tab state (`today`, `workout`, `coach`, `progress`), loads history and stats, owns the active-workout session lifecycle, and renders the matching screen above a shared tab bar. This area covers Today, the Coach tab, the entry rows under Today and the source-training seam; the Workout and Progress tabs have their own pages ([workout](workout.md), [progress](progress.md)).

## Entry points

- Signed in, onboarding complete, route `home` (see [shell](shell-navigation.md)). Tab state starts on `today`.
- After onboarding, **Go to Today** returns here.
- Tab bar: **Today** and **Coach** here; **Workout** and **Progress** open their tabs; **Plan** pushes the plans route instead of changing tab ([plans](plans.md)).
- E2E: journeys `01-account-first-plan`, `03-workout-log` and `06-settings` start or return here (`today-settled` helper, `a-today-primary`).

## States and subviews

| State or subview | How it is reached | What is observable |
| --- | --- | --- |
| Today: no plan | No non-archived legacy plan and no active workout. | `screen-today` with greeting, illustration and **Create a plan** (`a-today-primary`). |
| Today: plan ready | An active plan exists. | Plan name and meta ("n minutes", "n movements") with **Start** (`a-today-primary`). |
| Today: workout in progress | History contains an active session. | "In progress · started <time>" summary with **Resume workout** (`a-today-primary`). |
| Today: advanced week summary | Advanced mode, history covers the week and stats are ready. | An extra "This week" block (workouts finished, confirmed sets). Absent in Basic. |
| Entry rows | The host supplies `openBody`, `openActivity` or `openCommunity`. | Rows `a-entry-body` ("Body assessment"), `a-entry-activity` ("Activity"), `a-entry-community` ("Community"). **Only Body is supplied in the shipped app.** |
| Coach tab | Coach tab selected. | `screen-coach` titled Coach with the status line `a-coach-status`, "Coach chat isn’t available yet." |
| Source training unavailable | Plans or history contain source-format data and no `renderSourceTraining` is supplied (always, in the shipped app). | An info notice, "Source training display is unavailable.", in place of the tab content. No `testID`. |
| Loading / error of history and stats | History or stats are loading or failed. | Skeletons or an error notice with **Try again** on the Workout and Progress tabs; Today itself renders without them. |

## Actions and observable outcomes

| Action | Control | Observable outcome |
| --- | --- | --- |
| Open Settings | `a-account-entry` (label `Settings, <name>`) | Pushes route `settings`. |
| Create a plan | `a-today-primary` when no plan exists | Pushes the `plans` route (back label Today). |
| Start | `a-today-primary` when a plan exists | Selects the active plan and switches to the Workout tab; it does not begin the session until **Start** there. |
| Resume workout | `a-today-primary` when a session is active | Opens the active workout (see [workout](workout.md)). |
| Open Body assessment | `a-entry-body` | Pushes route `body` ([body](body.md)). |
| Select a tab | Tab bar items | Switches tab. Opening Progress or Today refreshes history and stats. |

## Stable selectors

| testID | What it identifies | Anchor |
| --- | --- | --- |
| `screen-today` | Today screen root | `apps/form/src/features/training/screens.tsx:39` |
| `a-account-entry` | Avatar button, opens Settings | `apps/form/src/features/training/screens.tsx:44` |
| `a-today-title` | Greeting "Hello, <name>." | `apps/form/src/features/training/screens.tsx:51` |
| `a-today-primary` | Primary action; its label and effect depend on the state above | `apps/form/src/features/training/screens.tsx:60` |
| `screen-coach` | Coach tab root | `apps/form/src/features/training/screens.tsx:326` |
| `a-coach-status` | Coach unavailable status line | `apps/form/src/features/training/screens.tsx:328` |
| `a-entry-activity` | Activity entry row (never present in the shipped app) | `apps/form/src/features/training/TrainingSlot.tsx:299` |
| `a-entry-community` | Community entry row (never present in the shipped app) | `apps/form/src/features/training/TrainingSlot.tsx:300` |
| `a-entry-body` | Body assessment entry row | `apps/form/src/features/training/TrainingSlot.tsx:301` |

### Accessibility names

| Accessible name or label | Control | Anchor |
| --- | --- | --- |
| `Settings, ` | Avatar; label `Settings, <name>` | `apps/form/src/features/training/screens.tsx:27` |
| `Resume workout` | Primary action while a session is active | `apps/form/src/features/training/screens.tsx:60` |
| `Create a plan` | Primary action with no plan | `apps/form/src/features/training/screens.tsx:68` |
| `Today` | Tab item | `apps/form/src/variants/a/frame.tsx:19` |
| `Coach` | Tab item | `apps/form/src/variants/a/frame.tsx:22` |

## Shared components and consumers

- `Screen`, `Nav`, `Title`, `Subtitle`, `Art`, `Section`, `PrimaryAction`, `AccountRow`, `StatusLine` from `shared/ui.tsx` ([shared components](shared-components.md)).
- `TabBar` from `variants/a/frame.tsx`, shared with gallery variant A. In the product it mounts with `register={false}`.
- `training/parts.tsx` (`SessionSummary`, `LoadingSkeleton`, `EmptyBlock`) is used here and by the Workout and Progress screens.
- Consumer of `TrainingSlot`: `App.tsx` (as `renderHome`). The fallback in `FormAccountApp` is a separate screen ([shell](shell-navigation.md)).

## Source anchors

- `apps/form/src/features/training/TrainingSlot.tsx:87` TrainingSlot: keyed by account and session generation
- `apps/form/src/features/training/TrainingSlot.tsx:34` Tab: four tab values
- `apps/form/src/features/training/TrainingSlot.tsx:309` tab to screen selection: which screen renders
- `apps/form/src/features/training/TrainingSlot.tsx:298` entry rows: built from the host callbacks
- `apps/form/src/features/training/TrainingSlot.tsx:304` source-training seam: unavailable notice when no renderer
- `apps/form/src/features/training/screens.tsx:27` TodayScreen: Today states
- `apps/form/src/features/training/screens.tsx:324` CoachUnavailable: Coach tab

## Gotchas

- `a-today-primary` is one id with three meanings (Create a plan, Start, Resume workout). Read its label to know the state.
- Today **Start** only moves to the Workout tab with the plan selected. The first `a-start` there creates the session.
- `a-entry-activity` and `a-entry-community` are defined but unreachable: `App.tsx` passes no `renderActivity` or `renderCommunity`, so `FormAccountApp` never supplies `openActivity` or `openCommunity`.
- The tab bar has no `testID` in the product; use the accessible names Today, Plan, Workout, Coach, Progress.
- The home stays mounted but hidden under pushed routes, so `screen-today` may still exist while Settings is on top.
- Coach is a placeholder. It says so and draws no chat; do not describe it as a coaching surface.

## Evidence status

Not driven. Reaching Today needs a signed-in, onboarded account. The web export had no reachable API, so only the signed-out shell rendered. The `03-workout-log` and `06-settings` Maestro journeys pass through this screen on a hosted simulator but were not run here. All entries `unverified`.
