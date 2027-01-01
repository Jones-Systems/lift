# Sign-in buttons

These pictures show the sign-in buttons in the web preview of the prototype. In the phone app, use each company's own control:
`ASAuthorizationAppleIDButton`, `GIDSignInButton` and the Facebook SDK's `FBLoginButton`.

| Files | Where they come from |
| --- | --- |
| `apple-*.png` | Made by Apple's own button service, `appleid.cdn-apple.com/appleid/button`, with "Continue with Apple" and round ends. Unchanged. |
| `google-*.png` | Google's "G" from its downloadable button files, and the words, font, colors and spacing from its published branding rules at `developers.google.com/identity/branding-guidelines`, which allow "Continue with Google". Scaled evenly. |
| `facebook-*.png` | Meta publishes no picture of this button. The white logo is the drawing in Meta's `facebook-ios-sdk` (`_FBLogo.swift`). The blue (#1877F2) and the words follow `developers.facebook.com/docs/facebook-login/userexperience`. |

The names and logos belong to Apple, Google and Meta. They are used here only to offer signing in with them. Logo drawing:
Copyright (c) Meta Platforms, Inc. and affiliates. All rights reserved. Used under that SDK's license, for use with Facebook's services.
