<!-- Generated from surfaces.json by render.cjs. Edit surfaces.json, then run: node ui-map/render.cjs -->

# Settings, account and form access

Settings, its sheets, sign-in and security, Apple Health’s row, account export and deletion, and Form access. The old Account screen is still in the code, but nothing opens it.

All screens: [screens.md](screens.md). About this map: [README](README.md).

## Watch out for

- Account deletion and export depend on what the server offers. Without deletion, Settings shows a line saying why (`a-deletion-status`).
- Only the email-and-password sign-in row can be tapped.

## Settings

- Map id: `settings.main`
- How you get there: Today > the account button, top of screen; Configured profile tab
- Reachable: Shipped
- Source: [settings/SettingsScreen.tsx](../src/settings/SettingsScreen.tsx)
- States: loading settings; settings error; mode known; mode unknown; mode pending; preference write notice; session actions; other devices signed out; reminders on, off or not available; notifications turned off for Form; account deletion offered or explained; Facebook listed as a connected sign-in method
- Test ids: `screen-settings` `a-settings-title` `a-settings-identity` `a-row-name` `a-row-age` `a-row-body` `a-row-experience` `a-row-goals` `a-row-injury` `a-row-plans` `a-row-week` `a-row-schedule` `a-row-equipment` `a-row-coach` `a-row-baseline` `a-row-cues` `a-unit-load` `a-unit-load-*` `a-unit-height` `a-unit-height-*` `a-reminders` `a-reminders-footnote` `a-reminders-times` `a-reminders-denied` `a-reminders-open-settings` `a-reminders-unknown` `a-reminders-retry` `a-row-privacy` `a-row-body-assessment` `a-row-access` `a-revoke-others` `a-revoke-all` `a-sign-out` `a-deletion-status` `a-back` `a-row-deletion` `a-mode-*` `a-row-sign-in-emailPassword` `a-row-health`

## App experience (Basic or Advanced) switch

- Map id: `settings.app-mode`
- How you get there: Settings > App experience
- Reachable: Shipped
- Source: [settings/SettingsScreen.tsx](../src/settings/SettingsScreen.tsx), [settings/appMode.ts](../src/settings/appMode.ts), [FormRuntime.tsx](../src/FormRuntime.tsx)
- States: known; unknown; pending; unknown result
- Test ids: `a-mode-group` `a-mode-basic` `a-mode-advanced` `a-mode-unknown` `a-mode-retry` `a-mode-footnote`

## Session confirmation sheet

- Map id: `settings.signout-sheet`
- How you get there: Settings > Sign out, Sign out of other devices or Sign out everywhere
- Reachable: Shipped
- Source: [settings/SettingsScreen.tsx](../src/settings/SettingsScreen.tsx)
- States: confirm; pending; unknown; failed
- Test ids: `a-signout-sheet` `a-signout-close` `a-signout-confirm` `a-signout-cancel`

## Workout reminders sheet

- Map id: `settings.reminder-sheet`
- How you get there: Settings > Workout reminders (turning them on); Settings > Days and time
- Reachable: Shipped
- Source: [settings/ReminderSheet.tsx](../src/settings/ReminderSheet.tsx)
- States: turning on; changing days and time; no day picked; save failed
- Test ids: `a-reminders-sheet` `a-reminders-close` `a-reminders-confirm` `a-reminders-later` `a-reminders-day-*` `a-reminders-time`
- Note: iPhone notifications scheduled on the phone. Where the app cannot schedule them, the Settings row is read-only and this sheet never opens.

## Privacy & data page

- Map id: `settings.privacy`
- How you get there: Settings > Privacy & data
- Reachable: Shipped
- Source: [settings/SettingsScreen.tsx](../src/settings/SettingsScreen.tsx)
- States: body rows ready; body loading; body error; body status line
- Test ids: `screen-settings-privacy` `a-privacy-title` `a-voice-status` `a-body-*` `a-body-status` `a-deletion-status` `a-form-check-privacy` `a-row-export` `a-row-deletion` `a-body-choices-page`
- Note: The body data rows are never pressable: the app supplies no handler for them. Drawn only in a build with `FORM_SITE_URL` set, required for a public release. Under “Your account”: Export your data and Delete account when the server offers them, otherwise a line about deletion.

## Community and feature-request rows

- Map id: `settings.community-rows`
- How you get there: Nothing: the app supplies no community or feature-request screen
- Reachable: Nobody can reach it
- Source: [settings/SettingsScreen.tsx](../src/settings/SettingsScreen.tsx)
- States: absent in the shipped app
- Test ids: `a-row-community` `a-row-feature-requests`

## Account

