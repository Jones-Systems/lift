# Does the whole LiDAR map tell us more?

**No change is ready to build.** None of the five ideas passed the rule we wrote before scoring. Nobody was measured with a real LiDAR
phone: the distance maps are simulated from drawn people, so these results say what to test next, not what a phone will do.

- **Today's wrist correction may do slight harm.** With a realistic simulated map it made arm span *worse* by 0.2 cm. It only
  helped, by 0.1 cm, when the map had sharp edges. A wrist is thin, and the map mixes in the wall behind it.
- **Arms: little left to win.** Even perfect distances to every joint take only about 0.3 cm off an ordinary person's arm error.
- **Height: the best lead, but it failed.** Letting LiDAR check the typed height cuts the arm miss from 4.3 to 3.6 cm and the leg miss
  from 2.35 to 2.0. About half of that survives a poor sensor. It makes people with long arms or long legs clearly worse.
- **Hips: no dependable gain.** The shape of the body around the hips helps on one body model and not on a second one.
- **Phones without LiDAR: nothing changes.** Their answers are exactly today's.

The app is unchanged. None of this takes the person any extra time.

## The rule

Written before any idea was scored. An idea passed for a length only if, with a typical **and** a poor sensor:

1. RMS fell on ordinary people and on the stress grid, with the 95% interval below zero. The gain had to reach 0.3 cm overall or
   0.5 cm in the worst group, and beat today's estimator re-tuned on the same people.
2. No sex, height, span, leg or BMI group was clearly worse.
3. The 80% range held 75–88% of ordinary people, and no group's coverage clearly fell.
4. Recorded people were not clearly worse, and missing depth gave exactly today's answer.
5. It survived scan error 1.25 and 1.5 times as large, because the drawings contain no camera grain.

Two misses in a row ended an idea. Errors are in cm, estimate minus truth. Brackets are 95% intervals from resampling people, or
scenes on the grid. Typed height is as wrong as US adults report it ([the typed-height study](ANCHOR.md)) unless a table says exact.

**Ordinary people** are 400 development people from ANSUR II, 378 with an answer. **The stress grid** is the 648 unusual builds of
[Body types](BODY-TYPES.md), 644 with an answer. Each had two stands. Constants came from ordinary people only, leaving out the
people being scored. No held or fresh person was used.

## Where the gain goes

Arm span with exact height. "Best possible" is the error left once the reading is joined with the average for someone's height in
the best way, so it compares the information and not the tuning.

| Distance used | Ordinary people | Stress grid |
|---|---:|---:|
| None | 2.97 | 2.61 |
| True distance to every joint | 2.71 | 2.18 |
| Skin at each joint, no noise | 2.68 | 2.36 |
| Skin at each joint, 2 cm noise | 2.82 | 2.55 |
| Skin at each joint, typical phone | 4.43 | 4.40 |
| Line along each arm, typical phone | 2.87 | 2.41 |
| Line along each arm, typical phone with sharp edges | 2.60 | 2.28 |
| Line along each arm, poor phone | 4.20 | 3.94 |

- **Skin is not the problem** on ordinary people, and costs under half the gain on the grid.
- **Noise is a smaller problem.** 2 cm takes between a third and three quarters of the gain, but never makes depth worse than none.
- **Edges are the main problem.** One small sample at a thin wrist often lands partly on the wall. Fitting a line to many samples along
  the arm wins back 40% of the gap on ordinary people and 48% on the grid. On a poor phone it is worse than no depth.
- **More samples do help.** Single samples stay worse than no depth even with sharp edges (3.25 and 3.43); the line does not.

### What the shipped app does with each map

The app's own code, given its usual 3 × 3 sample from each map. Exact height. Arm RMS, and the change against no depth.

