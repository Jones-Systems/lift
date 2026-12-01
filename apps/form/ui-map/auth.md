# Sign-in and account creation

Area id: `auth`. Mounted in the shipped app: **yes (signed-out phase of the shipped app)**. Evidence: **verified for the entry and email screens on web with the API unreachable; everything else unverified**.
Schema `lift-ui-surface-map/v0` (see [README](README.md)); overall completeness is `partial`.

## Purpose

`AuthFlow` is the only signed-out UI. It owns four screens: the sign-in hub, email sign-in or account creation, and the two phone screens. Which provider buttons appear is decided at runtime from the server capability document plus the identity ports the runtime supplies.

## Entry points

- Signed-out phase of the shell: no stored session, a 401 after restore, or after sign-out (see [shell](shell-navigation.md)).
- Web: open `/` with no session. This is the only authentication surface reachable without a backend, and it shows the "could not reach" state.
- Native: launch the app signed out (hosted simulator build; see the README).
- E2E: the `sign-in` Maestro helper drives `screen-sign-in` > email > submit; its synthetic account uses the reserved `synthetic.invalid` domain (credentials are in the journeys file, not in this map).

## States and subviews

| State or subview | How it is reached | What is observable |
| --- | --- | --- |
| Capabilities not loaded | The capability fetch failed (offline, API down). | `a-signin-error` notice with the network copy and **Try again**; `a-signin-pending`; only **Continue with email**. **Observed on web.** |
| Providers pending | Capabilities loaded but no provider (Apple, Google, phone) is usable. | `a-signin-pending` notice and a single primary **Continue with email** (`a-signin-email`). |
| Providers available | At least one of Apple, Google, phone is configured on the server and has a port. | Outlined buttons for each available provider and a plain **Use email instead** link (`a-signin-email-link`). |
| Entry notice | Arrived signed-out after a 401 or similar. | `a-signin-notice` info notice, shown on entry. |
| Provider pending / error | A provider tap is in flight, or it failed (a user cancel is silent). | Button label becomes "Waiting for Apple…" or "Waiting for Google…"; a failure shows `a-signin-error`. |
| Email: sign in | Tap **Continue with email**. | `screen-email` with email and password fields and **Sign in**. |
| Email: create account | Tap `a-email-mode`; **only offered when the server reports email registration as `allowlist`**. | Adds `a-name-field` and `a-password-hint`; submit reads **Create account**; password needs 12 or more characters. |
| Email: invalid credentials | 401 on submit. | `a-email-error` notice and the password field in its error state. |
| Phone: number | Tap **Continue with phone number**; only when phone is configured and a port exists. | `screen-phone-number`; **Text me a code** is disabled until the input parses as a number. |
| Phone: code | After a challenge is issued. | `screen-phone-code` with `a-otp-field`, a resend countdown (`a-resend`) and a back control labelled "Back to Phone". |

## Actions and observable outcomes

| Action | Control | Observable outcome |
| --- | --- | --- |
| Continue with email | `a-signin-email` or `a-signin-email-link` | Navigates to `screen-email`. |
| Sign in | `a-email-submit` | Signs in; on success the shell loads the account and the phase leaves signed-out. |
| Create or switch mode | `a-email-mode` | Toggles between sign-in and create; clears the error. Absent unless registration is `allowlist`. |
| Continue with Apple, Google, phone | `a-signin-apple`, `a-signin-google`, `a-signin-phone` | Starts the provider flow or the phone screens. |
| Text me a code, resend, verify | `a-phone-submit`, `a-resend`, the code field | Issues a challenge, resends after the countdown, signs in on a valid code. |
| Try again (offline) | **Try again** inside `a-signin-error` | Re-fetches capabilities. |
| Back | `a-back` (labels "Back to Sign in", "Back to Phone") | Returns to the previous auth screen and invalidates any in-flight attempt. |

## Stable selectors

`TextAnswer` fields add `-input` and `-error` suffixes to their testID (for example `a-email-field-input`, `a-password-field-input`, `a-email-field-error`); those derived ids are produced in `shared/ui.tsx`.