- Map id: `account.main`
- How you get there: Nothing: the Settings rows that used to open it now open their own sheets
- Reachable: Nobody can reach it
- Source: [features/account/AccountScreens.tsx](../src/features/account/AccountScreens.tsx), [features/shell/FormAccountApp.tsx](../src/features/shell/FormAccountApp.tsx)
- States: rows; banner; signing out
- Test ids: `screen-account` `a-account-title` `a-row-plans` `a-row-coach` `a-row-cues` `a-row-body` `a-row-injury` `a-row-body-assessment` `a-row-access` `a-delete-status` `a-sign-out` `a-back`
- Note: Reached only when a host passes `openEdit`, which the app does not. Settings reuses its three sheets. The plan count includes non-archived plans in newer formats.

## Form access

- Map id: `account.access`
- How you get there: Settings > Form access; Settings > Redeem a code when Membership is available
- Reachable: Shipped
- Source: [features/account/AccountScreens.tsx](../src/features/account/AccountScreens.tsx), [features/shell/FormAccountApp.tsx](../src/features/shell/FormAccountApp.tsx)
- States: active; redeem; redeeming; error; code used but access not loaded (Try again)
- Test ids: `screen-access` `a-access-title` `a-access-active` `a-access-error` `a-code-field` `a-redeem` `a-see-memberships` `a-row-promo`
- Note: When Membership is available, Settings > Form access opens Membership instead. The back button names the screen it was opened from.

## Delete account and deletion status

- Map id: `account-lifecycle.screen`
- How you get there: Settings > Delete account; Settings > Privacy & data > Delete account; Signed-out deletion status, once a request is opened
- Reachable: Switch: the server offers account deletion (`FORM_ACCOUNT_DELETION`); not a build switch
- Source: [account-lifecycle/AccountLifecycleScreen.tsx](../src/account-lifecycle/AccountLifecycleScreen.tsx)
- States: checking options; what is deleted and kept; optional password export before confirmation; password, native provider or phone code confirmation; Apple billing warning; deletion status and separate Apple sign-in removal; clear this phone
- Test ids: `account-lifecycle` `lifecycle-status` `lifecycle-password` `lifecycle-send-code` `lifecycle-code` `lifecycle-subscriptions` `lifecycle-request` `lifecycle-export` `lifecycle-confirmation` `lifecycle-confirm` `lifecycle-status-check` `lifecycle-leave` `lifecycle-confirm-error` `lifecycle-clear-device`
- Note: With disposable data, choose Continue and type DELETE. Password accounts enter their password. Phone accounts choose Send code and enter the text message code. Other accounts confirm in the matching provider prompt. Cancelling or choosing a different identity must leave the account open. Check the saved request after interruption. Apple billing is separate and deletion can continue immediately. Native provider prompts and subscription management require device verification.

## Signed-out deletion status

- Map id: `account-lifecycle.recovery`
- How you get there: Sign-in screen > Check an account deletion request
- Reachable: Switch: the server offers account deletion (`FORM_ACCOUNT_DELETION`); not a build switch
- Source: [account-lifecycle/SignedOutRecovery.tsx](../src/account-lifecycle/SignedOutRecovery.tsx)
- Test ids: `screen-signed-out-recovery` `lifecycle-request-id` `lifecycle-open-request`

## Export your data

- Map id: `account.export`
- How you get there: Settings > Privacy & data > Export your data; Delete account > Continue > Export your data first; Delete account > Check deletion status > Export your data first (unconfirmed request)
- Reachable: Switch: a server created with `publicStagedLifecycleEnabled`, on iPhone, for a password account. No setting of the packaged `services/api` command turns it on
- Source: [account-lifecycle/AccountExportScreen.tsx](../src/account-lifecycle/AccountExportScreen.tsx), [account-lifecycle/wholeExport.ts](../src/account-lifecycle/wholeExport.ts)
- States: password; preparing; shared; cancelled; error
- Test ids: `account-export` `export-password` `export-start` `export-result` `a-row-export`
- Note: A Community hold keeps deletion unavailable. Export stays available under Privacy & data. From the deletion confirmation screen, export asks you to enter your password again. Return to Delete account to find the same request with both fields cleared. Once deletion is confirmed, only status checks remain.

## Shared frame of the answer sheets

- Map id: `settings.detail-sheets`
- How you get there: Opened by the six sheets below
- Reachable: Shipped
- Source: [settings/DetailSheets.tsx](../src/settings/DetailSheets.tsx)

## Name sheet

- Map id: `settings.name-sheet`
- How you get there: Settings > Name
- Reachable: Shipped
- Source: [settings/DetailSheets.tsx](../src/settings/DetailSheets.tsx)
- Test ids: `a-name-sheet` `a-name-close`

