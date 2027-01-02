# Form movement vision

This local Expo iOS module analyzes lifts on the device with Apple Vision. It supports two modes:

- **Post-clip analysis.** The user picks a video with the system picker (`PHPickerViewController`, no photo-library permission). The module copies it into the app's temporary folder and analyzes it with `AVAssetReader`, using the track's `preferredTransform` to keep frames upright. It samples 30–60 fps on a serial background queue and runs `VNDetectHumanBodyPoseRequest` on each sampled frame. If the user tapped a plate, it also tracks the plate. Progress events are throttled, and the analysis can be cancelled.
- **Live tracking.** An `AVCaptureVideoDataOutput` stream (`alwaysDiscardsLateVideoFrames`) feeds one analysis frame at a time. A thermal governor sets the analysis rate: 30 fps nominal, 20 fair, 15 serious, 12 critical. The camera, preview and optional recording keep running at full rate. A native `CAShapeLayer` HUD on a 60 fps display link draws the skeleton (emerald in the target zone), a dashed target line, a dashed plumb line and a rolling eccentric/concentric bar-path ribbon.

## Data boundary

No video frame or image crosses the JavaScript bridge, and the module makes no network call. JavaScript receives compact JSON: joints normalized to the upright frame with a top-left origin, bar-path points (`tracked`, `interpolated` or `occluded`), angles, phases, reps and set summaries. Picked clips, preview JPEGs and optional live recordings live only in `tmp/FormMovementVision/<clipId>/`. They are deleted by `disposeClip`, on module teardown, and at the next launch. Nothing is uploaded or saved to the photo library.

## Same spots every time

`MovementPoseDetector` stays with one person from frame to frame. It leaves a frame empty rather than switch to a bystander, and chooses afresh only after a second without the lifter. While the app films a set, `CameraLevel` reads the phone's gravity sensor, and the clip result carries the picture's turn as `rollDeg` so the review can measure against true level. A picked video has no such reading, so `rollDeg` is null and the review leaves more room before calling depth or lean. The live screen's own target zone and plumb line don't use `rollDeg` yet.

In a busy gym the first person followed can be a bystander. With `followLifter: true`, a clip is read once, everybody in it is linked from frame to frame, and `LifterFollower` switches to somebody else only if they travel up and down at least twice as far as the person already followed. It is off by default and the app doesn't ask for it: it has not been tested on side-on films nobody had used while building it. Live tracking never uses it.

## Plate tracking and calibration

The user taps the near plate or sleeve. `PlateTracker` looks for the most circular contour around the tap. If none is found it falls back to a fixed region and marks the detection `roi_fallback`. It then follows the plate with `VNTrackObjectRequest` through a constant-velocity Kalman filter, which gates outliers and rejects jumps. Unseen frames are marked `occluded`. Gaps up to 0.5 s are interpolated in clip results; longer gaps stay occluded. `pixelsPerMeter`, and every metric value derived from it, exists only when the user explicitly confirmed the plate diameter *and* the rim came from a measured contour (`calibrated: true`). The TypeScript bridge enforces the same rule on every payload it receives.

## Kinematics

`LiveKinematicsEngine` is a deterministic streaming evaluator for `squat`, `hack_squat`, `rdl`, `deadlift`, `bench_press` and `overhead_press`. It follows the load: the plate when tracked, otherwise the relevant joint. A rep state machine produces eccentric and concentric timing. The engine also reports knee, hip, thigh, torso and elbow angles, horizontal bar drift and an `inTargetZone` flag (depth or lockout). Saved Body Scan ratios (`torsoToLeg`, `femurToTibia`) use the same cut points as the app's structural notes. They only raise or lower the expected torso lean and never relax a depth or lockout criterion.

## Bridge and evidence

The typed bridge is `../../src/native/movementVision.ts`, re-exported from `index.ts`. It is safe to import on web, in Expo Go and under Node; there it reports why the module is unavailable. `toLiftSetInput()` maps a clip result to the pose core's `LiftSetInput` (`../../src/pose/`) so `analyzeLiftSet` can review it. It drops occluded bar points as gaps and converts calibration to the plate's share of frame height. The accepted plate range (150–500 mm) is owned by the pose core's thresholds, and the native module enforces the same bounds. Its unit tests are in `../../src/native/__tests__/movementVision.test.cjs`. Live tracking reports `unsupported_on_simulator` in the Simulator, though all of its source still compiles there.

What has been checked: every Swift file passes `swiftc -typecheck` for both the iOS Simulator and device SDKs against a signature stub of `expo-modules-core` 57, and the kinematics engine was run on synthetic squat and deadlift sequences. Device execution, camera behavior, thermal behavior and Vision accuracy on real lifts have not been proven.
