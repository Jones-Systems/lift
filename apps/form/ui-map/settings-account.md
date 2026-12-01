# Settings, account and form access

Area id: `settings-account`. Mounted in the shipped app: **yes (credentials and account security are not; see below)**. Evidence: **unverified**.
Schema `lift-ui-surface-map/v0` (see [README](README.md)); overall completeness is `partial`.

## Purpose

`SettingsScreen` is the owner of the **App experience** switch (Basic or Advanced), the profile and training rows, units, privacy, access, sign-in methods and sign-out. Because the shipped app passes no profile editor to the shell, the profile and training rows open `AccountScreen`, which edits coach style, body details and injuries in sheets and links to plans, cues, body and access. `AccessScreen` redeems a Form access code. Credentials, account security and account deletion have no screen in the shipped app.

## Entry points

- Today avatar (`a-account-entry`): pushes route `settings`. This is the only entry to Settings.
- Settings **Name**, **Age**, **Body details**, **Experience**, **Goals**, **Injuries**, **Schedule**, **Equipment**, **Coach style** rows: call `openEdit` if the host supplies it; the shipped app does not, so they push route `account` (`screen-account`).
- Settings **Plans**, **Cues**, **Form access**, **Body assessment**: push routes `plans`, `cues-index`, `access`, `body`. **Privacy & data** opens an in-screen page (`screen-settings-privacy`), not a route.
- Account rows push `plans`, `cues-index`, `access`, or open a sheet (coach, body details, injuries).
- Access: Settings or Account **Form access** row: route `access` (`screen-access`).
- E2E: `06-settings` (mode switch, name row, unit toggle, privacy, sign out) and the `sign-out` steps of other journeys (see the README).

## States and subviews

| State or subview | How it is reached | What is observable |
| --- | --- | --- |
| Settings: loading account settings | The settings request is loading. | Skeleton and **Try again** in the Sign-in & security group; the rest of the screen renders from the account. |
| Settings: settings error | The settings request failed. | Error notice with **Try again** in the Sign-in & security group. |
| App experience: known | The account preference `appMode` is set. | `a-mode-group` with `a-mode-basic` and `a-mode-advanced`; the saved one is selected; footnote `a-mode-footnote`. |
| App experience: unknown | The preference could not be read. | Neither option is selected; `a-mode-unknown` notice with `a-mode-retry`. |
| App experience: pending / unknown result | A mode change is in flight or its outcome is unknown. | The tapped row shows pending or unknown; `a-mode-unknown` with **Try again**. Other controls are blocked while busy. |
| Preference write notice | A unit or other preference write has an unknown, conflict or failed result. | Notice below the Units group with **Try again** where a retry exists. Conflict reads "Your settings changed on another device. We've loaded the latest." |
| Reminders row | Always. | `a-reminders` shows On, Off or "Not available yet" with an explanatory footnote; it is a status row, not a switch. |
| Session actions | The runtime supplies session commands. | `a-revoke-others` and `a-revoke-all` plus `a-sign-out`; each opens `a-signout-sheet`. |
| Sign-out sheet | Tap a session action. | `a-signout-sheet` titled for the action, **confirm** (`a-signout-confirm`), **Cancel** (`a-signout-cancel`), close (`a-signout-close`); pending, unknown and failed notices. |
| Other devices signed out | Revoke-others succeeded. | Success notice "Signed out of your other devices." |
| Community rows | The host supplies community or feature-request openers. | `a-row-community` and `a-row-feature-requests`. **Neither is supplied in the shipped app.** |
| Privacy & data page | **Privacy & data** row. | `screen-settings-privacy` with `a-privacy-title`, `a-voice-status` ("Voice answer availability hasn’t been verified on this iPhone."), body capability rows `a-body-<row>` or `a-body-status`, and `a-deletion-status`. |
| Account deletion | Always. | `a-deletion-status` / `a-delete-status`: "Account deletion isn't available yet." |
| Account screen | Account route. | `screen-account` with rows for plans, coach style, cues, body details, injuries, body assessment (when a Body renderer exists), form access, deletion status and **Sign out**. |
| Account edit sheets | Tap Coach style, Body details or Injuries on Account. | Sheets "How should your coach talk to you?", "Body details", "Anything we should work around?" with save, stale, unknown and failed notices. |
| Access: active | The account already has access. | `a-access-active` success notice. |
| Access: redeem | No active access. | `a-code-field`, **Redeem code** (`a-redeem`, disabled until the code is valid), an error or success banner `a-access-error`. |
| Access: membership link | Purchases are configured **and** the host supplies `onMemberships`. | `a-see-memberships` outline action. **Not present in the shipped app** (no `onMemberships`). |

