<!-- Generated from surfaces.json by render.cjs. Edit surfaces.json, then run: node ui-map/render.cjs -->

# Membership

iPhone shows Membership for server-approved Form Plus previews or a complete sandbox membership configuration.

All screens: [screens.md](screens.md). About this map: [README](README.md).

## Watch out for

- The preview never opens the App Store. Only a confirmed preview grant activates Plus after Skip.
- Use a fresh synthetic account approved by the test server to repeat the first visit. The renderer exercises this journey in tests/renderer/screen-routes.test.tsx.

## StoreKit binding

- Map id: `membership.storekit`
- How you get there: Used by the membership screen
- Reachable: Switch: build switch `EXPO_PUBLIC_FORM_MEMBERSHIP` set to a complete sandbox configuration (iPhone only)
- Source: [native/storeKit.types.ts](../src/native/storeKit.types.ts)
- States: pending; cancelled; unavailable

## See membership options on Form access

- Map id: `membership.see-options`
- How you get there: Form access (Settings > Redeem a code)
- Reachable: Switch: iPhone with server preview approval or a complete sandbox configuration in `EXPO_PUBLIC_FORM_MEMBERSHIP`
- Source: [features/account/AccountScreens.tsx](../src/features/account/AccountScreens.tsx), [features/shell/FormAccountApp.tsx](../src/features/shell/FormAccountApp.tsx)
- Test ids: `a-see-memberships`
- Note: Preview accounts can revisit payment with active access. Other accounts need purchases set up on the server and no active access.

## Membership screen

- Map id: `membership.screen`
- How you get there: Before setup if plans require Plus, otherwise after setup or sign-in for an approved account that has not skipped payment; Settings > Form access; Form access > See membership options
- Reachable: Switch: iPhone with server preview approval or a complete sandbox configuration in `EXPO_PUBLIC_FORM_MEMBERSHIP`
- Source: [membership/MembershipView.tsx](../src/membership/MembershipView.tsx), [membership/MembershipHost.tsx](../src/membership/MembershipHost.tsx), [membership/index.ts](../src/membership/index.ts)
- States: unavailable; plans; Form Plus; Payment; checking access; retry Skip; active
- Test ids: `screen-membership` `membership-title` `membership-continue` `membership-payment` `membership-skip` `membership-active` `membership-status` `membership-price` `membership-purchase` `membership-check` `membership-restore` `membership-manage` `membership-terms` `membership-privacy`
- Note: Choose Continue on Form Plus, then Skip on Payment. Confirmed access returns to the previous screen. A failed check stays on Payment and offers a retry.