## Age sheet

- Map id: `settings.age-sheet`
- How you get there: Settings > Age
- Reachable: Shipped
- Source: [settings/DetailSheets.tsx](../src/settings/DetailSheets.tsx)
- Test ids: `a-age-sheet` `a-age-close` `a-age-clear`

## Experience sheet

- Map id: `settings.experience-sheet`
- How you get there: Settings > Experience
- Reachable: Shipped
- Source: [settings/DetailSheets.tsx](../src/settings/DetailSheets.tsx)
- Test ids: `a-experience-sheet` `a-experience-close`

## Goals sheet

- Map id: `settings.goals-sheet`
- How you get there: Settings > Goals
- Reachable: Shipped
- Source: [settings/DetailSheets.tsx](../src/settings/DetailSheets.tsx)
- Test ids: `a-goals-sheet` `a-goals-close`

## Your week

- Map id: `week.main`
- How you get there: Settings > Training > Your week; Today > Move; Today or Calendar > Your week
- Reachable: Shipped
- Source: [features/schedule/YourWeekScreen.tsx](../src/features/schedule/YourWeekScreen.tsx), [features/shell/FormAccountApp.tsx](../src/features/shell/FormAccountApp.tsx)
- States: loading; the selected session changed before opening; last move available to undo after reopening; this week and next; six weeks; unavailable; update needed; last loaded week; retry; undo latest change
- Test ids: `screen-your-week` `a-week-title` `a-week-row-*` `a-week-later` `a-week-add` `a-week-range` `a-week-weekly` `a-week-unavailable` `a-week-newer` `a-week-newer-plans` `a-week-result` `a-week-undo` `a-week-unknown` `a-week-retry` `a-week-error` `a-week-reload` `a-week-failed`
- Note: The week and its plans load together. Only a session that is still open can be edited. A retry repeats the unconfirmed request with the same key.

## Reschedule a session

- Map id: `week.session`
- How you get there: Your week > a session today or later
- Reachable: Shipped
- Source: [features/schedule/YourWeekScreen.tsx](../src/features/schedule/YourWeekScreen.tsx)
- States: move; change time; swap days or push back; skip; put back; remove an extra session
- Test ids: `a-week-session-sheet` `a-week-session-close` `a-week-move-day` `a-week-time` `a-week-hour` `a-week-minute` `a-week-period` `a-week-move` `a-week-skip` `a-week-put-back` `a-week-remove` `a-week-conflict-swap` `a-week-conflict-shift` `a-week-conflict-save` `a-week-conflict-back`

## Add a session

- Map id: `week.add`
- How you get there: Your week > Add a session
- Reachable: Shipped
- Source: [features/schedule/YourWeekScreen.tsx](../src/features/schedule/YourWeekScreen.tsx)
- States: choose a day and plan; occupied day; no available plans
- Test ids: `a-week-add-sheet` `a-week-add-close` `a-week-add-day` `a-week-add-plan-*` `a-week-add-occupied` `a-week-add-save`

## Move sessions in a date range

- Map id: `week.range`
- How you get there: Your week > Move sessions in a date range
- Reachable: Shipped
- Source: [features/schedule/YourWeekScreen.tsx](../src/features/schedule/YourWeekScreen.tsx)
- States: choose dates and number of days; no sessions; sessions would overflow; move every later session
- Test ids: `a-week-range-sheet` `a-week-range-close` `a-week-range-from` `a-week-range-until` `a-week-range-days` `a-week-range-save` `a-week-range-overflow` `a-week-range-all`

## Weekly schedule

- Map id: `week.weekly`
- How you get there: Your week > Weekly schedule
- Reachable: Shipped
- Source: [features/schedule/YourWeekScreen.tsx](../src/features/schedule/YourWeekScreen.tsx)
- States: choose days and plans; start today, next week or on a date; archived plans; review a newer week
- Test ids: `a-week-weekly-sheet` `a-week-weekly-close` `a-week-weekly-day-*` `a-week-weekly-plan-*` `a-week-weekly-start-*` `a-week-weekly-date` `a-week-weekly-changed` `a-week-weekly-review` `a-week-weekly-save`

## Schedule sheet

- Map id: `settings.schedule-sheet`
- How you get there: Settings > How often and how long
- Reachable: Shipped
- Source: [settings/DetailSheets.tsx](../src/settings/DetailSheets.tsx)
- Test ids: `a-schedule-sheet` `a-schedule-close`

## Equipment sheet

- Map id: `settings.equipment-sheet`
- How you get there: Settings > Equipment
- Reachable: Shipped
- Source: [settings/DetailSheets.tsx](../src/settings/DetailSheets.tsx)
- Test ids: `a-equipment-sheet` `a-equipment-close`

