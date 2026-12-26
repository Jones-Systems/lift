<!-- Generated from surfaces.json by render.cjs. Edit surfaces.json, then run: node ui-map/render.cjs -->

# Apple Health

The Apple Health screen and its sync, only in a build with the Apple Health switch on.

All screens: [screens.md](screens.md). About this map: [README](README.md).

## Watch out for

- A release build leaves the phone module out and the packaged server does not mount `/v1/health/*`, so the switch alone connects nothing.

## Apple Health

- Map id: `health.screen`
- How you get there: Settings > Apple Health
- Reachable: Switch: `EXPO_PUBLIC_FORM_APPLE_HEALTH=1`; connecting also needs the HealthKit module in the build and `/v1/health/*` on the server, which a release build and the packaged server leave out
- Source: [health/HealthScreen.tsx](../src/health/HealthScreen.tsx), [health/connection.ts](../src/health/connection.ts), [features/shell/FormAccountApp.tsx](../src/features/shell/FormAccountApp.tsx)
- States: loading; unavailable; server off; load failed; ready to connect; connecting; connected; syncing; disconnecting; disconnect unconfirmed; data left on the phone
- Test ids: `screen-health` `health-title` `health-connect` `health-connect-problem` `health-disconnected` `health-leftover` `health-clear` `health-unavailable` `health-server-off` `health-load-failed` `health-reload` `health-sync` `health-sync-problem` `health-types-failed` `health-elsewhere` `health-nothing` `health-last-sync` `health-agree` `health-keep-reading` `health-automatic` `health-zone` `health-type-*` `health-access-help` `health-disconnect` `health-disconnect-unconfirmed` `health-disconnect-retry` `a-row-health`

## Disconnect Apple Health sheet

- Map id: `health.disconnect-sheet`
- How you get there: Apple Health > Disconnect
- Reachable: Switch: `EXPO_PUBLIC_FORM_APPLE_HEALTH=1`; connecting also needs the HealthKit module in the build and `/v1/health/*` on the server, which a release build and the packaged server leave out
- Source: [health/HealthScreen.tsx](../src/health/HealthScreen.tsx)
- Test ids: `health-disconnect-sheet` `health-disconnect-confirm` `health-disconnect-cancel`

## Apple Health sync on opening Form

- Map id: `health.auto-sync`
- How you get there: Automatic when Form opens or returns to the front, on a connected phone
- Reachable: Switch: `EXPO_PUBLIC_FORM_APPLE_HEALTH=1`; connecting also needs the HealthKit module in the build and `/v1/health/*` on the server, which a release build and the packaged server leave out
- Source: [health/index.tsx](../src/health/index.tsx), [App.tsx](../App.tsx)
- States: draws nothing

## HealthKit native binding

- Map id: `wearables.healthkit`
- How you get there: Used by the Apple Health screen and its sync
- Reachable: Switch: `EXPO_PUBLIC_FORM_APPLE_HEALTH=1`; connecting also needs the HealthKit module in the build and `/v1/health/*` on the server, which a release build and the packaged server leave out
- Source: [native/healthKit.types.ts](../src/native/healthKit.types.ts)
- States: available; unavailable_device; restricted
