# Form photo capability boundary

This local Expo iOS module is Body Scan's camera. It streams the rear camera, checks the person's position live, takes a
burst when Form asks, speaks instructions, and measures landmarks with Vision on the phone. JavaScript decides when to
do each of those; the screens, the guide and the estimator live in `../../src/body/`. Without the module (web, Expo Go,
older builds) Body Scan stays unavailable and manual entry is unchanged.

**Nothing here has run on a real iPhone yet.** What was checked, and how, is under [Evidence](#evidence).

## Files

| File | What it owns |
| --- | --- |
| `FormPhotoLeaseEngine.swift` | One visit: its lease, limits, held photos, consented analysis and release |
| `FormPhotoFrames.swift` | Everything between a camera frame and a held burst: crop, size, intrinsics, depth, live checks. Takes supplied frames, so it runs in tests |
| `FormPhotoSource.swift` | The real camera, its light, and LiDAR depth where the phone has it |
| `FormPhotoSyntheticFeed.swift` | A labelled stick figure for the Simulator. Compiled out of every device build |
| `FormPhotoVision.swift` | Vision's person and 2D pose requests, cropping and scaling |
| `FormPhotoMotion.swift` | Pitch and roll from gravity |
| `FormPhotoVoice.swift` | Spoken instructions |
| `FormPhotoLiveView.swift` | The camera view, and keeping the screen on |
| `FormPhotoGuidance.swift` | Permission, previews and the analysis consent registry |

## Lease and release

- Every call names the exact lease, account, body generation, sign-in and purpose choices. Anything else is refused.
- Photos are opaque handles. Bytes, paths and image metadata never cross to JavaScript.
- The camera stays open for at most 5 minutes while no photo is held. The first photo replaces that with 3 minutes for
  the rest of the visit. Retakes and later rounds never extend it. JavaScript keeps the same two limits; a test compares them.
- A burst that cannot fill in 15 seconds ends the visit. All held frames together may use 96 MiB. A scan holds twenty
  frames of 1024 × 1024 (two rounds of ten), about 30 MiB. Sixty fit.
- Photos are released when the result exists, and on cancel, expiry, background, sign-in change and unmount.
- A frame read for an earlier burst or an earlier view can never answer a newer one.
- The source calls no file-write, Photos-library, upload or logging API; a test scans for them. Release is not forensic
  erasure, and these limits are intentions, not proven wall-clock bounds: starting or stopping the camera can block.
- Position checks are numbers for guidance. Landmarks for measuring are read again, only after the person has seen the
  photos and agreed. One handle covers every frame of a view, so the consent names exactly what is measured.
- `cancel` answers `released` or `unknown`. Unknown keeps the original identity and is never retried automatically.
- The module never asks for camera permission by itself. `permissionRetirement` reports whether iOS answered the original
  request; an unanswered one stays `unknown`.

## What a scan takes

The front view only, in two rounds of ten frames, with a step away in between. Three settings in
`../../src/body/capture/` decide this:

| Setting | Now | Why |
| --- | --- | --- |
| `SCAN_VIEWS` in `limits.ts` | `front` | The side view added nothing to either length. Add `side` to bring it back; everything follows |
| `GUIDE.stands` in `guide.ts` | 2 | Arm error went from 4.6 to 3.6 cm with a second round, and to 3.4 cm with a third |
| `NEAR_DISTANCE_M` in `framing.ts` | 2.8 m | Arm error was 4.2 cm beyond this and 5.8 cm under 2 m. Form asks once for more room and never insists |

Those errors come from `design/body-scan-bench`: made-up people, not real ones.

## Camera

The rear wide camera at 1×, 4:3, at least 1920 × 1440, with stabilization off because it warps the picture and removes
lens data. Each frame carries intrinsics, pitch and roll. Phones with LiDAR use the LiDAR depth camera, which is the same
wide lens, and add the distance to each landmark as `jointDepthM`. Any problem setting depth up falls back to the plain
camera.

The front camera is not offered. The estimator, the saved record and the server accept only `rear_wide`. The front camera
would let the person watch the screen, but nobody has measured its error here. The voice, the light and very large text do
that job instead.

### Framing

Each frame is cropped to a square around the person, with nose to ankle filling 0.58 of its height, just over the
estimator's smallest accepted body. A crop does not change perspective, only what Vision sees around the person.

Measured against motion capture on COMFI, 16 people: the spread of torso ÷ leg error was 6.2–6.3% for tight 3:4 crops,
4.9% for wide 3:4, 4.4% for the whole frame and 4.0–4.9% for squares. The ranges overlap, so this says "do not crop
tightly", not "this square is best". The average error depends on the framing, so any correction must be fitted with this one.

If `SCAN_LIMITS.minBodySpan` changes, change `PhotoFraming.bodyShare` too. A test keeps it above that limit.

### Frame size

Frames are analysed at up to 1024 px and never enlarged. On the same recordings, image heights above about 500 px changed
torso ÷ leg by under 0.25%, so more pixels would only cost memory.

### Dark photos

Vision often misses a point, or doubts it, on dark skin and in dim rooms. When a needed point is missing or scores under
0.40, or nobody can be framed, the same frame is read once more from a copy with its shadows lifted
(`CIHighlightShadowAdjust`, amount 1, radius 20). The second reading is used only if it is surer. This holds for live checks
and for measuring. The copy is only read: it is never held, shown or saved. A second person is never read away.

On the bench's made-up people this cut "no result" from 21% to 15%, and from 36% to 24% for the three darkest skin tones.
Through this module, 45 of its hardest photos went from 10 usable to 22, and none of the 75 tried got worse. The gap
between skin tones is smaller, not closed, and nobody has tested it on real people.

A second reading takes longer: 22 ms a frame instead of 16 on a Mac. No iPhone has been timed.

## Sound and light

The voice switch says it plays in silent mode, so speech uses playback audio. Other audio gets quieter while Form speaks
and returns afterwards. With VoiceOver on, VoiceOver speaks the steps instead. With the voice off, the light beside the
camera blinks: once per count, twice when a photo is taken, three times at the end.

## Simulator

The Simulator has no camera, so Body Scan is unavailable there. To check screens, launch the app with
`SIMCTL_CHILD_FORM_SYNTHETIC_BODY_FEED=1 xcrun simctl launch <device> <bundle>`. `arms_down` and `tilted` show two
problems instead of `1`. The figure says "SYNTHETIC FIGURE · NOT A CAMERA", results are marked as samples and cannot be
saved, and the file is inside `#if targetEnvironment(simulator)`.

## Evidence

| Checked | How |
| --- | --- |
| Crop, size, intrinsics, depth lookup, dark photos, burst and late-frame rules | `tests/main.swift`, run on macOS by `src/body/capture/__tests__/native.test.cjs` with made-up frames |
| Vision, crop and live checks on real people | The same source on COMFI video: 18 people, two fixed cameras, 950 checks. Private; not in this repository |
| Guide, limits, consent and release | `src/body/capture/__tests__`, `tests/renderer/guided-photo.test.tsx`, `tests/renderer/body/guided-photo-*.test.tsx` |
| Screens | Simulator with the stick figure |

On that video, with arms down as filmed, the position checks failed only for the arms and for people too small in the
720 px picture. The weakest landmark scored 0.65–0.73, so live guidance never waits for a score of 0.80. Standing still
moved the body by up to 1.9% of nose-to-ankle height in 0.8 s; the guide allows 3%, and 6% for arms.

Not proved without an iPhone: camera start time, burst speed, heat and memory; whether 3 m of voice, light and text is
enough to follow; the light's strength; LiDAR alignment; and every timing in `guide.ts`.
