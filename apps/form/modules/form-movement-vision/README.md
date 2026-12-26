# Form movement vision

This local Expo iOS module analyzes lifts on the device with Apple Vision. It supports two modes:

- **Post-clip analysis.** The user picks a video with the system picker (`PHPickerViewController`, no photo-library permission). The module copies it into the app's temporary folder and analyzes it with `AVAssetReader`, using the track's `preferredTransform` to keep frames upright. It samples 30–60 fps on a serial background queue and runs `VNDetectHumanBodyPoseRequest` on each sampled frame. If the user tapped a plate, it also tracks the plate. Progress events are throttled, and the analysis can be cancelled.
- **Live tracking.** An `AVCaptureVideoDataOutput` stream (`alwaysDiscardsLateVideoFrames`) feeds one analysis frame at a time. A thermal governor sets the analysis rate: 30 fps nominal, 20 fair, 15 serious, 12 critical. The camera, preview and optional recording keep running at full rate. A native `CAShapeLayer` HUD on a 60 fps display link draws the skeleton (emerald in the target zone), a dashed target line, a dashed plumb line and a rolling eccentric/concentric bar-path ribbon.

## Data boundary

No video frame or image crosses the JavaScript bridge, and the module makes no network call. JavaScript receives compact JSON: joints normalized to the upright frame with a top-left origin, bar-path points (`tracked`, `interpolated` or `occluded`), angles, phases, reps and set summaries. Picked clips, preview JPEGs and optional live recordings live only in `tmp/FormMovementVision/<clipId>/`. They are deleted by `disposeClip`, on module teardown, and at the next launch. Nothing is uploaded or saved to the photo library.

## Plate tracking and calibration

Tap the near plate or sleeve at the resting position. `PlateTracker` looks for a circular contour around the tap. If none is found it uses a fallback region and reports `roi_fallback`. A Kalman filter predicts where to search. The tracker compares brightness patterns inside a small circle with the last reliable view. It marks weak or ambiguous matches `occluded`. A tap on the wrong object can still track that object.

After losing sight of the plate, the tracker checks the original appearance. After more than 0.5 seconds it waits for a distinct match near the tap that stays in place for four consecutive frames. A changed view or a plate that never returns there can leave the path incomplete. In a live session the user can tap again. Recorded clips interpolate only short interior gaps with at most 0.5 seconds between measured endpoints. Longer gaps remain empty.

`pixelsPerMeter`, and every metric value derived from it, exists only when the user explicitly confirmed the plate diameter *and* the rim came from a measured contour (`calibrated: true`). The TypeScript bridge enforces the same rule on every payload it receives.

## Kinematics

`LiveKinematicsEngine` is a deterministic streaming evaluator for `squat`, `hack_squat`, `rdl`, `deadlift`, `bench_press` and `overhead_press`. It follows the plate when a bar path is in use and the relevant joint for joint-only lifts. In live analysis and recorded review, more than 0.5 seconds without a plate measurement discards any open bar-based rep. Counting resumes after the plate returns to rest. The count covers observed reps and may miss lifts during a gap. A rep state machine produces eccentric and concentric timing. The engine also reports knee, hip, thigh, torso and elbow angles, horizontal bar drift and an `inTargetZone` flag (depth or lockout). Saved Body Scan ratios (`torsoToLeg`, `femurToTibia`) use the same cut points as the app's structural notes. They only raise or lower the expected torso lean and never relax a depth or lockout criterion.

## Bridge and evidence

The typed bridge is `../../src/native/movementVision.ts`, re-exported from `index.ts`. It is safe to import on web, in Expo Go and under Node; there it reports why the module is unavailable. `toLiftSetInput()` maps a clip result to the pose core's `LiftSetInput` (`../../src/pose/`) so `analyzeLiftSet` can review it. It drops occluded bar points as gaps and converts calibration to the plate's share of frame height. The accepted plate range (150–500 mm) is owned by the pose core's thresholds, and the native module enforces the same bounds. Its unit tests are in `../../src/native/__tests__/movementVision.test.cjs`. Live tracking reports `unsupported_on_simulator` in the Simulator, though all of its source still compiles there.

What has been checked: every Swift file passes `swiftc -typecheck` for both the iOS Simulator and device SDKs against a signature stub of `expo-modules-core` 57, and the kinematics engine was run on synthetic squat and deadlift sequences. Device execution, camera behavior, thermal behavior and Vision accuracy on real lifts have not been proven.