## Coach style sheet

- Map id: `account.coach-sheet`
- How you get there: Settings > Coach style
- Reachable: Shipped
- Source: [features/account/AccountScreens.tsx](../src/features/account/AccountScreens.tsx)
- Test ids: `a-coach-close`

## Body details sheet

- Map id: `account.body-sheet`
- How you get there: Settings > Body details
- Reachable: Shipped
- Source: [features/account/AccountScreens.tsx](../src/features/account/AccountScreens.tsx)
- Test ids: `a-edit-body-sheet` `a-body-close` `a-edit-body-save` `a-edit-body-report` `a-edit-body-units-status` `a-edit-body-measurements-status` `a-edit-body-notice` `a-edit-body-units` `a-edit-body-height` `a-edit-body-weight` `a-edit-body-clear`

## Injuries sheet

- Map id: `account.injury-sheet`
- How you get there: Settings > Work around
- Reachable: Shipped
- Source: [features/account/AccountScreens.tsx](../src/features/account/AccountScreens.tsx)
- Test ids: `a-injury-close`

## Email and password

- Map id: `account.security`
- How you get there: Settings > Sign-in & security > Email and password
- Reachable: Shipped
- Source: [features/credentials/account-security/AccountSecurityScreen.tsx](../src/features/credentials/account-security/AccountSecurityScreen.tsx), [features/credentials/index.ts](../src/features/credentials/index.ts)
- Test ids: `screen-account-security` `a-security-title` `a-security-email` `a-security-change-email` `a-security-change-password` `a-security-unconfirmed` `a-security-email-status` `a-security-stuck`
- Note: The Settings row opens it only for email-and-password accounts whose password or email the server lets them change.

## Change password

- Map id: `account.change-password`
- How you get there: Email and password > Change password
- Reachable: Shipped
- Source: [features/credentials/change-password/ChangePasswordScreen.tsx](../src/features/credentials/change-password/ChangePasswordScreen.tsx)
- Test ids: `screen-change-password` `a-password-title` `a-password-notice` `a-password-current` `a-password-new` `a-password-confirm` `a-password-hint` `a-password-submit`

## Password changed

- Map id: `account.password-changed`
- How you get there: Change password, after it succeeds
- Reachable: Shipped
- Source: [features/credentials/change-password/ChangePasswordScreen.tsx](../src/features/credentials/change-password/ChangePasswordScreen.tsx)
- Test ids: `screen-password-changed` `a-password-title` `a-password-done`

## Password change unconfirmed

- Map id: `account.password-unconfirmed`
- How you get there: Change password, when the answer is lost
- Reachable: Shipped
- Source: [features/credentials/change-password/ChangePasswordScreen.tsx](../src/features/credentials/change-password/ChangePasswordScreen.tsx)
- Test ids: `screen-password-unconfirmed` `a-password-title` `a-password-notice` `a-password-check`

## Change email

- Map id: `account.change-email`
- How you get there: Email and password > Change email
- Reachable: Switch: server offers email change
- Source: [features/credentials/change-email/ChangeEmailScreen.tsx](../src/features/credentials/change-email/ChangeEmailScreen.tsx)
- Test ids: `screen-change-email` `a-email-change-title` `a-email-change-notice` `a-email-change-address` `a-email-change-password` `a-email-change-send`

## Change email: enter the code

- Map id: `account.email-code`
- How you get there: Change email > Email me a code
- Reachable: Switch: server offers email change
- Source: [features/credentials/change-email/ChangeEmailScreen.tsx](../src/features/credentials/change-email/ChangeEmailScreen.tsx)
- Test ids: `screen-change-email-code` `a-email-change-title` `a-email-change-notice` `a-email-change-code` `a-email-change-confirm` `a-email-change-resend`

## Email changed

- Map id: `account.email-changed`
- How you get there: Enter the code, after it succeeds
- Reachable: Switch: server offers email change
- Source: [features/credentials/change-email/ChangeEmailScreen.tsx](../src/features/credentials/change-email/ChangeEmailScreen.tsx)
- Test ids: `screen-email-changed` `a-email-change-title` `a-email-change-devices` `a-email-change-done`

## Email change unconfirmed

- Map id: `account.email-unconfirmed`
- How you get there: Enter the code, when the answer is lost
- Reachable: Switch: server offers email change
- Source: [features/credentials/change-email/ChangeEmailScreen.tsx](../src/features/credentials/change-email/ChangeEmailScreen.tsx)
- Test ids: `screen-email-unconfirmed` `a-email-change-title` `a-email-change-notice` `a-email-change-check`
