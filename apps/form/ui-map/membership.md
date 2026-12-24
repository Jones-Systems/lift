<!-- Generated from surfaces.json by render.cjs. Edit surfaces.json, then run: node ui-map/render.cjs -->

# Membership

The membership screen exists only in an iPhone build with a complete sandbox membership configuration.

All screens: [screens.md](screens.md). About this map: [README](README.md).

## Watch out for

- "See membership options" on Form access never appears, even then.

## StoreKit binding

- Map id: `membership.storekit`
- How you get there: Used by the membership screen
- Reachable: Switch: build switch `EXPO_PUBLIC_FORM_MEMBERSHIP` set to a complete sandbox configuration (iPhone only)
- Source: [native/storeKit.types.ts](../src/native/storeKit.types.ts)
- States: pending; cancelled; unavailable

## See membership options on Form access

- Map id: `membership.see-options`
- How you get there: Nothing: the app never supplies the handler the link needs
- Reachable: Nobody can reach it
- Source: [features/account/AccountScreens.tsx](../src/features/account/AccountScreens.tsx)
- States: absent in the shipped app
- Test ids: `a-see-memberships`

## Membership screen

- Map id: `membership.screen`
- How you get there: Settings > Form access
- Reachable: Switch: build switch `EXPO_PUBLIC_FORM_MEMBERSHIP` set to a complete sandbox configuration (iPhone only)
- Source: [membership/MembershipView.tsx](../src/membership/MembershipView.tsx), [membership/MembershipHost.tsx](../src/membership/MembershipHost.tsx), [membership/index.ts](../src/membership/index.ts)
- States: unavailable; plans; active
- Test ids: `screen-membership` `membership-title` `membership-active` `membership-status` `membership-price` `membership-purchase` `membership-check` `membership-restore` `membership-manage` `membership-terms` `membership-privacy`
