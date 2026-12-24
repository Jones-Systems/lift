<!-- Generated from surfaces.json by render.cjs. Edit surfaces.json, then run: node ui-map/render.cjs -->

# Membership

The membership screen exists only in an iPhone build with a complete sandbox membership configuration.

All screens: [screens.md](screens.md). About this map: [README](README.md).

## Watch out for

- "See membership options" appears on Form access only with the switch on and purchases set up on the server.

## StoreKit binding

- Map id: `membership.storekit`
- How you get there: Used by the membership screen
- Reachable: Switch: build switch `EXPO_PUBLIC_FORM_MEMBERSHIP` set to a complete sandbox configuration (iPhone only)
- Source: [native/storeKit.types.ts](../src/native/storeKit.types.ts)
- States: pending; cancelled; unavailable

## See membership options on Form access

- Map id: `membership.see-options`
- How you get there: Form access (Settings > Redeem a code, or Account > Form access)
- Reachable: Switch: build switch `EXPO_PUBLIC_FORM_MEMBERSHIP` set to a complete sandbox configuration (iPhone only)
- Source: [features/account/AccountScreens.tsx](../src/features/account/AccountScreens.tsx), [features/shell/FormAccountApp.tsx](../src/features/shell/FormAccountApp.tsx)
- Test ids: `a-see-memberships`
- Note: Also needs the server to report purchases as set up, and no access already active.

## Membership screen

- Map id: `membership.screen`
- How you get there: Settings > Form access; Form access > See membership options
- Reachable: Switch: build switch `EXPO_PUBLIC_FORM_MEMBERSHIP` set to a complete sandbox configuration (iPhone only)
- Source: [membership/MembershipView.tsx](../src/membership/MembershipView.tsx), [membership/MembershipHost.tsx](../src/membership/MembershipHost.tsx), [membership/index.ts](../src/membership/index.ts)
- States: unavailable; plans; active
- Test ids: `screen-membership` `membership-title` `membership-active` `membership-status` `membership-price` `membership-purchase` `membership-check` `membership-restore` `membership-manage` `membership-terms` `membership-privacy`
