# Body Scan results

> **Correction, 2 January 2027:** the drawn photos behind these numbers had no camera noise, though the bench said they did.
> See [CAPTURE.md](CAPTURE.md).

## Depth follow-up, 25 December 2026

**Simulated depth cut two-round arm span error by 0.125 cm on new drawn people. A real phone benefit remains
unproved.** The leg estimates and every result without depth stayed the same. Body Scan remains off.
A later test on a more realistic simulated map [reversed the gain](DEPTH.md#what-the-shipped-app-does-with-each-map).

Before changing the estimator, we reran the original bench with 316 real frames. On the previous 253 successful
drawn scans, arm and leg RMS errors were 3.42 and 1.69 cm, with median misses of 2.50 and 1.24 cm. The leg share
explained rounded to 47% this time (46% in the original report). The real results reproduced to the precision below.
All of those people counted as development data for this follow-up.

### New people, opened once after tuning stopped

We reserved 500 different people before tuning and offered each two separate stands in the same session, one front
photo per stand. The main comparison uses the two-round flow and 2 cm of simulated depth noise. A single usable
stand still counts. Both versions returned results for the same 409 people after one round and 446 after two.
The table gives RMS error and median absolute error in cm for the estimate the app uses, after blending with height.
The comparison is paired against the estimator at `5a32d031`. Coverage is the share inside the app's unchanged 80% range.

| Rounds offered | Length | RMS before → after | Height alone | Median before → after | Explained before → after | Coverage before → after |
|---|---|---:|---:|---:|---:|---:|
| 1 | Arm span | 3.513 → 3.363 | 4.855 | 2.20 → 2.14 | 47.6% → 52.0% | 81.7% → 82.7% |
| 1 | Hip to ankle | 1.756 → 1.756 | 2.328 | 1.21 → 1.21 | 43.1% → 43.1% | 81.2% → 81.2% |
| **2** | **Arm span** | **3.188 → 3.063** | 4.834 | **1.97 → 1.93** | **56.5% → 59.9%** | **83.9% → 84.7%** |
| 2 | Hip to ankle | 1.773 → 1.773 | 2.331 | 1.25 → 1.25 | 42.1% → 42.1% | 82.7% → 82.7% |

Two-round raw arm error SD fell from 4.03 to 3.59 cm, while mean bias **rose** from +0.36 to +0.69 cm. Leg SD
remained 1.91 cm with +0.49 cm bias. The final estimates fell on the right side of the height average for 80.4% of
arms and 67.3% of legs. Both SD and both classification targets still fail. Coverage stayed within 70–90% and the
10.8% no-result rate after a second round meets the 15% limit. These stands do not measure repeatability across visits.

### How much the sensor assumption matters

| Input | Added noise SD | Arm RMS after | RMS reduction in cm (paired 95% interval) | Median miss | Coverage |
|---|---:|---:|---:|---:|---:|
| Drawn, two rounds | 0 cm | 3.046 | 0.142 (0.073 to 0.206) | 1.90 | 85.2% |
| Drawn, two rounds | 2 cm | 3.063 | 0.125 (0.060 to 0.188) | 1.93 | 84.7% |
| Drawn, two rounds | 5 cm | 3.117 | 0.071 (0.011 to 0.127) | 2.00 | 84.0% |
| COMFI, one round | 0 cm | 4.276 | 0.339 (−0.023 to 0.587) | 3.06 | 73.3% |
| COMFI, one round | 2 cm | 4.292 | 0.324 (−0.022 to 0.559) | 3.01 | 73.3% |
| COMFI, one round | 5 cm | 4.333 | 0.282 (−0.038 to 0.498) | 2.93 | 73.3% |

On the 15 real people with arms out, the camera-only result was 4.615 cm RMS, 2.87 cm median and 73.3% coverage.
Adding simulated depth with 2 cm noise raised variance explained from 11.9% to 23.8%, but the median **worsened**
to 3.01 cm (height alone 2.97 cm). Every real-data interval includes zero improvement. Leg RMS stayed 1.63 cm
standing still (17 people, 82% coverage) and 1.46 cm with arms out (15 people, 80% coverage).

- On drawn bodies, we projected the clothed mesh into a 192 × 256 depth image and took the median around each
  Vision point when at least five of nine rays hit. At 2 cm noise, 95.7% of two-round arm estimates used depth.
  The simulation omits background returns, registration errors and motion between exposures.
- [COMFI](https://zenodo.org/records/18163808) (Chalabi et al., v5, CC BY 4.0) has real images and motion capture.
  We reprojected Vision points to a level camera 3 m away. We approximated nose, wrist and ankle surfaces from the
  **same markers and height** used in the comparison. The span reference scales the shoulder-to-wrist chains and
  shoulder width to the group's height average. There is no independent tape span or LiDAR here.
- The two noise levels each use 20 draws of independent Gaussian error per point (seed 8549). The paired intervals
  resample people 5,000 times (seed 196) after averaging squared errors over noise per person. They describe sampling
  uncertainty under each simulation. They cannot account for a wrong sensor model.

### Decisions in order

We fit the one-off regressions on the original 478 successful development readings. Only the depth change survived.

1. **Segment proportions.** Use the forearm share of the whole arm chain and shin share of leg to predict residual
   error. Arm RMS rose from 3.251 to 3.293 cm on development and barely moved over two stands on the old test
   (3.067 to 3.066). The COMFI arm gain of 0.487 cm had a paired 95% interval of −0.219 to 1.170 cm. Leg RMS
   on the old test rose from 1.685 to 1.693 cm. Rejected.
2. **Wrist depth.** Nearer wrists look farther apart. Compare mean wrist depth with the midpoint of nose and
   mean ankle depth, allowing 2% of height for the surface offset. Apply 40% of the relative difference, capped
   at ±2.8% of arm length before blending. A 60% correction lost clear support at 5 cm noise on the old two-stand
   set. The 40% version reduced RMS there from 3.067 to 2.889 cm at 2 cm noise and to 2.941 at 5 cm. Kept as
   `bench-2026-12-25-depth1` when all five samples agree with the geometry and the corrected arm remains plausible.
   Otherwise use the original result. No raw depth is saved.
3. **Hip width.** Use apparent width to predict clothing-related hip error. Leg RMS moved from 1.747 to 1.733 cm
   in development, 1.685 to 1.693 on the old test and 1.627 to 1.651 on standing COMFI. Rejected.
4. **Reading-specific leg uncertainty.** Fit squared error against squared departure from the height average.
   Leg RMS rose from 1.747 to 1.780 cm in development, 1.685 to 1.750 on the old test and 1.627 to 1.666 on
   standing COMFI. Rejected. This was the second consecutive miss, so tuning stopped.

### Independent check of arm geometry

For ten additional people from [UL-RED](https://datacat.liverpool.ac.uk/2729/) (Reji, Paoletti, Fichera and D'Aout,
2024, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)), we used the first and last clean marker poses in
each single-repetition MiniSquat recording. Median absolute wrist displacement forward or back from its shoulder was
9.39 cm across 40 wrists. We projected the points onto a level front camera 3 m from the hip midpoint, facing square
to the hips and scaled exactly at that plane. Comparing the projected shoulder width plus both upper arms and
forearms to their 3D sum gave 3.14 cm RMS error over 20 poses and 3.01 cm after averaging each person's two errors.
This measures projection alone, before Vision or any app correction. It neither sets a lower bound nor validates
fingertip span. A paired phone and tape study is still needed.

See [README.md](README.md) to reproduce the depth tables. The rejected regressions and the UL-RED geometry check
were separate experiments. Use a different reserved group for any future tuning.

---

## Original camera-only study, 25 December 2026

The rest records the original comparison. “Held out” below refers to that study only.

**The scan now works and says something about a person that their height does not, but it misses the accuracy targets.**

- **Before:** no result for any of 240 made-up people. The score limit was higher than Apple's pose reader gave any of them.
- **Now:** a result for 79% after one round and 88% after two, on people kept out of tuning.
- **Arm span and hip-to-ankle length** each explain 46% of how people of one height differ. Against using the average for that
  height, the median arm miss falls from 3.2 to 2.5 cm and the median leg miss from 1.5 to 1.2 cm.
- **Real people (17):** the leg length holds up. The arm span has not been shown to beat the average.
- **Good enough for** drawing a figure closer to someone's build, with its range. **Not good enough for** form feedback or
  any claim of accuracy. No one has been scanned with an iPhone and measured with a tape.

`./run.sh <work folder> --real` prints these numbers and many more. See [README.md](README.md) for what the photos assume.

## Lengths, one round

Errors are root-mean-square misses in cm. *Explained* is the share of the difference between people of one height that the scan
accounts for; 0% would be no better than the average.

| People | Length | Scans | Scan error | Average for height | Average for height and sex | Explained | 80% range holds the truth |
|---|---|---:|---:|---:|---:|---:|---:|
| Development | Arm span | 478 | 3.25 | 4.58 | 4.53 | 50% | 81% |
| Development | Hip to ankle | 478 | 1.75 | 2.37 | 2.13 | 46% | 81% |
| **Held out** | **Arm span** | 253 | **3.42** | 4.64 | 4.68 | **46%** | **83%** |
| **Held out** | **Hip to ankle** | 253 | **1.69** | 2.31 | 2.08 | **46%** | **84%** |
| Real, standing still | Hip to ankle | 17 | 1.63 | 2.06 | | 38% (7 to 60%) | 82% |
| Real, arms out | Hip to ankle | 15 | 1.46 | 2.02 | | 47% (14 to 67%) | 80% |
| Real, arms out | Arm span | 15 | 4.62 | 4.92 | | 12% (−32 to 48%) | 73% |

In brackets: the middle 80% of what other groups that small could show. The real people were looked at during tuning, so they
are a second opinion and not a held-out test.

## Before and after

The old estimator refused every scan, so the middle column gives it checks as loose as the new ones. Held-out people.

| | Old | Old, looser checks | New |
|---|---:|---:|---:|
| No result, one round | 100% | 30% | 21% |
| Torso ÷ leg, explained | none | 24% | 46% |
| Arm span ÷ height, explained | none | 39% | 41% |
| Lengths in cm | none | none | yes |

Explained is on the 84 scans that both could read, after removing each one's constant offset.

## Against the targets in the [spec](../body-scan/SPEC.md)

Held-out people. The targets were set before these results and have not been moved.

| Target | Arm span | Hip to ankle |
|---|---|---|
| Error of one reading (SD): 2.5 and 1.5 cm | **Miss:** 4.9, or 3.4 with three rounds | **Miss:** 1.8, or 1.6 with three rounds |
| Right side of average: 85% and 80% | **Miss:** 75% | **Miss:** 70% |
| Two scans on one day (SD): 1.5 and 1.0 cm | **Miss:** 3.8 | Pass: 0.7 |
| Average offset: 1.0 and 0.5 cm | Pass: +0.52 | **Miss,** just: +0.55 |
| 80% range holds 70 to 90% | Pass: 83% | Pass: 84% |
| No result after one extra round: 15% at most | Pass: 12% | Pass: 12% |

## Withheld

| Output | Why |
|---|---|
| Thigh ÷ shin | Explains −4%, worse than the average. The estimator returns the average, 1.04, for everyone |
| Upper arm ÷ forearm | Explains −8%. Still sent, because the saved format needs it. Do not show or use it |
| Shoulder ÷ hip | Explains 24% of made-up people, but was worse than the average on real people. Do not show or use it |
| Inside leg | Not measured: no point marks the crotch. Left out |
| "High" confidence | Landmark scores do not predict the error above 0.40. Confidence is always "medium" |

## What Apple's points mean

How far each point sits above the joint centre, in cm, with the SD between people:

| | Shoulder | Elbow | Wrist | Hip | Knee | Ankle |
|---|---|---|---|---|---|---|
| Front, held out | 0.0 ± 0.6 | +1.5 ± 0.3 | +1.0 ± 0.4 | +5.0 ± 1.4 | +3.5 ± 1.5 | +2.0 ± 1.1 |
| Side, held out | +0.2 ± 2.1 | | | +1.0 ± 3.1 | +3.5 ± 1.8 | +2.6 ± 1.0 |
| Front, real, arms out | −3.2 ± 1.3 | +3.1 ± 1.7 | −0.6 ± 2.2 | +1.9 ± 1.4 | +1.2 ± 1.3 | +1.0 ± 1.2 |

| Average ratio in Apple's own points | Held out, front | Held out, side | Front and side | Real, front |
|---|---|---|---|---|
| `m`, torso ÷ leg | 0.545 (0.50 to 0.60) | 0.59 (0.52 to 0.66) | 0.57 | 0.58 still, 0.61 arms out |
| `a`, wrist span ÷ nose to ankle | 0.92 (0.87 to 0.97) | | | 0.93 arms out |

**`m` is not settled.** Drawn and real shoulders and hips sit differently, and the two disagree by about 10%. Do not set a
torso ÷ leg cut or reference from it. The leg length is safer: one constant fits drawn people, and real ones to within 0.6 cm.

The estimator applies no offset for single points, because these come from one drawn body and do not match real people. It uses
one constant per length, and the usual depth of each point on a standing person.

## What was tried

| Idea | Result | Kept |
|---|---|---|
| Crop to the person before reading | Arm span 36% → 46%, no result 47% → 21% (held out) | Yes, already in capture |
| Undo phone tilt and distance | Arm span 45% → 49%, leg 42% → 48% (development) | Yes |
| Average two or three separate rounds | Arm error 4.6 → 3.6 → 3.4 cm; leg unchanged (held out) | Yes |
| Read a weak photo again with its shadows lifted | No result 21% → 15%, accuracy unchanged (held out). Weak readings of real photos 13 → 6 of 316 | Recommended for capture |
| Read the mirror image too | +1 point at most (held out); more on real arms, 12% → 29% | Optional |
| Stand against a wall | 48% → 64% in development, **46% → 47% held out** | No |
| Side view | Adds nothing to either length | Checked only |
| Combine arm, leg and torso; weigh by distance or score | +1 to 2 points (development) | No |
| Apple's 3D pose | Gives nearly the same skeleton to everyone | No |
| Body outline for fingertips | Wrong by 12% on real photos | No |
| True depth for each point, as LiDAR might give | At best arm span 49% → 73%, leg unchanged (development) | Not built |

The last two rounds of ideas, mirror and wall, gave no real gain on held-out people, so tuning stopped there. Rows marked
development, and the side view, 3D pose and outline rows, were one-off experiments that `run.sh` does not repeat. So were the
perfect-point figures below and the last column of the limits table.

## Where the remaining error comes from

- **Arm span:** arms are never exactly out to the sides, and one camera cannot see them swept forward or back. With perfect
  points the error would still be 4.0 cm of today's 4.5 (development). Standing further away helps: 4.2 cm beyond 2.8 m
  against 5.8 cm under 2 m.
- **Hip to ankle:** Apple's hip point moves with the person and the clothes, not from photo to photo, so more photos do not
  help. With perfect points the error would be 0.9 cm instead of 1.9 (development). A loose T-shirt alone shifts the leg by 1.3 to 1.8 cm.

## Limits that changed

| Limit | Old | New | Why |
|---|---:|---:|---|
| Lowest landmark score | 0.80 | 0.40 | Real people score 0.43 to 0.78. Scans between 0.30 and 0.40 had 1.6 times the arm error |
| Smallest body in the frame | 0.55 | 0.40 | Capture's crop makes it 0.58. Much smaller bodies read worse |
| Distance from the edge | 0.04 | 0.01 | No clear extra error in the 28 scans between the two |
| Hip from the lens centre | 0.10 | 0.20 | No clear extra error in the 30 scans between the two |

## What this does not show

- **Skin tone needs a test on real people.** Held-out people with the three darkest tones got no result 36% of the time, against
  9% for the lightest. Lifting shadows cuts that to 24%. The drawn faces are plain and may exaggerate it, but it is a real risk.
- The people are US Army adults drawn from one body model. Children, older adults, larger bodies and disabled people are missing.
- Made-up photos share their body model between development and held-out people. New people are a fair test; a new kind of body is not tested.
- The real people were filmed by fixed cameras, not phones. Their arms were out for a working task, not for a scan. Their arm
  span was never taped, so the average for their height stands in for its scale.
- The arm constant depends on how people hold their arms. Laying the same real arms exactly in line made the reading 6 cm long.
