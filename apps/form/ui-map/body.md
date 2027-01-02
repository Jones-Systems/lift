<!-- Generated from surfaces.json by render.cjs. Edit surfaces.json, then run: node ui-map/render.cjs -->

# Body assessment and Body Scan

Measurements typed by hand stay in memory and are cleared on leaving. Body Scan (the phone's camera, hands-free) exists only in a build with the guided photos switch on.

All screens: [screens.md](screens.md). About this map: [README](README.md).

## Watch out for

- While the app is inactive `body-covered` replaces the page, or lies over an open Body Scan visit.
- Page ids start with `body-`, `photo-` or `scan-`, not `screen-`.
- Body Scan takes the front view only (`SCAN_VIEWS` in `src/body/capture/limits.ts`), so `photo-retake-side` does not show.

## Body assessment: overview

- Map id: `body.flow`
- How you get there: Today > Body assessment; Settings > Body assessment
- Reachable: Shipped
- Source: [body/BodyFlow.tsx](../src/body/BodyFlow.tsx), [body/session.ts](../src/body/session.ts)
- States: overview; saved scan; covered; cleared notice
- Test ids: `body-covered` `body-close` `body-cleared` `body-title` `body-overview` `body-continue` `body-unavailable-*` `body-limits` `body-choice-*` `body-purpose` `body-purpose-continue` `body-session-only` `body-protocol` `body-protocol-enter` `body-view` `body-check-*` `body-measure` `body-measure-commit` `body-draft-error` `body-construct-*` `body-side-*` `body-value` `body-value-input` `body-unit` `body-by-*` `body-tool-*` `body-remove` `body-added-*` `body-results` `body-done` `body-result-*` `body-ratio-*` `body-ephemeral` `body-choices` `body-privacy-*` `body-limits-page` `a-back` `body-guided-photos` `body-photo-status`

## Body entry rows

- Map id: `body.entry-rows`
- How you get there: Today; Settings
- Reachable: Shipped
- Source: [features/training/TrainingSlot.tsx](../src/features/training/TrainingSlot.tsx), [settings/SettingsScreen.tsx](../src/settings/SettingsScreen.tsx), [features/account/AccountScreens.tsx](../src/features/account/AccountScreens.tsx)
- States: present when a Body renderer exists
- Test ids: `a-entry-body` `a-row-body-assessment` `a-row-body-assessment`

## Body capability table

- Map id: `body.capabilities`
- How you get there: Read by overview, purpose, choices and Settings > Privacy & data
- Reachable: Shipped
- Source: [body/capabilities.ts](../src/body/capabilities.ts)
- States: manual entry, camera capture and estimates: built, not verified; anatomical assessment: unsupported; keeping lengths and photos: not set up
- Test ids: `a-body-*` `a-body-status`

## Body privacy rows in Settings

- Map id: `body.privacy-summary`
- How you get there: Settings > Privacy & data
- Reachable: Shipped
- Source: [settings/SettingsScreen.tsx](../src/settings/SettingsScreen.tsx)
- States: ready rows; loading; error; unavailable status line
- Test ids: `a-body-*` `a-body-status`

## Body assessment: what it is for

- Map id: `body.purpose`
- How you get there: Overview > Continue
- Reachable: Shipped
- Source: [body/BodyFlow.tsx](../src/body/BodyFlow.tsx)
- Test ids: `body-purpose`

## Body assessment: photo setup checklist

- Map id: `body.protocol`
- How you get there: Purpose > Continue
- Reachable: Shipped
- Source: [body/BodyFlow.tsx](../src/body/BodyFlow.tsx)
- Test ids: `body-protocol` `body-view-front` `body-view-side`

## Body assessment: enter a measurement

- Map id: `body.measure`
- How you get there: Photo setup > enter measurements
- Reachable: Shipped
- Source: [body/BodyFlow.tsx](../src/body/BodyFlow.tsx)
- Test ids: `body-measure`

## Body assessment: results

- Map id: `body.results`
- How you get there: Enter a measurement > see results
- Reachable: Shipped
- Source: [body/BodyFlow.tsx](../src/body/BodyFlow.tsx)
- Test ids: `body-results`

## Body assessment: what it can’t do

- Map id: `body.limits`
- How you get there: Overview > limits link
- Reachable: Shipped
- Source: [body/BodyFlow.tsx](../src/body/BodyFlow.tsx)
- Test ids: `body-limits-page`

## Body data choices (read-only)

- Map id: `body.choices`
- How you get there: Settings > Privacy & data > About these choices
- Reachable: Shipped
- Source: [body/BodyFlow.tsx](../src/body/BodyFlow.tsx), [settings/SettingsScreen.tsx](../src/settings/SettingsScreen.tsx)
- Test ids: `body-choices`
- Note: Shows each choice and why it is off. Close returns to Privacy & data.

## Body Scan: consent

- Map id: `photo.consent`
- How you get there: Body assessment overview > Body Scan; Today > Before your first workout > Start Body Scan
- Reachable: Switch: build switch `EXPO_PUBLIC_FORM_GUIDED_PHOTOS=1` (iPhone only)
- Source: [body/GuidedPhoto.tsx](../src/body/GuidedPhoto.tsx), [body/GuidedPhotoSession.tsx](../src/body/GuidedPhotoSession.tsx)
- States: default; height filled in from the profile; retake, with the choices and height kept; Back or Cancel returns to the entry point
- Test ids: `photo-consent` `photo-choice-photos` `photo-choice-derived` `photo-height-unit` `photo-height` `photo-height-clear`

## Body Scan: camera permission

- Map id: `photo.permission`
- How you get there: Consent > Continue, when camera access is not yet granted
- Reachable: Switch: build switch `EXPO_PUBLIC_FORM_GUIDED_PHOTOS=1` (iPhone only)
- Source: [body/GuidedPhoto.tsx](../src/body/GuidedPhoto.tsx)
- Test ids: `photo-permission`

## Body Scan: working and releasing photos

- Map id: `photo.busy`
- How you get there: Shown between steps
- Reachable: Switch: build switch `EXPO_PUBLIC_FORM_GUIDED_PHOTOS=1` (iPhone only)
- Source: [body/GuidedPhoto.tsx](../src/body/GuidedPhoto.tsx)
- States: busy; releasing photos

## Body Scan: live camera and spoken steps

- Map id: `photo.live`
- How you get there: After consent and permission; Check your photo > Retake photo
- Reachable: Switch: build switch `EXPO_PUBLIC_FORM_GUIDED_PHOTOS=1` (iPhone only)
- Source: [body/GuidedPhoto.tsx](../src/body/GuidedPhoto.tsx), [body/GuidedPhotoLive.tsx](../src/body/GuidedPhotoLive.tsx), [body/capture/ScanOutline.tsx](../src/body/capture/ScanOutline.tsx)
- States: set up the phone; live checks not working; instruction; countdown; timer offered; enough to finish; retake
- Test ids: `photo-live` `photo-level` `photo-voice` `photo-running` `photo-step` `photo-prompt` `photo-count` `photo-shutter` `photo-timer` `photo-finish` `photo-keep`

## Body Scan: check the photo

- Map id: `photo.review`
- How you get there: After the last photo
- Reachable: Switch: build switch `EXPO_PUBLIC_FORM_GUIDED_PHOTOS=1` (iPhone only)
- Source: [body/GuidedPhoto.tsx](../src/body/GuidedPhoto.tsx)
- States: waiting for the preview; ready
- Test ids: `photo-review` `photo-next` `photo-retake-front` `photo-retake-side`

## Body Scan: result

- Map id: `scan.result`
- How you get there: Check your photo > Use these photos
- Reachable: Switch: build switch `EXPO_PUBLIC_FORM_GUIDED_PHOTOS=1` (iPhone only)
- Source: [body/ScanResult.tsx](../src/body/ScanResult.tsx)
- States: default; hip to ankle only, with arm span marked Not measured and no Save option after timer or manual capture
- Test ids: `scan-result` `scan-save` `scan-saved` `scan-save-failed` `scan-done` `scan-retake` `scan-range-*` `scan-length-*`

## Body Scan: could not measure

- Map id: `scan.abstain`
- How you get there: Check your photo > Use these photos, when it cannot measure them
- Reachable: Switch: build switch `EXPO_PUBLIC_FORM_GUIDED_PHOTOS=1` (iPhone only)
- Source: [body/ScanResult.tsx](../src/body/ScanResult.tsx)
- Test ids: `scan-abstain` `scan-guidance` `scan-retake` `scan-done`

## Saved Body Scan and delete confirmation

- Map id: `body.saved-scan`
- How you get there: Body assessment overview, once a scan is saved
- Reachable: Switch: build switch `EXPO_PUBLIC_FORM_GUIDED_PHOTOS=1` (iPhone only)
- Source: [body/BodyFlow.tsx](../src/body/BodyFlow.tsx)
- States: default; could not check (Try again)
- Test ids: `body-saved-scan` `body-saved-scan-error` `body-saved-scan-delete` `body-saved-scan-delete-confirm` `body-saved-scan-keep` `body-saved-scan-delete-failed` `body-saved-scan-retry` `body-saved-scan-height`
