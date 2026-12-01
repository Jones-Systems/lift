# Plans and plan edit

Area id: `plans`. Mounted in the shipped app: **yes (legacy-format plans only)**. Evidence: **unverified**.
Schema `lift-ui-surface-map/v0` (see [README](README.md)); overall completeness is `partial`.

## Purpose

`PlansScreen` lists the account's non-archived legacy plans with one marked Active and a **Create a plan** action. `PlanEditScreen` creates a new plan or edits an existing one: add movements through a picker sheet, set weight, reps and sets in a movement sheet, then **Done** saves. Saves are commands; an unknown outcome keeps the same key and offers a retry.

## Entry points

- Tab **Plan** (accessible name Plan): pushes route `plans` with back label `Today`.
- Today **Create a plan** (`a-today-primary`, no plan) and Workout start **Create a plan** (`a-create-plan`): same route.
- Settings rows **Plans** (`a-row-plans`) and Account row **Plans**: route `plans` with back label `Settings` or `Account`.
- Plans list > **Edit plan** or a plan row: route `plan-edit` with the plan id; **Create a plan** opens `plan-edit` with no id.
- Plans in the source format (a `schema` field) are filtered out of this list and cannot be opened here; their detail route `source-plan-detail` needs a renderer that is not supplied ([today](today.md)).

## States and subviews

| State or subview | How it is reached | What is observable |
| --- | --- | --- |
| Plans: empty | No legacy plan. | Title and **Create a plan**; no Active panel and no rows. |
| Plans: list | One or more plans. | `a-plan-active` panel for the most recently updated plan with **Edit plan** (`a-plan-edit`); the rest as rows `a-plan-<n>` (numbered from 2). |
| Plans: load error | The plans request failed. | Error notice with **Try again**. |
| Edit: new plan | No plan id. | Title "New plan"; the movement picker sheet opens immediately. Closing it with no movement leaves the screen. |
| Edit: existing plan | A plan id. | Title is the plan name; rows `a-plan-move-<n>` for each movement; **Add a movement** (`a-plan-add`). |
| Edit: Done disabled | No movements, or a save is in flight. | **Done** (`a-plan-done`) is disabled. |
| Edit: banner | Stale revision, or an unknown or failed save. | Notice with **Try again** where a retry exists; stale text prompts to check the latest plan. |
| Picker sheet | Add a movement. | `a-pick-sheet` listing non-retired movements; closes with `a-pick-close`. |
| Movement sheet | Pick a movement, or tap a row. | `a-move-sheet` with Weight, Reps from, Reps to and Sets steppers; **Add to plan** or **Save changes**; **Remove** (`a-move-remove`). |
| Advanced detail | Advanced mode. | Movement rows add the target load. Basic omits it. |

## Actions and observable outcomes

| Action | Control | Observable outcome |
| --- | --- | --- |
| Create a plan | `a-plan-create` | Pushes `plan-edit` in create mode. |
| Open or edit a plan | `a-plan-edit` or a row `a-plan-<n>` | Pushes `plan-edit` for that plan. |
| Add a movement | `a-plan-add`, then a row in `a-pick-sheet` | Opens the movement sheet for the chosen movement with defaults of 3 sets of 8 to 10. |
| Edit a movement | `a-plan-move-<n>` | Opens the movement sheet for that row. |
| Save a movement | `a-move-save` | Adds or updates the movement in the local draft; nothing is saved to the server yet. |
| Remove a movement | `a-move-remove` | Removes it from the local draft. |
| Save the plan | `a-plan-done` | Creates or updates the plan; on success the route pops and the plan appears in the list. |
| Back | `a-back` (labels "Back to Today", "Back to Settings", "Back to Account", "Back to Plans") | Pops; ignored while a save is in flight. |

## Stable selectors