## Actions and observable outcomes

| Action | Control | Observable outcome |
| --- | --- | --- |
| Choose Basic or Advanced | `a-mode-basic`, `a-mode-advanced` | Writes the account preference; the shell and every screen re-render with the new mode. Nothing is deleted. |
| Open a profile or training row | `a-row-name`, `a-row-age`, `a-row-body`, `a-row-experience`, `a-row-goals`, `a-row-injury`, `a-row-schedule`, `a-row-equipment`, `a-row-coach` | Opens the Account screen in the shipped app. |
| Change units | `a-unit-load-kg\|lb`, `a-unit-height-cm\|ft-in` | Writes a preference; a notice appears on failure. |
| Open Privacy & data | `a-row-privacy` | Shows `screen-settings-privacy` in place of Settings. |
| Sign out | `a-sign-out`, then `a-signout-confirm` | Signs out; the shell returns to the signed-out phase. |
| Sign out of other devices or everywhere | `a-revoke-others`, `a-revoke-all`, then confirm | Revokes sessions; "everywhere" also signs out here. |
| Redeem a code | `a-redeem` | Redeems the code; on success the entitlements update and `a-access-active` appears. |
| Save an Account sheet | The sheet's primary action | Saves coach style, body details or injuries; the sheet closes on success. |
| Back | `a-back` ("Back to Today", "Back to Settings", "Back to Account") | Pops the route; the Privacy & data page returns to Settings. |

## Stable selectors

