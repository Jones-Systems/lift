<!-- Generated from surfaces.json by render.cjs. Edit surfaces.json, then run: node ui-map/render.cjs -->

# Activity, community, feature board and account closure

Code with no screen a person can reach in the shipped setup, plus account closure, which only a development build can open.

All screens: [screens.md](screens.md). About this map: [README](README.md).

## Watch out for

- Source naming a row or screen is not proof that it appears.

## Activity (headless)

- Map id: `activity.lane`
- How you get there: none (Today row `a-entry-activity` is unreachable)
- Reachable: Nobody can reach it
- Source: [activity/index.ts](../src/activity/index.ts), [activity/screens/model.ts](../src/activity/screens/model.ts)
- States: no screen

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