| testID | What it identifies | Anchor |
| --- | --- | --- |
| `screen-sign-in` | Sign-in hub | `apps/form/src/features/auth/AuthFlow.tsx:82` |
| `a-signin-title` | Hub heading "Step onto the mat." | `apps/form/src/features/auth/AuthFlow.tsx:84` |
| `a-signin-notice` | Entry notice | `apps/form/src/features/auth/AuthFlow.tsx:90` |
| `a-signin-error` | Provider failure **and** the offline notice (same id for both) | `apps/form/src/features/auth/AuthFlow.tsx:91` |
| `a-signin-pending` | Providers-pending notice | `apps/form/src/features/auth/AuthFlow.tsx:96` |
| `a-signin-email` | Primary **Continue with email** (providers pending) | `apps/form/src/features/auth/AuthFlow.tsx:98` |
| `a-signin-apple` | Continue with Apple | `apps/form/src/features/auth/AuthFlow.tsx:102` |
| `a-signin-google` | Continue with Google (never offered by `FormRuntime`) | `apps/form/src/features/auth/AuthFlow.tsx:106` |
| `a-signin-phone` | Continue with phone number | `apps/form/src/features/auth/AuthFlow.tsx:110` |
| `a-signin-email-link` | **Use email instead** link (when providers are available) | `apps/form/src/features/auth/AuthFlow.tsx:115` |
| `screen-email` | Email screen | `apps/form/src/features/auth/AuthFlow.tsx:153` |
| `a-email-title` | Email heading (sign in or create) | `apps/form/src/features/auth/AuthFlow.tsx:155` |
| `a-name-field` | First name field (create mode only) | `apps/form/src/features/auth/AuthFlow.tsx:161` |
| `a-email-field` | Email field wrapper | `apps/form/src/features/auth/AuthFlow.tsx:164` |
| `a-email-field-input` | Email text input (derived from `a-email-field`) | `apps/form/src/features/auth/AuthFlow.tsx:164` |
| `a-password-field` | Password field wrapper | `apps/form/src/features/auth/AuthFlow.tsx:166` |
| `a-password-field-input` | Password text input (derived from `a-password-field`) | `apps/form/src/features/auth/AuthFlow.tsx:166` |
| `a-password-hint` | Length hint (create mode only) | `apps/form/src/features/auth/AuthFlow.tsx:171` |
| `a-email-error` | Email or password error notice | `apps/form/src/features/auth/AuthFlow.tsx:159` |
| `a-email-submit` | Sign in or Create account button | `apps/form/src/features/auth/AuthFlow.tsx:174` |
| `a-email-mode` | Switch between sign in and create (allowlist registration only) | `apps/form/src/features/auth/AuthFlow.tsx:177` |
| `screen-phone-number` | Phone number screen | `apps/form/src/features/auth/AuthFlow.tsx:233` |
| `a-phone-title` | Phone heading (both phone screens) | `apps/form/src/features/auth/AuthFlow.tsx:235` |
| `a-phone-error` | Phone error notice | `apps/form/src/features/auth/AuthFlow.tsx:239` |
| `a-phone-field` | Mobile number field wrapper | `apps/form/src/features/auth/AuthFlow.tsx:240` |
| `a-phone-submit` | Text me a code | `apps/form/src/features/auth/AuthFlow.tsx:245` |
| `screen-phone-code` | Code entry screen | `apps/form/src/features/auth/AuthFlow.tsx:256` |
| `a-otp-field` | One-time code field | `apps/form/src/features/auth/AuthFlow.tsx:264` |
| `a-resend` | Resend code | `apps/form/src/features/auth/AuthFlow.tsx:271` |
| `a-back` | Back control | `apps/form/src/features/shared/ui.tsx:52` |
| `a-wordmark` | Wordmark in the hub nav | `apps/form/src/features/shared/ui.tsx:64` |
| `a-open-mat-art` | Illustration under the hub heading | `apps/form/src/features/shared/ui.tsx:92` |