| testID | What it identifies | Anchor |
| --- | --- | --- |
| `screen-settings` | Settings root | `apps/form/src/settings/SettingsScreen.tsx:90` |
| `a-settings-title` | Settings heading | `apps/form/src/settings/SettingsScreen.tsx:92` |
| `a-settings-identity` | Identity line (name and email) | `apps/form/src/settings/SettingsScreen.tsx:93` |
| `a-mode-group` | App experience group | `apps/form/src/settings/SettingsScreen.tsx:95` |
| `a-mode-basic` | Basic option (built as `a-mode-${mode}`) | `apps/form/src/settings/SettingsScreen.tsx:104` |
| `a-mode-advanced` | Advanced option (built as `a-mode-${mode}`) | `apps/form/src/settings/SettingsScreen.tsx:104` |
| `a-mode-unknown` | Unknown or pending mode-change notice | `apps/form/src/settings/SettingsScreen.tsx:114` |
| `a-mode-retry` | Retry the mode change | `apps/form/src/settings/SettingsScreen.tsx:114` |
| `a-mode-footnote` | Mode footnote | `apps/form/src/settings/SettingsScreen.tsx:115` |
| `a-row-name` | Name row | `apps/form/src/settings/SettingsScreen.tsx:119` |
| `a-row-age` | Age row | `apps/form/src/settings/SettingsScreen.tsx:120` |
| `a-row-body` | Body details row | `apps/form/src/settings/SettingsScreen.tsx:121` |
| `a-row-experience` | Experience row | `apps/form/src/settings/SettingsScreen.tsx:123` |
| `a-row-goals` | Goals row | `apps/form/src/settings/SettingsScreen.tsx:125` |
| `a-row-injury` | Injuries row | `apps/form/src/settings/SettingsScreen.tsx:127` |
| `a-row-plans` | Plans row | `apps/form/src/settings/SettingsScreen.tsx:132` |
| `a-row-schedule` | Schedule row | `apps/form/src/settings/SettingsScreen.tsx:134` |
| `a-row-equipment` | Equipment row | `apps/form/src/settings/SettingsScreen.tsx:136` |
| `a-row-coach` | Coach style row | `apps/form/src/settings/SettingsScreen.tsx:137` |
| `a-row-cues` | Cues row (when the shell supplies the Cues opener) | `apps/form/src/settings/SettingsScreen.tsx:139` |
| `a-unit-load` | Weight unit segmented control | `apps/form/src/settings/SettingsScreen.tsx:144` |
| `a-unit-load-*` | Weight unit options, suffix `kg` or `lb` (derived from `a-unit-load`) | `apps/form/src/settings/SettingsScreen.tsx:144` |
| `a-unit-height` | Height unit segmented control | `apps/form/src/settings/SettingsScreen.tsx:147` |
| `a-unit-height-*` | Height unit options, suffix `cm` or `ft-in` (derived from `a-unit-height`) | `apps/form/src/settings/SettingsScreen.tsx:147` |
| `a-reminders` | Workout reminders status row | `apps/form/src/settings/SettingsScreen.tsx:156` |
| `a-reminders-footnote` | Reminders explanation | `apps/form/src/settings/SettingsScreen.tsx:158` |
| `a-row-privacy` | Privacy & data row | `apps/form/src/settings/SettingsScreen.tsx:162` |
| `a-row-body-assessment` | Body assessment row (when the Body opener is supplied) | `apps/form/src/settings/SettingsScreen.tsx:164` |
| `a-row-access` | Form access row | `apps/form/src/settings/SettingsScreen.tsx:168` |
| `a-revoke-others` | Sign out of other devices | `apps/form/src/settings/SettingsScreen.tsx:185` |
| `a-revoke-all` | Sign out everywhere | `apps/form/src/settings/SettingsScreen.tsx:188` |
| `a-row-community` | Groups & sharing row (never present in the shipped app) | `apps/form/src/settings/SettingsScreen.tsx:195` |
| `a-row-feature-requests` | Feature requests row (never present in the shipped app) | `apps/form/src/settings/SettingsScreen.tsx:197` |
| `a-sign-out` | Sign out | `apps/form/src/settings/SettingsScreen.tsx:202` |
| `a-deletion-status` | Account deletion status line | `apps/form/src/settings/SettingsScreen.tsx:204` |
| `a-signout-sheet` | Session confirmation sheet | `apps/form/src/settings/SettingsScreen.tsx:209` |
| `a-signout-close` | Close the sheet | `apps/form/src/settings/SettingsScreen.tsx:209` |
| `a-signout-confirm` | Confirm the session action | `apps/form/src/settings/SettingsScreen.tsx:211` |
| `a-signout-cancel` | Cancel | `apps/form/src/settings/SettingsScreen.tsx:214` |
| `screen-settings-privacy` | Privacy & data page root | `apps/form/src/settings/SettingsScreen.tsx:239` |
| `a-privacy-title` | Privacy & data heading | `apps/form/src/settings/SettingsScreen.tsx:240` |
| `a-voice-status` | Voice availability status line | `apps/form/src/settings/SettingsScreen.tsx:242` |
| `a-body-*` | Body capability rows on the privacy page; suffix is the row id | `apps/form/src/settings/SettingsScreen.tsx:249` |
| `a-body-status` | Body status line when the summary is not ready | `apps/form/src/settings/SettingsScreen.tsx:255` |
| `screen-account` | Account root | `apps/form/src/features/account/AccountScreens.tsx:64` |
| `a-account-title` | Account heading | `apps/form/src/features/account/AccountScreens.tsx:66` |
| `a-row-plans` | Plans row | `apps/form/src/features/account/AccountScreens.tsx:71` |
| `a-row-coach` | Coach style row (opens a sheet) | `apps/form/src/features/account/AccountScreens.tsx:72` |
| `a-row-cues` | Cues row | `apps/form/src/features/account/AccountScreens.tsx:73` |
| `a-row-body` | Body details row (opens a sheet) | `apps/form/src/features/account/AccountScreens.tsx:74` |
| `a-row-injury` | Injuries row (opens a sheet) | `apps/form/src/features/account/AccountScreens.tsx:76` |
| `a-row-body-assessment` | Body assessment row (when the shell has a Body renderer) | `apps/form/src/features/account/AccountScreens.tsx:77` |
| `a-row-access` | Form access row | `apps/form/src/features/account/AccountScreens.tsx:80` |
| `a-delete-status` | Account deletion row, value "Unavailable" | `apps/form/src/features/account/AccountScreens.tsx:89` |
| `a-sign-out` | Sign out | `apps/form/src/features/account/AccountScreens.tsx:97` |
| `a-coach-close` | Close the coach sheet | `apps/form/src/features/account/AccountScreens.tsx:152` |
| `a-body-close` | Close the body details sheet | `apps/form/src/features/account/AccountScreens.tsx:185` |
| `a-injury-close` | Close the injuries sheet | `apps/form/src/features/account/AccountScreens.tsx:215` |
| `screen-access` | Form access root | `apps/form/src/features/account/AccountScreens.tsx:272` |
| `a-access-title` | Form access heading | `apps/form/src/features/account/AccountScreens.tsx:273` |
| `a-access-active` | Access active notice | `apps/form/src/features/account/AccountScreens.tsx:276` |
| `a-access-error` | Redeem result banner | `apps/form/src/features/account/AccountScreens.tsx:288` |
| `a-code-field` | Code field wrapper (input is `a-code-field-input`) | `apps/form/src/features/account/AccountScreens.tsx:290` |
| `a-redeem` | Redeem code | `apps/form/src/features/account/AccountScreens.tsx:292` |
| `a-see-memberships` | See membership options (not present in the shipped app) | `apps/form/src/features/account/AccountScreens.tsx:297` |
| `a-back` | Back control | `apps/form/src/features/shared/ui.tsx:52` |

