<!-- Generated from surfaces.json by render.cjs. Edit surfaces.json, then run: node ui-map/render.cjs -->

# Wearables and health import

Health import code with no screen: the app supplies no `health` renderer and Settings has no row for it.

All screens: [screens.md](screens.md). About this map: [README](README.md).

## Health import and purge (headless)

- Map id: `wearables.lane`
- How you get there: none (route needs `renderHealth`)
- Reachable: Nobody can reach it
- Source: [wearables/index.ts](../src/wearables/index.ts), [features/shell/FormAccountApp.tsx](../src/features/shell/FormAccountApp.tsx)
- States: no screen

## HealthKit native binding

- Map id: `wearables.healthkit`
- How you get there: none
- Reachable: Nobody can reach it
- Source: [native/healthKit.types.ts](../src/native/healthKit.types.ts)
- States: available; unavailable_device; restricted