| testID | What it identifies | Anchor |
| --- | --- | --- |
| `screen-plans` | Plans list root | `apps/form/src/features/plans/PlansScreens.tsx:29` |
| `a-plans-title` | Plans heading "Your plans" | `apps/form/src/features/plans/PlansScreens.tsx:31` |
| `a-plan-active` | Active plan panel | `apps/form/src/features/plans/PlansScreens.tsx:37` |
| `a-plan-edit` | Edit the active plan | `apps/form/src/features/plans/PlansScreens.tsx:41` |
| `a-plan-*` | Other plan rows; the suffix is the position, starting at 2 | `apps/form/src/features/plans/PlansScreens.tsx:48` |
| `a-plan-create` | Create a plan | `apps/form/src/features/plans/PlansScreens.tsx:54` |
| `screen-plan-edit` | Plan edit root | `apps/form/src/features/plans/PlansScreens.tsx:193` |
| `a-plan-done` | Save the plan | `apps/form/src/features/plans/PlansScreens.tsx:194` |
| `a-plan-title` | Plan name heading | `apps/form/src/features/plans/PlansScreens.tsx:197` |
| `a-plan-move-*` | Movement rows; the suffix is the position, starting at 1 | `apps/form/src/features/plans/PlansScreens.tsx:204` |
| `a-plan-add` | Add a movement | `apps/form/src/features/plans/PlansScreens.tsx:215` |
| `a-pick-sheet` | Movement picker sheet | `apps/form/src/features/plans/PlansScreens.tsx:234` |
| `a-pick-close` | Close the picker | `apps/form/src/features/plans/PlansScreens.tsx:234` |
| `a-move-sheet` | Movement sheet | `apps/form/src/features/plans/PlansScreens.tsx:262` |
| `a-move-close` | Close the movement sheet | `apps/form/src/features/plans/PlansScreens.tsx:262` |
| `a-move-save` | Add to plan or save changes | `apps/form/src/features/plans/PlansScreens.tsx:265` |
| `a-move-weight` | Weight stepper | `apps/form/src/features/plans/PlansScreens.tsx:273` |
| `a-move-rep-min` | Reps from stepper | `apps/form/src/features/plans/PlansScreens.tsx:277` |
| `a-move-rep-max` | Reps to stepper | `apps/form/src/features/plans/PlansScreens.tsx:279` |
| `a-move-sets` | Sets stepper | `apps/form/src/features/plans/PlansScreens.tsx:283` |
| `a-move-remove` | Remove the movement | `apps/form/src/features/plans/PlansScreens.tsx:293` |
| `a-back` | Back control | `apps/form/src/features/shared/ui.tsx:52` |

### Accessibility names

| Accessible name or label | Control | Anchor |
| --- | --- | --- |
| `Create a plan` | Primary action on the list | `apps/form/src/features/plans/PlansScreens.tsx:54` |
| `Edit plan` | Plain action in the Active panel | `apps/form/src/features/plans/PlansScreens.tsx:41` |
| `Add a movement` | Plain action; also the title of the picker sheet | `apps/form/src/features/plans/PlansScreens.tsx:215` |
| `Add to plan` | Primary action for a new movement | `apps/form/src/features/plans/PlansScreens.tsx:265` |
| `Done` | Save control in the nav bar | `apps/form/src/features/plans/PlansScreens.tsx:134` |
| `Back to ` | Back control; label depends on where the list was opened from | `apps/form/src/features/shared/ui.tsx:45` |
| `Plan` | Tab item that opens this list | `apps/form/src/variants/a/frame.tsx:20` |

## Shared components and consumers

- `Screen`, `Nav`, `Panel`, `AccountRow`, `Sheet`, `StepperField`, `Notice`, `PrimaryAction`, `PlainAction`, `MetaLine` from `shared/ui.tsx` ([shared components](shared-components.md)).
- The shell owns the plan cache and passes `PlansScreen` the legacy-only list; `PlanEditScreen` receives the resources and calls `onSaved` so the shell can update its cache.
- Consumers: `FormAccountApp` only (routes `plans` and `plan-edit`).

## Source anchors

- `apps/form/src/features/plans/PlansScreens.tsx:22` PlansScreen: list
- `apps/form/src/features/plans/PlansScreens.tsx:63` PlanEditScreen: create and edit
- `apps/form/src/features/plans/PlansScreens.tsx:249` MovementSheet: per-movement editor
- `apps/form/src/features/plans/PlansScreens.tsx:61` new-item defaults: default sets and reps
- `apps/form/src/features/shell/FormAccountApp.tsx:834` plans route: list wiring and legacy filter
- `apps/form/src/features/shell/FormAccountApp.tsx:841` plan-edit route: edit wiring
- `apps/form/src/features/shell/FormAccountApp.tsx:930` legacy filter: excludes source-format plans

## Gotchas

- Only legacy plans are listed or editable. A source-format plan is invisible here, and editing one by id renders nothing.
- The "Active" plan is simply the most recently updated non-archived legacy plan, not a stored flag.
- `a-plan-<n>` rows start at `a-plan-2` because the first plan is the Active panel (`a-plan-active`).
- A new plan opens the picker sheet on mount; backing out of it with no movements leaves the edit screen.
- The movement sheet changes only the local draft. **Done** is what saves.
- `a-plan-title` shows the plan name once saved, and the literal "New plan" before.
- Edits apply to the next workout; past workouts keep their snapshot (stated in the screen subtitle).

## Evidence status

Not driven. The `01-account-first-plan` journey creates a plan through onboarding rather than this screen; no journey drives plan edit. All entries `unverified`.