### Accessibility names

| Accessible name or label | Control | Anchor |
| --- | --- | --- |
| `Sign out` | Plain action and primary in the sheet | `apps/form/src/settings/SettingsScreen.tsx:184` |
| `Sign out of other devices` | Plain action; also the sheet confirm label | `apps/form/src/settings/SettingsScreen.tsx:184` |
| `Sign out everywhere` | Plain action; also the sheet confirm label | `apps/form/src/settings/SettingsScreen.tsx:187` |
| `Workout reminders` | Row label | `apps/form/src/settings/SettingsScreen.tsx:156` |
| `Privacy & data` | Row label; also the page title | `apps/form/src/settings/SettingsScreen.tsx:160` |
| `Sign out` | Plain action | `apps/form/src/features/account/AccountScreens.tsx:97` |
| `Redeem code` | Primary action on Access | `apps/form/src/features/account/AccountScreens.tsx:292` |
| `See membership options` | Outline action (not present in the shipped app) | `apps/form/src/features/account/AccountScreens.tsx:297` |
| `Back to ` | Back control; label `Back to Today`, `Back to Settings` or `Back to Account` | `apps/form/src/features/shared/ui.tsx:45` |

## Shared components and consumers

- `AccountRow`, `ChoiceRow`, `Choices`, `Segmented`, `Sheet`, `Notice`, `StatusLine`, `Footnote`, `PlainAction`, `PrimaryAction`, `TextAnswer`, `StepperField` from `shared/ui.tsx` ([shared components](shared-components.md)).
- The Settings model (`settings/model.ts`) is the single place that turns a row press into a shell callback (`openEdit`, `openAccount`, `openPlans`, `openCuesIndex`, `openAccess`, `openBody`, `openCommunitySettings`, `openFeatureRequests`).
- `appModeFrom(account)` (`settings/appMode.ts`) maps anything but `advanced` to `basic`. `FormRuntime` holds the current mode and gives it to every slot context.
- Consumers: `App.tsx` passes `SettingsSlot` as `renderSettings`; `FormAccountApp` renders `AccountScreen` and `AccessScreen`.

## Source anchors

- `apps/form/src/settings/SettingsScreen.tsx:45` SettingsSlot: App.tsx passes this
- `apps/form/src/settings/SettingsScreen.tsx:49` SettingsScreen: groups and rows
- `apps/form/src/settings/SettingsScreen.tsx:237` PrivacyScreen: in-screen page
- `apps/form/src/settings/model.ts:288` onRow: row to callback mapping
- `apps/form/src/settings/appMode.ts:4` appModeFrom: basic unless advanced
- `apps/form/src/FormRuntime.tsx:129` appMode state: runtime holds the current mode
- `apps/form/src/features/account/AccountScreens.tsx:28` AccountScreen: rows and sheets
- `apps/form/src/features/account/AccountScreens.tsx:238` AccessScreen: redeem a code
- `apps/form/src/features/shell/FormAccountApp.tsx:886` settings route: renders the Settings slot
- `apps/form/src/features/shell/FormAccountApp.tsx:824` account route: renders the Account screen

## Gotchas

- **Where appMode lives.** It is the server-backed account preference `account.preferences.appMode`. `appModeFrom` treats anything other than `advanced` as `basic`. Only Settings changes it (`a-mode-basic`, `a-mode-advanced`).
- Several ids appear on both Settings and Account (`a-row-plans`, `a-row-coach`, `a-row-cues`, `a-row-body`, `a-row-injury`, `a-row-access`, `a-row-body-assessment`, `a-sign-out`). The screen root (`screen-settings` or `screen-account`) says which one you are on.
- In the shipped app the Settings profile and training rows go to the Account screen, not to dedicated editors, because no `openEdit` is supplied.
- `a-reminders` also exists in onboarding as a toggle. In Settings it is a read-only status row.
- `a-sign-out` opens a confirmation sheet; `a-signout-confirm` performs it. The Account screen's `a-sign-out` signs out directly.
- Credentials, account security and the account-lifecycle (export, deletion) screens are not mounted; see [activity, community and feature board](activity-community-board.md). Settings states deletion is unavailable.
- Settings **Name** is also used by journey `06-settings` (`a-row-name` then `screen-account`).

## Evidence status

Not driven. These screens need an authenticated account. Journey `06-settings` exercises the mode switch, name row, unit toggle, privacy page and sign-out on a hosted simulator but was not run here. All entries `unverified`.
