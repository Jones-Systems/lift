# Signing in

One set for the whole app: Google, Apple, Facebook, and email with a password. First launch, sign-in, getting back in and settings
all use it. No screen draws its own sign-in button.

```tsx
<SignIn onDone={({ by, name, email }) => …} />            // the buttons, and the email fields behind the last one
<SignIn fresh onDone={…} />                               // email opens on making an account, as at the end of set-up
```

- `name` comes from Google, Apple or Facebook when they give one. Use it as a start: people confirm it and can change it. Ask only when it is missing.
- Inside the whole app take `SignIn` from `src/whole/SignIn.tsx`, which passes the app's colors. Elsewhere wrap it in `<SignInLook scheme="dark">` or pass `colors`.
- Without `ways` it is a preview: it waits a moment, hands back a made-up person, sends nothing, and says so. The real connections go in `ways`.
- To look at one moment: `&at=sign-in-set&state=waiting` (`failed`, `canceled`, `unavailable`, `email`, `wrong`, `new`, `forgot`, `sent`), and `&dark=1`.

## The companies' rules, as read on January 1, 2027

- **Google** (developers.google.com/identity/branding-guidelines): white fill, `#747775` outline of 1, `#1F1F1F` words in Google Sans Medium, the G unchanged on white, and at least as prominent as the others. The whole set uses Google Sans Medium so the four match.
- **Apple** (Human Interface Guidelines, Sign in with Apple): black or white only, words and logo the same color, words at 43% of the height, Apple's own logo at the button's full height, one of three titles. So the title never changes while it waits.
- **Facebook** (Meta's login and brand pages): the unchanged "f" logo at the left, on white or blue, "Continue with Facebook".

## Where the logos come from

- `assets/google-pill-light.png`: Google's downloadable sign-in assets, iOS, light, pill, no text, 4x. Shown with its outline out of sight.
- Apple's logo in `logos.tsx`: the shape Apple's own script draws (`appleid.auth.js`, logo-only button).
- Facebook's logo in `logos.tsx`: the shape in Meta's own Facebook SDK (`_FBLogo.swift`), in its blue. Copyright (c) Meta Platforms, Inc. and affiliates. All rights reserved. Used under the Facebook SDK license for apps that connect to Facebook.
- `assets/GoogleSans500.ttf`: Google Sans Medium 500 (SIL Open Font License, beside it), cut down to Latin letters.

Before release, someone who can accept Apple's and Meta's terms should download their logo packs and compare.
