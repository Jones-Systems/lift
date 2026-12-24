<!-- Generated from surfaces.json by render.cjs. Edit surfaces.json, then run: node ui-map/render.cjs -->

# Settings, account and form access

Settings, its sheets, the Account screen it still opens for three rows, and Form access.

All screens: [screens.md](screens.md). About this map: [README](README.md).

## Watch out for

- Several ids appear on both Settings and Account; `screen-settings` or `screen-account` says where you are.
- Settings asks before signing out; the Account screen does not.
- Only the email-and-password sign-in row can be tapped. No row opens health.

## Settings

- Map id: `settings.main`
- How you get there: Today > the account button, top of screen
- Reachable: Shipped
- Source: [settings/SettingsScreen.tsx](../src/settings/SettingsScreen.tsx)
- States: loading settings; settings error; mode known; mode unknown; mode pending; preference write notice; session actions; other devices signed out; reminders on, off or not available; notifications turned off for Form
- Test ids: `screen-settings` `a-settings-title` `a-settings-identity` `a-row-name` `a-row-age` `a-row-body` `a-row-experience` `a-row-goals` `a-row-injury` `a-row-plans` `a-row-schedule` `a-row-equipment` `a-row-coach` `a-row-cues` `a-unit-load` `a-unit-load-*` `a-unit-height` `a-unit-height-*` `a-reminders` `a-reminders-footnote` `a-reminders-times` `a-reminders-denied` `a-reminders-open-settings` `a-reminders-unknown` `a-reminders-retry` `a-row-privacy` `a-row-body-assessment` `a-row-access` `a-revoke-others` `a-revoke-all` `a-sign-out` `a-deletion-status` `a-back` `a-row-deletion` `a-mode-*` `a-row-sign-in-emailPassword`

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
- Test ids: `screen-settings-privacy` `a-privacy-title` `a-voice-status` `a-body-*` `a-body-status` `a-deletion-status` `a-form-check-privacy`
- Note: The body data rows are never pressable: the app supplies no handler for them. Drawn only in a build with `FORM_SITE_URL` set, which BUILD.md asks of a release.

## Community and feature-request rows

- Map id: `settings.community-rows`
- How you get there: Nothing: the app supplies no community or feature-request screen
- Reachable: Nobody can reach it
- Source: [settings/SettingsScreen.tsx](../src/settings/SettingsScreen.tsx)
- States: absent in the shipped app
- Test ids: `a-row-community` `a-row-feature-requests`

## Account

- Map id: `account.main`
- How you get there: Settings > Body details, Injuries or Coach style
- Reachable: Shipped
- Source: [features/account/AccountScreens.tsx](../src/features/account/AccountScreens.tsx), [features/shell/FormAccountApp.tsx](../src/features/shell/FormAccountApp.tsx)
- States: rows; banner; signing out
- Test ids: `screen-account` `a-account-title` `a-row-plans` `a-row-coach` `a-row-cues` `a-row-body` `a-row-injury` `a-row-body-assessment` `a-row-access` `a-delete-status` `a-sign-out` `a-back`
- Note: Its back button says "Today" but returns to Settings. Its Sign out button signs out without asking first.

## Form access

- Map id: `account.access`
- How you get there: Settings > Form access; Account > Form access; With the membership switch on: Settings > Redeem a code
- Reachable: Shipped
- Source: [features/account/AccountScreens.tsx](../src/features/account/AccountScreens.tsx), [features/shell/FormAccountApp.tsx](../src/features/shell/FormAccountApp.tsx)
- States: active; redeem; redeeming; error
- Test ids: `screen-access` `a-access-title` `a-access-active` `a-access-error` `a-code-field` `a-redeem` `a-see-memberships` `a-row-promo`
- Note: With the membership switch on, Settings > Form access opens the membership screen instead. The back button says "Account" even when it was opened from Settings.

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

## Schedule sheet

- Map id: `settings.schedule-sheet`
- How you get there: Settings > Schedule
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
- How you get there: Account > Coach style
- Reachable: Shipped
- Source: [features/account/AccountScreens.tsx](../src/features/account/AccountScreens.tsx)
- Test ids: `a-coach-close`

## Body details sheet

- Map id: `account.body-sheet`
- How you get there: Account > Body details
- Reachable: Shipped
- Source: [features/account/AccountScreens.tsx](../src/features/account/AccountScreens.tsx)
- Test ids: `a-edit-body-sheet` `a-body-close` `a-edit-body-save` `a-edit-body-report` `a-edit-body-units-status` `a-edit-body-measurements-status` `a-edit-body-notice` `a-edit-body-units` `a-edit-body-height` `a-edit-body-weight` `a-edit-body-clear`

## Injuries sheet

- Map id: `account.injury-sheet`
- How you get there: Account > Injuries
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
