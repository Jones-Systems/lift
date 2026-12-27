<!-- Generated from surfaces.json by render.cjs. Edit surfaces.json, then run: node ui-map/render.cjs -->

# Form Check (movement review)

Reviews a lift from a video, a live camera or a sample set, and keeps the checks a person saves. It is part of the shipped setup; real video and live checks need the iPhone vision module.

All screens: [screens.md](screens.md). About this map: [README](README.md).

## Check form button and saved-check badges

- Map id: `movement.entry`
- How you get there: Active workout, under a movement; Session detail, under a movement
- Reachable: Shipped
- Source: [features/movement/FormCheckEntry.tsx](../src/features/movement/FormCheckEntry.tsx)
- States: default; neutral Saved check badge under its movement; one notice by the workout title for newer checks without a matching movement or set; conflicting saved checks have no badge and offer Try again
- Test ids: `a-form-check` `a-session-form-check-*`

## Movement capabilities section

- Map id: `movement.capabilities`
- How you get there: Tab Progress, below the stats
- Reachable: Shipped
- Source: [features/movement/MovementCapabilitiesSection.tsx](../src/features/movement/MovementCapabilitiesSection.tsx)
- States: three dated checks and count for each lift, with Show older checks when more are loaded; recorded setup changed; stale after a failed refresh; a lift or check newer than this app; conflicting checks hidden until a clean refresh, with Try again; newly unreadable checks hidden and Delete confirmation closed even when another check is malformed or duplicated, or history fails to refresh
- Test ids: `movement-capabilities` `movement-capabilities-start` `movement-capabilities-empty` `movement-capabilities-error` `movement-recent-*` `movement-show-older-*` `movement-capabilities-stale` `movement-capabilities-newer`
- Note: Not shown while Progress itself is loading or has failed.

## Check form: setup

- Map id: `movement.setup`
- How you get there: Workout or session detail > Check form; Progress > Movement capabilities > start a check
- Reachable: Shipped
- Source: [features/movement/MovementCaptureFlow.tsx](../src/features/movement/MovementCaptureFlow.tsx)
- States: ready; unavailable (sample set only); notice
- Test ids: `movement-flow` `movement-close` `movement-setup` `movement-mode` `movement-exercise-*` `movement-plate` `movement-plate-custom` `movement-unavailable` `movement-unavailable-notice` `movement-sample` `movement-choose-video` `movement-clip-unavailable` `movement-open-live` `movement-live-unavailable` `movement-notice`
- Note: Real video and live checks need the iPhone vision module; without it only a sample set is offered.

## Check form: mark the plate

- Map id: `movement.anchor`
- How you get there: Setup > choose a video
- Reachable: Shipped
- Source: [features/movement/MovementCaptureFlow.tsx](../src/features/movement/MovementCaptureFlow.tsx)
- Test ids: `movement-anchor` `movement-anchor-status` `movement-anchor-target` `movement-anchor-reticle` `movement-analyze`
- Note: Real video and live checks need the iPhone vision module; without it only a sample set is offered.

## Check form: analyzing

- Map id: `movement.analyzing`
- How you get there: Mark the plate > analyze
- Reachable: Shipped
- Source: [features/movement/MovementCaptureFlow.tsx](../src/features/movement/MovementCaptureFlow.tsx)
- Test ids: `movement-analyzing` `movement-progress` `movement-progress-text` `movement-cancel`

## Check form: live camera

- Map id: `movement.live`
- How you get there: Setup > live check
- Reachable: Shipped
- Source: [features/movement/MovementCaptureFlow.tsx](../src/features/movement/MovementCaptureFlow.tsx)
- States: camera ready; camera running with thermal and processing frame-rate facts; camera interrupted
- Test ids: `movement-live` `movement-camera` `movement-live-anchor` `movement-live-start` `movement-live-stop` `movement-live-record` `movement-hud` `movement-hud-phase` `movement-hud-thermal` `movement-hud-fps`
- Note: Real video and live checks need the iPhone vision module; without it only a sample set is offered.

## Check form: review

- Map id: `movement.review`
- How you get there: After analyzing an imported or recorded live clip, after a summary-only live check or from the sample set
- Reachable: Shipped
- Source: [features/movement/MovementReviewView.tsx](../src/features/movement/MovementReviewView.tsx), [features/movement/MovementCaptureFlow.tsx](../src/features/movement/MovementCaptureFlow.tsx)
- States: unscored, with one lift title; built-in sample with a save restriction and no count field; editable estimate from a clip, or manual count when no estimate is available or a live replay fails; confirmed count, with numbered rows after confirming a clip estimate unchanged; a specific visibility limit when observed; saving; a reused ID or a different result in the save reply shows a warning and no Delete action, even if another check with that ID loads; saved without a score; save failed, uncertain, or unavailable; deleted
- Test ids: `movement-review` `movement-review-title` `movement-badge-sample` `movement-review-summary` `movement-visibility` `movement-estimated-reps` `movement-confirmed-reps` `movement-rep-count` `movement-confirm-reps` `movement-rep-list` `movement-save-prompt` `movement-save-unsupported` `movement-saved` `movement-save-blocked` `movement-save` `movement-save-unknown` `movement-save-failed` `movement-retake` `movement-deleted`

## Saved form check

- Map id: `movement.saved-review`
- How you get there: A saved-check badge on a workout or session movement; Progress > Movement capabilities > a recent or revealed older check
- Reachable: Shipped
- Source: [features/movement/MovementCaptureFlow.tsx](../src/features/movement/MovementCaptureFlow.tsx)
- States: lift and date, with the linked workout exercise name when available; confirmed count on a versioned unscored check when provided; delete action
- Test ids: `movement-saved-review` `movement-close`

## Delete saved check confirmation

- Map id: `movement.delete-confirm`
- How you get there: Saved form check > Delete; Check form: review > Delete, once saved
- Reachable: Shipped
- Source: [features/movement/MovementReviewView.tsx](../src/features/movement/MovementReviewView.tsx)
- States: default; confirmation withdrawn if a refresh finds conflicting or unreadable checks; only the verified check can be deleted after a clean refresh
- Test ids: `movement-delete` `movement-delete-confirm` `movement-delete-confirm-action` `movement-delete-failed`
