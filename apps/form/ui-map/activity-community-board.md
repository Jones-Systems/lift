<!-- Generated from surfaces.json by render.cjs. Edit surfaces.json, then run: node ui-map/render.cjs -->

# Activity, community, feature board and account closure

Activity, which needs a build switch; code with no screen a person can reach in the shipped setup; and account closure, which only a development build can open.

All screens: [screens.md](screens.md). About this map: [README](README.md).

## Watch out for

- Source naming a row or screen is not proof that it appears.

## Activity (one day)

- Map id: `activity.screen`
- How you get there: Today > Activity
- Reachable: Switch: `EXPO_PUBLIC_FORM_ACTIVITY=1`, and a server with activity on
- Source: [activity/presentation/ActivityScreens.tsx](../src/activity/presentation/ActivityScreens.tsx), [activity/presentation/ActivitySlot.tsx](../src/activity/presentation/ActivitySlot.tsx), [activity/presentation/ActivityHomeEntry.tsx](../src/activity/presentation/ActivityHomeEntry.tsx)
- States: loading; first use: choose a time zone; a day with entries; empty day; list error; unconfirmed change; signed out
- Test ids: `screen-activity` `activity-setup` `activity-pick-date` `activity-list-date` `activity-log` `activity-entry-*` `activity-retry-*` `activity-leave`
- Note: One screen frame draws every Activity page; the pages below swap its content.

## Your time zone

- Map id: `activity.calendar`
- How you get there: Activity > Set up Activity
- Reachable: Switch: `EXPO_PUBLIC_FORM_ACTIVITY=1`, and a server with activity on
- Source: [activity/presentation/ActivityScreens.tsx](../src/activity/presentation/ActivityScreens.tsx)
- States: enter; confirm; saved; refused
- Test ids: `activity-calendar-zone` `activity-use-zone` `activity-confirm-zone`
- Note: The time zone can only be set once.

## Log or edit activity

- Map id: `activity.editor`
- How you get there: Activity > Log activity; Activity details > Edit; Log by voice > Continue; Check and save > Edit
- Reachable: Switch: `EXPO_PUBLIC_FORM_ACTIVITY=1`, and a server with activity on
- Source: [activity/presentation/ActivityEditor.tsx](../src/activity/presentation/ActivityEditor.tsx)
- States: manual draft; correction; exercise picker
- Test ids: `activity-draft-date` `activity-search-*` `activity-details-*` `activity-add-set-*` `activity-add-item` `activity-review`

## Check and save

- Map id: `activity.review`
- How you get there: Log or edit activity > Review
- Reachable: Switch: `EXPO_PUBLIC_FORM_ACTIVITY=1`, and a server with activity on
- Source: [activity/presentation/ActivityReview.tsx](../src/activity/presentation/ActivityReview.tsx)
- States: ready; needs fixes
- Test ids: `activity-save`

## Activity details

- Map id: `activity.detail`
- How you get there: Activity > a logged entry; After saving or removing
- Reachable: Switch: `EXPO_PUBLIC_FORM_ACTIVITY=1`, and a server with activity on
- Source: [activity/presentation/ActivityScreens.tsx](../src/activity/presentation/ActivityScreens.tsx)
- States: saved; recorded; removed; unavailable
- Test ids: `activity-edit` `activity-remove`

## Remove this activity?

- Map id: `activity.void`
- How you get there: Activity details > Remove
- Reachable: Switch: `EXPO_PUBLIC_FORM_ACTIVITY=1`, and a server with activity on
- Source: [activity/presentation/ActivityScreens.tsx](../src/activity/presentation/ActivityScreens.tsx)
- States: confirm; refused
- Test ids: `activity-confirm-void`

## Log by voice

- Map id: `activity.speech`
- How you get there: Activity > Log by voice
- Reachable: Switch: `EXPO_PUBLIC_FORM_ACTIVITY=1`, and a server with activity on
- Source: [activity/presentation/ActivityScreens.tsx](../src/activity/presentation/ActivityScreens.tsx)
- States: listening; check the transcript
- Test ids: `activity-transcript`

## Community matching and sharing (headless)

- Map id: `community.lane`
- How you get there: none (Today row `a-entry-community` and Settings row `a-row-community` are unreachable)
- Reachable: Nobody can reach it
- Source: [community/matching/index.ts](../src/community/matching/index.ts), [community/sharing/index.ts](../src/community/sharing/index.ts)
- States: no screen

## Feature board (headless)

- Map id: `feature-board.lane`
- How you get there: none (Settings row `a-row-feature-requests` is unreachable)
- Reachable: Nobody can reach it
- Source: [features/feature-board/controller.ts](../src/features/feature-board/controller.ts)
- States: no screen

## Account closure screen

- Map id: `account-lifecycle.screen`
- How you get there: Settings > Review account deletion; Signed-out recovery, once a request is opened
- Reachable: Switch: development build with `EXPO_PUBLIC_FORM_ACCOUNT_CLOSURE=source-only`
- Source: [account-lifecycle/AccountLifecycleScreen.tsx](../src/account-lifecycle/AccountLifecycleScreen.tsx)
- States: checking options; export; deletion request; confirmation; deletion status
- Test ids: `account-lifecycle` `lifecycle-status` `lifecycle-password` `lifecycle-export` `lifecycle-request` `lifecycle-confirmation` `lifecycle-confirm` `lifecycle-status-check` `lifecycle-leave`

## Signed-out closure recovery

- Map id: `account-lifecycle.recovery`
- How you get there: Sign-in screen > Check an account closure request
- Reachable: Switch: development build with `EXPO_PUBLIC_FORM_ACCOUNT_CLOSURE=source-only`
- Source: [account-lifecycle/SignedOutRecovery.tsx](../src/account-lifecycle/SignedOutRecovery.tsx)
- Test ids: `screen-signed-out-recovery` `lifecycle-request-id` `lifecycle-open-request`

## Bug intake (headless)

- Map id: `bug-intake.lane`
- How you get there: none
- Reachable: Nobody can reach it
- Source: [features/bug-intake/index.ts](../src/features/bug-intake/index.ts)
- States: no screen

## Mascot companion lifecycle (headless)

- Map id: `mascot.lane`
- How you get there: none
- Reachable: Nobody can reach it
- Source: [mascot/lifecycle.ts](../src/mascot/lifecycle.ts)
- States: idle; thinking; retrieving; responding; answered; ready; error

## Context confirmation and source plan screens (never supplied)

- Map id: `shell.context-source-slots`
- How you get there: none
- Reachable: Nobody can reach it
- Source: [features/shell/FormAccountApp.tsx](../src/features/shell/FormAccountApp.tsx)
- States: renders nothing without a renderer