| Map | Used | Ordinary people | Used | Stress grid |
|---|---:|---:|---:|---:|
| No depth | – | 2.97 | – | 3.83 |
| Perfect | 96% | −0.11 [−0.17, −0.05] | 95% | −0.04 [−0.09, −0.00] |
| 2 cm noise | 96% | −0.11 [−0.17, −0.05] | 95% | −0.05 [−0.09, −0.00] |
| Typical, sharp edges | 91% | −0.10 [−0.16, −0.04] | 90% | −0.02 [−0.07, +0.02] |
| Typical, half the edge mixing | 85% | +0.07 [−0.03, +0.17] | 81% | +0.27 [+0.19, +0.35] |
| Typical | 50% | **+0.20 [+0.09, +0.31]** | 34% | **+0.17 [+0.09, +0.26]** |
| Poor | 2% | +0.01 [−0.00, +0.04] | 1% | +0.01 [−0.01, +0.03] |

The app's consistency check turns most bad maps away, which limits the harm. The earlier depth test added 2 cm of noise but no edge
mixing, so it could not show this. How sharp a real phone's edges are decides whether the correction helps. Edge
mixing is reported for iPhones and iPads, but we found no measured width, so the width here is our assumption.

## What we tried

| Idea | Typical phone: ordinary, grid | Poor phone: ordinary, grid | Result |
|---|---|---|---|
| **A.** Arm in 3D from a line along each arm | arm −0.28, −0.54 | arm +0.14, +0.22 | Failed. With exact height, +0.09 on ordinary people |
| **B.** LiDAR checks typed height, trusting it fully | arm −0.81, −1.44 | arm +0.85, −0.21 | Failed on the poor phone |
| **B2.** The same, trusting it less | arm −0.73, −1.25; leg −0.32, −0.38 | arm −0.36, −0.90; leg −0.16, −0.26 | Failed for long arms and long legs |
| LiDAR height, nothing typed | arm −0.66, −1.23 | arm +1.16, −0.26 | Failed on the poor phone |
| **C.** A and B together | arm −1.01, −1.92 | arm +1.51, +0.45 | Failed on the poor phone |
| **D.** Distance profile around the hips, exact height | leg −0.26, −0.19 | leg −0.06, −0.02 | Failed |
| **E.** Outline around the hips, no LiDAR, exact height | leg −0.15, −0.43 | leg +0.02, −0.32 | Failed |

A to C are changes in RMS against today. D and E are against today re-tuned, which is fairer to them; D's constants were set on both phones.

### LiDAR as a check on height

Two rulers come from the map. One multiplies the distance to the person by their nose-to-ankle size in the photo. The other measures
from the top of the head to the floor.

| Height error, ordinary people | Typical phone: bias, SD | Poor phone: bias, SD |
|---|---:|---:|
| Typed | +1.0, 2.7 | +1.0, 2.7 |
| Nose to ankle × distance | +1.2, 2.6 | +3.7, 4.1 |
| Head to floor | +1.6, 1.5 (none for 10%) | +6.8, 5.5 (none for 35%) |
| B2, typed and LiDAR joined | −0.4, 2.1 | +0.7, 2.4 |

What B2 does, with typed height as US adults report it:

| Length, people, phone | Bias | RMS: today → B2 | Change | 90th percentile | In 80% range |
|---|---:|---:|---:|---:|---:|
| Arm, ordinary, typical | +1.3 → −0.3 | 4.32 → 3.59 | −0.73 [−0.85, −0.60] | 6.8 → 5.5 | 70 → 86% |
| Arm, ordinary, poor | +1.3 → +0.9 | 4.32 → 3.96 | −0.36 [−0.47, −0.24] | 6.8 → 6.2 | 70 → 81% |
| Arm, grid, typical | +2.6 → +0.3 | 5.92 → 4.67 | −1.25 [−1.38, −1.12] | 9.3 → 6.9 | 55 → 75% |
| Arm, grid, poor | +2.6 → +1.3 | 5.92 → 5.02 | −0.90 [−1.00, −0.79] | 9.3 → 7.6 | 55 → 71% |
| Leg, ordinary, typical | +0.8 → +0.1 | 2.35 → 2.04 | −0.32 [−0.38, −0.25] | 3.8 → 3.3 | 70 → 82% |
| Leg, ordinary, poor | +0.8 → +0.7 | 2.35 → 2.19 | −0.16 [−0.22, −0.10] | 3.8 → 3.5 | 70 → 79% |
| Leg, grid, typical | +1.3 → +0.3 | 3.44 → 3.06 | −0.38 [−0.42, −0.34] | 5.4 → 4.4 | 47 → 51% |
| Leg, grid, poor | +1.3 → +0.7 | 3.44 → 3.18 | −0.26 [−0.32, −0.21] | 5.4 → 4.8 | 47 → 52% |

