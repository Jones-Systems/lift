# Activity, community, feature board and other unmounted seams

Area id: `activity-community-board`. Mounted in the shipped app: **no (inventory only)**. Evidence: **unverified (nothing renders, except AccountLifecycleScreen which has no importer)**.
Schema `lift-ui-surface-map/v0` (see [README](README.md)); overall completeness is `partial`.

## Purpose

These lanes have controllers, models, resources or a single orphaned screen but **no `.tsx` screen mounted by the shipped app**. They are listed so a reader does not assume a surface exists, and so a future mounting change fails the drift check and forces this page to be updated.

## Entry points

- Activity: `ActivitySlot` is "intentionally not exported yet"; `App.tsx` passes no `renderActivity`, so the shell never offers `openActivity` and Today shows no Activity row (`a-entry-activity` is unreachable).
- Community (matching, sharing): `App.tsx` passes no `renderCommunity`; Settings `a-row-community` and Today `a-entry-community` are unreachable.
- Feature board: no `renderFeatureRequests`; Settings `a-row-feature-requests` is unreachable.
- Account lifecycle (export, deletion): `AccountLifecycleScreen` exists but nothing imports it outside its folder. Settings and Account state that deletion is unavailable.
- Credentials (forgot, change password, change email): controllers only; the shell route `account-security` needs `renderAccountSecurity`, which is not supplied.
- Context confirmation and source plan or training slots: routes exist in the shell; their renderers are not supplied.
- Bug intake and the mascot companion: controllers and state only.

## States and subviews

| State or subview | How it is reached | What is observable |
| --- | --- | --- |
| Activity | No entry. | None. `activity/screens/model.ts` is a pure presentation model (copy, mode presentation) with no component. |
| Community matching and sharing | No entry. | None. `MatchingController` and sharing helpers only. |
| Feature board | No entry. | None. `controller.ts` holds board load and command state (idle, pending, unknown, saved, stale, failed, unreconciled). |
| Account lifecycle screen | No importer. | Would render `account-lifecycle` with password, export and deletion-request controls; never shown. |
| Credentials | No entry. | None. Forgot password, change password and change email controllers only. |
| Bug intake | No entry. | None. Draft, flow and outcome controllers only. |
| Mascot companion | No entry. | None. A memory-only lifecycle state machine (idle, thinking, retrieving, responding, answered, ready, error). |
| Context confirmation, source plan detail, source training | No renderer supplied. | The shell and Training slot show nothing, or an unavailable notice for source training ([today](today.md)). |

## Stable selectors

Only `AccountLifecycleScreen` carries ids, and it is never mounted. The Today entry rows (`a-entry-activity`, `a-entry-community`) and Settings rows (`a-row-community`, `a-row-feature-requests`) are documented in [today](today.md) and [settings and account](settings-account.md).

| testID | What it identifies | Anchor |
| --- | --- | --- |
| `account-lifecycle` | Screen root (never mounted) | `apps/form/src/account-lifecycle/AccountLifecycleScreen.tsx:27` |
| `lifecycle-status` | Status area | `apps/form/src/account-lifecycle/AccountLifecycleScreen.tsx:30` |
| `lifecycle-password` | Password field | `apps/form/src/account-lifecycle/AccountLifecycleScreen.tsx:38` |
| `lifecycle-export` | Export action | `apps/form/src/account-lifecycle/AccountLifecycleScreen.tsx:39` |
| `lifecycle-request` | Deletion request action | `apps/form/src/account-lifecycle/AccountLifecycleScreen.tsx:46` |
| `lifecycle-confirmation` | Confirmation field | `apps/form/src/account-lifecycle/AccountLifecycleScreen.tsx:50` |
| `lifecycle-confirm` | Confirm action | `apps/form/src/account-lifecycle/AccountLifecycleScreen.tsx:51` |
| `lifecycle-status-check` | Status check action | `apps/form/src/account-lifecycle/AccountLifecycleScreen.tsx:54` |

### Accessibility names

_None recorded beyond the visible text of each control._

## Shared components and consumers

- Activity: `ActivityResources`, `DraftController`, `ActivityEntryConsumer`, and `modePresentation(appMode)` for Basic and Advanced wording (`activity/screens/model.ts`).
- Community: `MatchingController`, `createMatchingController`, `privateSharingFlags`, `minimalSharingFlags`.
- Feature board: `controller.ts` plus the API types in `api/featureBoard`.
- Bug intake: `BugIntakeController`, `createBugIntakeFlow`, `createBugOutcomeConsumer`. Credentials: `createForgotPasswordController`, `createChangePasswordController`, `createChangeEmailController`.
- Runtime boundaries `ActivityBoundary`, `CommunityBoundary`, `FeatureBoardBoundary` in `FormRuntime.tsx` exist to host these renderers when a caller supplies them.
- Consumers: `FormRuntime` and `FormAccountApp` (slot props only); no screen imports them.

## Source anchors

- `apps/form/src/activity/index.ts:4` ActivitySlot not exported: why Activity has no screen
- `apps/form/src/activity/screens/model.ts:320` modePresentation: Basic and Advanced wording
- `apps/form/src/community/matching/index.ts:1` MatchingController: community matching
- `apps/form/src/community/sharing/index.ts:5` privateSharingFlags: community sharing
- `apps/form/src/features/feature-board/controller.ts:21` FeatureBoardSnapshot: board state
- `apps/form/src/features/bug-intake/index.ts:1` BugIntakeController: bug intake
- `apps/form/src/mascot/lifecycle.ts:3` CompanionPhase: mascot lifecycle
- `apps/form/src/features/credentials/index.ts:1` credentials controllers: forgot, change password, change email
- `apps/form/src/account-lifecycle/AccountLifecycleScreen.tsx:6` AccountLifecycleScreen: orphaned screen
- `apps/form/src/FormRuntime.tsx:329` ActivityBoundary: hosts a renderer when supplied
- `apps/form/src/FormRuntime.tsx:291` CommunityBoundary: hosts a renderer when supplied
- `apps/form/src/FormRuntime.tsx:310` FeatureBoardBoundary: hosts a renderer when supplied
- `apps/form/src/features/shell/FormAccountApp.tsx:889` context-confirmation route: renders only with a renderer
- `apps/form/src/features/training/TrainingSlot.tsx:298` entry rows: activity and community rows are conditional

## Gotchas

- The drift check treats every `*Screen.tsx` file as mapped or excluded. `AccountLifecycleScreen.tsx` is mapped here as an unmounted surface.
- Do not treat the presence of `a-entry-activity`, `a-entry-community`, `a-row-community` or `a-row-feature-requests` in source as proof the rows appear. They require slot props that `App.tsx` does not pass.
- Several source comments cite design documents in a private repository. They are deliberately not reproduced here.
- Mounting any of these lanes is a product change that needs a paired Form change (see `PAIRED-DEVELOPMENT.md`).

## Evidence status

Nothing renders, so nothing was driven. Status for every entry is `unverified` (the lane is unmounted rather than untested).