### Accessibility names

| Accessible name or label | Control | Anchor |
| --- | --- | --- |
| `Continue with email` | Primary button when providers are pending | `apps/form/src/features/auth/AuthFlow.tsx:98` |
| `Continue with Apple` | Provider button | `apps/form/src/features/auth/AuthFlow.tsx:102` |
| `Continue with Google` | Provider button | `apps/form/src/features/auth/AuthFlow.tsx:106` |
| `Continue with phone number` | Provider button | `apps/form/src/features/auth/AuthFlow.tsx:110` |
| `Use email instead` | Plain link | `apps/form/src/features/auth/AuthFlow.tsx:115` |
| `Sign in` | Email submit label (create mode: Create account) | `apps/form/src/features/auth/AuthFlow.tsx:85` |
| `Show password` | Password reveal toggle (label becomes Hide password) | `apps/form/src/features/auth/AuthFlow.tsx:170` |
| `Text me a code` | Phone submit | `apps/form/src/features/auth/AuthFlow.tsx:245` |
| `Back to ` | Back control; label `Back to Sign in` on the email and phone screens | `apps/form/src/features/shared/ui.tsx:45` |

## Shared components and consumers

- `Screen`, `Nav`, `Notice`, `TextAnswer`, `PrimaryAction`, `OutlineAction`, `PlainAction`, `Stack`, `Art`, `Wordmark` from `shared/ui.tsx` ([shared components](shared-components.md)).
- `createAuthSession` and the identity ports come from the runtime, not this folder. `FormRuntime` supplies Apple and phone ports and **no** Google port.
- Consumers of `AuthFlow`: only `FormAccountApp` (the signed-out phase).

## Source anchors

- `apps/form/src/features/auth/AuthFlow.tsx:20` AuthFlow: router between the four screens
- `apps/form/src/features/auth/AuthFlow.tsx:41` provider availability: capabilities plus ports
- `apps/form/src/features/auth/AuthFlow.tsx:66` SignInScreen: hub and its states
- `apps/form/src/features/auth/AuthFlow.tsx:124` EmailScreen: sign-in and create
- `apps/form/src/features/auth/AuthFlow.tsx:135` registration gate: controls `a-email-mode`
- `apps/form/src/features/auth/AuthFlow.tsx:202` PhoneScreen: number and code
- `apps/form/src/FormRuntime.tsx:137` identity ports: Apple and phone only

## Gotchas

- `a-signin-error` is used for two different notices (offline and provider failure). Match on text, not on the id alone.
- `a-email-mode` is absent on a server that does not report `registration: allowlist`. It was absent in the web run; a missing id there is a capability result, not a regression.
- `a-signin-google` can never appear in the shipped app because the runtime passes no Google port, even if the server enables Google.
- Phone input accepts ten U.S. digits (becomes +1…), or a leading `+` with 8 to 15 digits; anything else keeps **Text me a code** disabled.
- The password minimum is 12 characters in create mode and 1 in sign-in mode.
- The journeys file holds a synthetic password. Never copy it into docs, tests or fixtures here.

## Evidence status

Driven on web (export of the base revision, API unreachable, incognito preview tab, 2026-12-01): `/` rendered `screen-sign-in` with `a-wordmark`, `a-signin-title`, `a-open-mat-art`, `a-signin-error`, `a-signin-pending` and `a-signin-email`. The offline text read "Couldn’t reach Form. Check your connection, then try again." with a **Try again** action, followed by "Apple, Google and phone sign-in aren’t set up yet. Use your email for now." **Continue with email** opened `screen-email` (ids: `a-back`, `a-email-title`, `a-email-field(-input)`, `a-password-field(-input)`, `a-email-submit`, no `a-email-mode`); `a-back` (label "Back to Sign in") returned to `screen-sign-in`. Not driven: a successful sign-in, invalid credentials, create mode, Apple, Google, phone, the entry notice. Those stay `unverified`.