- **How much survives a poor phone:** half on ordinary people (49% for arms, 50% for legs), and about 70% on the grid. A third, unseen
  phone that reads 1% short instead of long kept 58% for arms and 81% for legs.
- **It survives larger scan error.** At 1.5 times the error, ordinary arms still gain 0.61 cm on a typical phone and 0.30 on a poor one.
- **Who it hurts.** Ordinary people with long arms get 0.58 cm worse [+0.37, +0.78] and those with long legs 0.43 cm worse [+0.34, +0.51].
  The app reads long builds too short. People overstate their height, which happens to cancel part of that. A truer height takes
  the cancelling away. Long legs on the grid fall inside the range 43% of the time, down from 65%.
- **If the typed height was already right,** B2 costs arms 0.12 to 0.50 cm and legs up to 0.09 on ordinary people.
- **Recorded people (COMFI, distances simulated):** nothing clearly worse. Arms −0.55 [−1.14, +0.12] for 15 people on a typical phone.
- **No result stays as it is today,** 5.5% of ordinary people and 0.6% of the grid. Where the map gives no height, today's answer stands.

**How good must a phone's height be?** We averaged typed height evenly with a phone height of a given error. It helps both lengths, on
both sets, if the phone is within 2 cm on average and varies by 3 cm or less. At 6 cm it makes ordinary arms worse. Apple's own
Measure app was off by 0.2 cm on average on children ([source](#sources)), so a good phone may manage this. Nobody has shown it
through this app, at this distance, with hair and shoes.

### The hips

- **Distance profile (D).** With constants fitted for a typical phone only, legs improved by 0.40 cm on ordinary people, then missed by
  more than 10 cm on a poor phone. Constants fitted for both kept 0.26 and then 0.06 [−0.15, +0.03].
- **On a second body model the gain went away.** Matched [Anny](SECOND-MODEL.md) bodies changed by −0.06 [−0.17, +0.03] on a typical phone
  and +0.22 [+0.03, +0.44] on a poor one. So part of the gain is probably the drawing model's own hip shape.
- **Outline (E).** It would work on every iPhone, but it has the same weakness: −0.01 [−0.46, +0.42] on Anny, and nothing on ordinary people
  with a rough outline. Fitted for rough outlines it gained only 0.08.

## What the app would have to record

Today a LiDAR phone holds the map for each burst frame in memory. `PhotoDepth.around` in
[`FormPhotoFrames.swift`](../../apps/form/modules/form-photo-capture/ios/FormPhotoFrames.swift) passes on one middle value of 3 × 3 map pixels at
each joint Vision found, as `jointDepthM`. `wristScale` in [`bodyScan.ts`](../../apps/form/src/body/scan/bodyScan.ts) uses the nose, wrists and
ankles. The map is then dropped and nothing is saved. That is **not enough** for any idea here. They would need, as plain
numbers worked out on the phone:

- **For height:** distance at the nose, upper chest, mid-thigh and knee, each a middle value over a patch; the top of the head; and the
  floor near the feet. The crop would have to keep space above the head and a strip of floor.
- **For arms:** a line fitted along each arm, with the share of samples it used.

No picture or map has to leave memory.

**Before building any of it, look at real maps.** About 10 people of different builds, a tape-measured height and arm span, one LiDAR
iPhone and a wall at different distances would answer three questions. How far does the wall leak into a wrist? Does the shipped
correction help or hurt? Is the phone's height within 2 cm on average and 3 cm of spread? Ten people can show a large fault, not
prove a small gain.

## The simulated sensor

Apple does not publish how its map is made, only that sparse LiDAR points and the colour picture go through a learned model. We
copied what others have measured and made up a worse phone where there was nothing to copy.

| | Typical | Poor | Basis |
|---|---:|---:|---|
| Map size, upright | 240 × 320 | same | Apple: the largest it streams |
| Laser dots per m² at 2.5 m | 150 | 64 | Measured 150; poor is assumed |
| Noise of each dot | 0.5 cm | 1.5 cm | Same-spot SD measured at 0.1–0.2 cm; rougher on purpose |
| Smooth error across the map | 0.7 cm | 2 cm, half shared by both stands | Walls measured about 1 cm rough, points 1.4–1.9 cm |
| Edge blur, in map pixels (about 1 cm) | 1 | 2 | Blending is reported; the width is assumed |
| Relief flattened | none | 20% | Assumed |
| Missing | none | 30%, and one arm in 15% of stands | Assumed |
| Scale error between phones | SD 0.5% | +1%, SD 1.5% | Assumed from published medians on the line |
| Focal length error | SD 0.3% | SD 1% | Assumed |
| Hair | as drawn, 0.4–2.6 cm | up to several cm more | Assumed |

A third phone matches the poor one but reads 1% short and has no extra hair. No constant was fitted on it.

**What the simulation leaves out:** loose clothes as the sensor sees them, sunlight, dark or shiny cloth, people moving, and anything
odd in Apple's model, such as an arm it smooths away or sharpens. Real edges may be better or worse than ours.

## Sources

| Source | Used for |
|---|---|
| [Apple, WWDC22 session 110429](https://developer.apple.com/videos/play/wwdc2022/110429/) | Sparse LiDAR joined with colour by a learned model; map sizes; low-confidence points dropped when unfiltered |
| [Luetzenburg et al. 2021](https://doi.org/10.1038/s41598-021-01763-9) | 576 dots; 150 points per m² at 2.5 m; about 1 cm on objects over 10 cm |
| [Aalto University thesis, 2020 iPad Pro](https://aaltodoc.aalto.fi/bitstreams/3e6fc65b-6e0e-4471-9e25-6b27c8f31d72/download) | Same-spot spread of 1–2 mm at 2–4 m; near and far blended at edges |
| [Spreafico et al. 2021](https://d-nb.info/1239827512/34) | Wall roughness about 1 cm; points 1.4–1.9 cm RMS |
| [DTTD, iPhone 14 Pro](https://arxiv.org/abs/2309.13570) | Large, rare errors at object edges |
| [ESPE 2024 abstract P1-310](https://abstracts.eurospe.org/hrp/0098/hrp0098p1-310) | Apple's Measure app on 50 children at 3 m: mean difference 0.2 ± 0.1 cm |

All are used for facts only. People and recordings are the ones listed in [the typed-height study](ANCHOR.md#sources): ANSUR II,
NHANES, MHR (Apache 2.0) and COMFI (CC BY 4.0). Anny is described in [Second model](SECOND-MODEL.md).

## Reproduce

Needs the work folder with `types-dev` from [Body types](BODY-TYPES.md), the ordinary people and NHANES files of
[the typed-height study](ANCHOR.md#reproduce), and for the hips the matched bodies of [Second model](SECOND-MODEL.md). `$maps` is a new folder
outside the checkout. Python needs numpy, scipy and pandas.

```sh
NATURAL="$natural" python3 depth_draw.py "$work" "$maps/natural" natural 0 1   # distance images, about 15 and 25 minutes
NATURAL="$natural" python3 depth_draw.py "$work" "$maps/grid" grid 0 1
python3 depth_features.py "$natural" "$maps/natural" "$maps/f-natural.jsonl" 1
python3 depth_features.py "$work/types-dev/primary" "$maps/grid" "$maps/f-grid.jsonl" 2
python3 depth_split.py "$work" "$natural" "$maps"                              # where the gain goes, and the shipped app
python3 depth.py "$work" "$natural" "$nhanes" "$maps" --real "$recorded" "$nhanes"   # A, B, B2 and C: every group and interval
python3 depth_pairs.py "$work" "$anny_wheel" "$pairs" "$maps/pairs" 1 12       # the hips: D, then E
python3 depth_hips.py "$work" "$natural" "$pairs" "$maps" --read
python3 hip_outline.py "$work" "$natural" "$pairs" "$maps" "$nhanes" --read
```

`depth_draw.py` stops if a redrawn joint is not where the saved photo had it. `depth.py` stops if an answer without depth differs from
today's.
