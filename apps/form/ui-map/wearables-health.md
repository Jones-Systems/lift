# Wearables and health import

Area id: `wearables-health`. Mounted in the shipped app: **no**. Evidence: **unverified (nothing renders)**.
Schema `lift-ui-surface-map/v0` (see [README](README.md)); overall completeness is `partial`.

## Purpose

The wearables lane normalises and uploads health records and purges them on request, using a HealthKit native module. At this revision **no health screen exists**: the shell route `health` renders only when a caller supplies `renderHealth`, and `App.tsx` does not. No HealthKit permission prompt or settings row is reachable from the shipped UI.

## Entry points

- Shell route `health`: needs `renderHealth` (not supplied).
- Settings `openHealth`: set by the shell only when `renderHealth` exists; `SettingsScreen.tsx` has no row for it.
- Native: `apps/form/modules/form-health` (Swift) behind `native/healthKit.ts`.

## States and subviews

| State or subview | How it is reached | What is observable |
| --- | --- | --- |
| Health screen | No entry. | None. |
| Availability | Native query only. | `healthKit.types.ts` reports `available`, `unavailable_device` or `restricted`; no UI shows it. |

## Stable selectors

_No stable `testID` is set by any screen in this area._

### Accessibility names

_None recorded beyond the visible text of each control._

## Shared components and consumers

- `createHealthImport`, `normalizeNative`, `createHealthPurgeConsumer` in `wearables/`; `FormHealthNative` native contract.
- Native: `native/healthKit.ts`, `healthKit.query.ts`, `healthKit.types.ts`; module `apps/form/modules/form-health`.
- Consumers: none render.

## Source anchors

- `apps/form/src/wearables/index.ts:1` createHealthImport: importer
- `apps/form/src/wearables/index.ts:9` createHealthPurgeConsumer: purge consumer
- `apps/form/src/native/healthKit.types.ts:19` availability: available, unavailable_device, restricted
- `apps/form/src/features/shell/FormAccountApp.tsx:820` health route: renders only with a renderer
- `apps/form/modules/form-health/ios/FormHealthModule.swift:5` FormHealth native module: iOS source

## Gotchas

- There is no health permission screen or settings row to automate.
- The privacy page in Settings lists voice and body items only; it makes no health claim.
- HealthKit entitlements and signing are outside this map.

## Evidence status

Nothing renders, so nothing was driven. All entries `unverified`.
