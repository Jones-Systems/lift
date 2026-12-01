# Membership

Area id: `membership`. Mounted in the shipped app: **no (the Form access screen only offers a code field)**. Evidence: **unverified (nothing renders)**.
Schema `lift-ui-surface-map/v0` (see [README](README.md)); overall completeness is `partial`.

## Purpose

The membership lane holds the membership controller, the family-seat controller and consumers, and a StoreKit native binding. At this revision there is **no membership screen**: the shell route `membership` renders only when a caller supplies `renderMembership`, Settings shows a membership row only when given an opener, and the Form access screen shows **See membership options** only when the host passes `onMemberships`. `App.tsx` supplies none of these.

## Entry points

- Shell route `membership`: needs `renderMembership` (not supplied).
- Settings `openMembership`: set by the shell only when `renderMembership` exists; no Settings row for it is present in `SettingsScreen.tsx`.
- Form access: `a-see-memberships` needs both configured purchases and an `onMemberships` callback ([settings and account](settings-account.md)).
- Settings **Form access** row shows an entitlement summary as its detail text; that is the only membership information on screen.

## States and subviews

| State or subview | How it is reached | What is observable |
| --- | --- | --- |
| Membership screen | No entry. | None. |
| Form access: code redemption | Form access screen. | Documented in [settings and account](settings-account.md); this is the only access flow a user can reach. |
| Purchase results | No entry. | StoreKit delivery types include pending, cancelled and unavailable results; no UI maps them. |

## Stable selectors

| testID | What it identifies | Anchor |
| --- | --- | --- |
| `a-see-memberships` | See membership options (not present in the shipped app) | `apps/form/src/features/account/AccountScreens.tsx:297` |
| `a-redeem` | Redeem a Form access code (the reachable access path) | `apps/form/src/features/account/AccountScreens.tsx:292` |

### Accessibility names

_None recorded beyond the visible text of each control._

## Shared components and consumers

- `MembershipController`, `createMembershipConsumer`, `FamilyMembershipController`, `FamilyMembershipConsumer` in `membership/`.
- StoreKit: `native/storeKit.ts`, `storeKit.types.ts`, `storeKitDelivery.ts`; native module `apps/form/modules/form-storekit`.
- Consumers: none render; the shell and Settings reference only the slot callbacks.

## Source anchors

- `apps/form/src/membership/index.ts:1` MembershipController: controller
- `apps/form/src/membership/membershipConsumer.ts:47` createMembershipConsumer: consumer without UI
- `apps/form/src/native/storeKit.types.ts:33` purchase results: StoreKit result statuses
- `apps/form/src/features/shell/FormAccountApp.tsx:819` membership route: renders only with a renderer
- `apps/form/src/features/account/AccountScreens.tsx:297` See membership options: gated by onMemberships
- `apps/form/modules/form-storekit/ios/FormStoreKitModule.swift:4` FormStoreKit native module: iOS source

## Gotchas

- There is no membership screen to automate. The shipped access surface is the code field on `screen-access`.
- Do not infer a purchase flow from the StoreKit module; it has no screen and its availability is not exercised in the app.
- Billing, signing and store configuration are outside this map and outside the task that produced it.

## Evidence status

Nothing renders, so nothing was driven. All entries `unverified`.
