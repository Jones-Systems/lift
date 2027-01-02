# Body Scan bench

Measures how well Body Scan reads a person's build. It takes photos of made-up people whose joints and lengths are known
exactly, runs Apple's pose reader on them, hands the points to the app's own estimator, and compares the answer with the
truth. The numbers are in [RESULTS.md](RESULTS.md).
See [Body types](BODY-TYPES.md) for a balanced stress test and paired candidate scoring, and [Several readings](SEVERAL.md) for
what repeat visits, moving arms and more arm positions add.
See [One check by the person](ANCHOR.md) for what typed height costs and what a tape check adds.
See [The whole LiDAR map](DEPTH.md) for what depth could add, and why today's wrist correction needs a real phone check.
See [Views](VIEWS.md) for why a second angle, a knee raise or a seated photo did not clear the bar.
See [Capture](CAPTURE.md) for what the camera and the live guide could do to get a better photo.
See [Second try](RETAKE.md) for taking a brighter photo only after a weak one, which passed on new people.

```sh
./run.sh <work folder>                       # original sets, camera only
./run.sh <work folder> --real                # also score recordings of real people
./run.sh <work folder> fresh-rounds          # depth follow-up on 500 other drawn people
./run.sh <work folder> --real fresh-rounds   # also simulate depth for the recordings
```

Use a work folder outside the repository. The first run downloads about 400 MB, draws about 3,300 photos and then takes about
10 minutes. `--real` downloads another 1 GB from a slow server, which can take an hour; it continues where it stopped. Later
runs reuse the photos and only score again, in a few seconds. It needs macOS, Xcode, Node 24 or newer and Python 3 with numpy;
`--real` also needs ffmpeg. Apple can change the pose reader in any macOS release, so small differences from RESULTS.md on
another version are expected.

Use a checkout with history. The original comparison reads the estimator at `8fd5de2c` and the depth follow-up
compares `5a32d031` with `fce47328` to isolate the wrist depth change. The follow-up draws 1,000 front photos and samples depth before discarding the meshes.
Each noise test repeats the estimates on the same photos. Keep the work folder private and remove the data after use.

| File | Does |
|---|---|
| `fetch.py` | Downloads the public data and checks it against known hashes |
| `people.py` | Turns body surveys into joint lengths; splits people into development and held out |
| `mhr.py`, `bodies.py` | Shapes a 3D body to those lengths and poses it |
| `scans.py` | Clothes, room, light, phone position and pose for each photo |
| `vision.swift` | Draws the photo and reads it with Vision, cropped the way the app crops it |
| `estimate.mjs` | Runs `apps/form/src/body/scan/bodyScan.ts` on what Vision found |
| `score.py`, `real.py` | Compare with the truth and print the tables |
| `surface.py` | Projects the visible surface of a drawn person at the points Vision found |
| `draw_capture.py`, `score_capture.py` | Redraw a photo with one thing about the capture changed, and compare it with the original |
| `retake.py` | Draws new people, takes a brighter second photo after a weak one, and prints pass or fail |
| `capture_geometry.py` | Moves the phone or the arms around points already read, without drawing |
| `followup.py` | Compares the previous and current estimators on matched people, with and without simulated depth |
| `anchor_natural.py`, `anchor.py`, `anchor_sitting.py` | Draw ordinary people; score typed-height error, one check by the person, and sitting height |
| `depth*.py`, `hip_outline.py` | Simulate an iPhone's distance map and score what it adds; see [DEPTH.md](DEPTH.md) |
| `several_*.py` | Repeat visits, moving arms and joint fits; see [SEVERAL.md](SEVERAL.md) |

## When one arm cannot be read

After preparing the work folder with the data and Vision executable, use a new output directory outside the checkout.

```sh
python3 draw_arms.py "$work" "$work/arms"
node estimate.mjs "$work/arms" "$work/arms/results.jsonl" --rescue
```

The first 40 development bodies each get one front photo per condition with the same clothes, scene and phone.
The target arm alternates sides every two bodies. It hangs down, bends at the elbow, sits behind a screen or
has the mesh cut at the elbow. These are stress tests for missing points and invented joints. The cuts are
artificial and the screen can obscure more than the arm. Score hip to ankle using thigh plus shin. The reference
skeleton is intact, so never score arm accuracy or substitute perfect joints on these drawings. Check separately
for any returned arm span or ratios. A leg-only reading counts as a result and supplies no ratios.

## People

- **Sizes** come from [ANSUR II](https://www.openlab.psu.edu/ansur2/), 6,068 US Army adults measured by hand. Men and women
  count equally here. The survey has no joint centres, so each joint height is the average of several landmarks near that
  joint. The three arm lengths are scaled so that the body's fingertip-to-fingertip length is that person's measured span.
- **Bodies** are the [MHR](https://github.com/facebookresearch/MHR) model (Apache 2.0), stretched to those lengths and
  widened to that person's breadths and depths.
- **Survey split.** A hash of sex and survey number separates the original development pool from the pool for new tests.
  The original `held*` sets became development data after the first study. For `fresh-rounds`, `scans.choose` excluded
  every person used in those sets, including repeat visits and wall poses, then drew 250 men and 250 women without
  replacement (seed 262512). That test has now been opened too.
- **Real people** are 17 adults from [COMFI](https://zenodo.org/records/18163808) (CC BY 4.0), filmed with motion-capture
  markers. One was left out because the recording holds two camera calibrations that disagree.

No photo, body, survey row or recording is in this repository. Do not add any.

## What the photos assume

| | |
|---|---|
| Phone | 24 or 26 mm lens, 1.6 to 3.2 m away, at hip height ± 9 cm, tilted ± 1.3° up or down and ± 1.0° sideways |
| Level reading | Off by ± 0.25° |
| Pose | Turned ± 4°, arms raised or dropped ± 4.5° and swept forward or back ± 6°, elbows and knees slightly bent |
| Clothes | Bare or fitted top or loose T-shirt; shorts, leggings or loose trousers; shoes half the time |
| Skin and hair | Seven skin tones, five hair colours, short to long |
| Room | Random walls, floor, furniture, light direction, colour, brightness and blur |
| Camera noise | **None.** The setting for it never changed a pixel. See the correction below |

`±` is one standard deviation. These are guesses about home use, not measurements of it.

**Correction, 2 January 2027.** This page used to say the photos had noise. They never did, so every drawn result dated before
then comes from pictures cleaner than a phone's. [CAPTURE.md](CAPTURE.md) says how we found out, and what noise does to the
results. Use a job's `grain` setting for noise that works.

## Rules for changing the estimator

1. Reserve new people before tuning. Exclude every previously used survey ID, including `fresh-rounds`, and choose
   a new seed. Changing only a seed can select the same people again.
2. Change one thing at a time on development data. For example, run `./run.sh <work> dev dev-more dev-rounds dev-days dev-wall`.
3. Compare *Variance explained*. It is the share of the difference between people of one height that the scan accounts for.
   At 0% the scan says no more than the height does.
4. Keep the change only if it also makes sense on real people. A constant that fits one drawn body is not evidence.
5. Freeze the estimator and score the reserved people once. Keep failures in the report.

## Data that was not used

MoVi, REHAB24-6 and BodyM allow only non-commercial use, BioCV reserves all rights, and OpenCap needs a login.
