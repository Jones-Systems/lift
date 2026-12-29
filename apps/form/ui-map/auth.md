<!-- Generated from surfaces.json by render.cjs. Edit surfaces.json, then run: node ui-map/render.cjs -->

# Sign-in and account creation

`AuthFlow` is the signed-out screens. Which buttons appear depends on what the server says it offers.

All screens: [screens.md](screens.md). About this map: [README](README.md).

## Watch out for

- The agreement sentence and policy links appear only in a build with a site address.

## Sign-in hub

- Map id: `auth.sign-in`
- How you get there: Automatic when signed out
- Reachable: Shipped
- Source: [features/auth/AuthFlow.tsx](../src/features/auth/AuthFlow.tsx)
- States: offline (capabilities not loaded); providers pending; providers available; entry notice; provider pending; provider error
- Test ids: `screen-sign-in` `a-signin-title` `a-signin-notice` `a-signin-error` `a-signin-pending` `a-signin-email` `a-signin-apple` `a-signin-google` `a-signin-facebook` `a-signin-phone` `a-signin-email-link` `a-closure-status`
- Note: “Check an account deletion request” (`a-closure-status`) shows only when the server offers account deletion.

## Continue with Apple, Google and Facebook

- Map id: `auth.social-buttons`
- How you get there: Sign-in screen
- Reachable: Switch: server offers Apple, Google or Facebook sign-in (Google and Facebook also need their iPhone module set up in the build)
- Source: [features/auth/NativeSignInButtons.tsx](../src/features/auth/NativeSignInButtons.tsx)
- Test ids: `a-signin-apple` `a-signin-google` `a-signin-facebook`

## Email sign-in and account creation

- Map id: `auth.email`
- How you get there: Sign-in screen > Continue with email
- Reachable: Shipped
- Source: [features/auth/AuthFlow.tsx](../src/features/auth/AuthFlow.tsx)
- States: sign-in; create (open or invited); invalid credentials; busy; email code and resend; email sign-up unavailable
- Test ids: `screen-email` `a-email-title` `a-name-field` `a-email-field` `a-email-field-input` `a-password-field` `a-password-field-input` `a-password-hint` `a-signup-notice` `a-signup-code` `a-signup-code-input` `a-signup-resend` `a-email-error` `a-email-submit` `a-email-mode` `a-back` `a-forgot-password` `a-email-notice`
- Note: The "create account" link appears only when the server allows allowlisted registration.

## Phone number

- Map id: `auth.phone-number`
- How you get there: Sign-in screen > Continue with phone number
- Reachable: Switch: server offers phone sign-in
- Source: [features/auth/AuthFlow.tsx](../src/features/auth/AuthFlow.tsx)
- States: empty (submit disabled); valid number; busy; error
- Test ids: `screen-phone-number` `a-phone-title` `a-phone-error` `a-phone-field` `a-phone-submit`

## Phone code

- Map id: `auth.phone-code`
- How you get there: Phone number > Text me a code
- Reachable: Switch: server offers phone sign-in
- Source: [features/auth/AuthFlow.tsx](../src/features/auth/AuthFlow.tsx)
- States: countdown; resend available; ended (start over); error
- Test ids: `screen-phone-code` `a-otp-field` `a-resend` `a-phone-restart` `a-resend-countdown`

## Provider availability rule

- Map id: `auth.provider-availability`
- How you get there: Server capabilities plus runtime identity ports
- Reachable: Shipped
- Source: [features/auth/AuthFlow.tsx](../src/features/auth/AuthFlow.tsx), [FormRuntime.tsx](../src/FormRuntime.tsx)
- States: apple; google; facebook; phone

## Password reset: enter email

- Map id: `auth.reset-email`
- How you get there: Email sign-in > Forgot password?
- Reachable: Switch: server offers password reset
- Source: [features/auth/ForgotPasswordScreen.tsx](../src/features/auth/ForgotPasswordScreen.tsx)
- Test ids: `screen-reset-email` `a-reset-title` `a-reset-email-field` `a-reset-send` `a-reset-notice`

## Password reset: code and new password

- Map id: `auth.reset-code`
- How you get there: Enter email > Email me a code
- Reachable: Switch: server offers password reset
- Source: [features/auth/ForgotPasswordScreen.tsx](../src/features/auth/ForgotPasswordScreen.tsx)
- States: enter code; result unconfirmed
- Test ids: `screen-reset-code` `a-reset-title` `a-reset-code-field` `a-reset-password-field` `a-reset-hint` `a-reset-sign-in` `a-reset-submit` `a-reset-resend` `a-reset-countdown`

## Privacy, terms and help links

- Map id: `shared.policy-links`
- How you get there: Sign-in screen, the agreement sentence; Settings > Privacy & data > Policies and help
- Reachable: Shipped
- Source: [features/shared/policyLinks.tsx](../src/features/shared/policyLinks.tsx)
- Test ids: `a-signin-consent` `a-policy-error` `a-row-privacy-policy` `a-row-terms` `a-row-support` `a-signin-terms` `a-signin-privacy`
- Note: Drawn only in a build with `FORM_SITE_URL` set, which BUILD.md asks of a release. Each link opens the website outside the app.
