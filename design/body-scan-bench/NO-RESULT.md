# Body Scan failures by skin tone

> **Correction, 2 January 2027:** the drawn photos behind these numbers had no camera noise, though the bench said they did.
> See [CAPTURE.md](CAPTURE.md).

**Keep the current reader.** Extra exposure barely helped. A mirrored retry returned more results, but its new
arm lengths were less accurate and it did not close the gap after two stands. The darkest tone still had the most
failures. This is evidence from drawings. We could not verify the gap on real people.

## New people, opened once

I set aside 140 new bodies before tuning, 70 female and 70 male, with no survey ID used in any previous bench set.
Each appears in all seven skin colours, with the same clothes, room, lighting, camera and requested pose within
each stand. That gives 980 matched visits and 1,960 photos, **140 independent bodies**. Each visit uses one
front frame per stand, as in the bench's round comparison. The phone takes ten. The colours run from lightest (1)
to darkest (7).

**Current** includes the existing shadow lift. **Mirror** adds a third read only when the earlier reads are still
weak and the person could be framed. This was the frozen challenger, tested only in the bench. Counts are visits
with no result. The two-stand comparison is the primary one.

| Tone | Visits | One stand, current | One stand, mirror | Two stands, current | Two stands, mirror |
|---|---:|---:|---:|---:|---:|
| 1 | 140 | 11 (7.9%) | 9 (6.4%) | 6 (4.3%) | 3 (2.1%) |
| 2 | 140 | 13 (9.3%) | 12 (8.6%) | 6 (4.3%) | 4 (2.9%) |
| 3 | 140 | 13 (9.3%) | 9 (6.4%) | 6 (4.3%) | 4 (2.9%) |
| 4 | 140 | 16 (11.4%) | 10 (7.1%) | 7 (5.0%) | 5 (3.6%) |
| 5 | 140 | 18 (12.9%) | 15 (10.7%) | 6 (4.3%) | 5 (3.6%) |
| 6 | 140 | 17 (12.1%) | 14 (10.0%) | 7 (5.0%) | 6 (4.3%) |
| 7 | 140 | 37 (26.4%) | 32 (22.9%) | 17 (12.1%) | 13 (9.3%) |
| **1–3** | **420** | **37 (8.8%)** | **30 (7.1%)** | **18 (4.3%)** | **11 (2.6%)** |
| **5–7** | **420** | **72 (17.1%)** | **61 (14.5%)** | **30 (7.1%)** | **24 (5.7%)** |
| All | 980 | 125 (12.8%) | 101 (10.3%) | 55 (5.6%) | 40 (4.1%) |

After two stands the difference between the darker and lighter groups went from **2.86 to 3.10 percentage points**.
The 95% paired bootstrap interval for the change runs from a 1.43-point narrowing to a 2.14-point widening.
After one stand the gap narrowed by 0.95 points (interval from a 0.48-point widening to a 2.62-point narrowing).
Neither comparison establishes a reduction.

### Did the new results give good lengths?

Errors throughout are root-mean-square differences in centimetres from the known span and thigh plus shin, using
the app's `usedLength` after it pulls each reading toward the average for height. Each cell gives **arm span / hip
to ankle**. Rescues are visits that previously returned no result.

| Two stands | Current | Mirror | Rescues | Error on rescues only |
|---|---:|---:|---:|---:|
| Tone 1 | 3.140 / 1.650 | 3.192 / 1.637 | 3 | 6.050 / 1.288 |
| Tone 2 | 3.043 / 1.623 | 3.052 / 1.613 | 2 | 5.157 / 1.137 |
| Tone 3 | 3.072 / 1.643 | 3.062 / 1.632 | 2 | 5.239 / 1.093 |
| Tone 4 | 3.162 / 1.646 | 3.208 / 1.629 | 2 | 4.640 / 1.232 |
| Tone 5 | 3.373 / 1.656 | 3.385 / 1.647 | 1 | 2.533 / 1.517 |
| Tone 6 | 3.236 / 1.733 | 3.248 / 1.725 | 1 | 2.640 / 1.454 |
| Tone 7 | 3.295 / 1.700 | 3.301 / 1.700 | 5 | 3.946 / 1.590 |
| Tones 1–3 | 3.085 / 1.639 | 3.103 / 1.627 | 7 | 5.579 / 1.192 |
| Tones 5–7 | 3.302 / 1.696 | 3.312 / 1.691 | 7 | 3.611 / 1.561 |
| All | 3.189 / 1.664 | 3.208 / 1.655 | 16 | **4.692 / 1.370** |

- 925 visits returned both lengths before, 940 after. The mirror rescued 16 and lost one in tone 7 because the two
  stands then disagreed. Of 924 successes in common, 26 changed. Error on that common set went from
  3.182 / 1.665 to 3.176 / 1.659 cm. Before the pull toward average, overall errors were 4.14 / 1.86 and 4.13 / 1.85 cm.
- On the seven darker-tone rescues, the arm miss was **3.61 cm against 2.98 cm from height alone**.
  On the seven lighter-tone rescues, it was 5.58 against 6.48 cm. These are small groups. The largest rescued
  arm miss across tones was 7.37 cm.
- Only one stand contributed a usable frame for 13 of the 16 rescues. Their arm error was 4.72 cm, compared with
  3.35 cm on the 145 current visits that also relied on just one stand. The groups differ in who gets through.
- With one stand alone, 24 rescues and no losses took overall error from 3.53 / 1.69 to 3.56 / 1.69 cm.
  The 24 rescues alone missed by 4.45 / 1.61 cm.

## Two changes tried separately

For development I used the same 320 visits with only the front frames, plus 400 from `dev-more` with extra examples of
dark skin. That makes 720 visits (711 distinct survey IDs), 960 frames. Of these, 52 had a frame box but still had a
missing point or a minimum score below 0.40 after the existing retry. A further 19 frames had no box even after lifting
shadows. All 19 lacked a nose. Neither experiment tried to replace a missing nose with an inferred point.

Each change gets **one** extra Vision read of those 52 frames, at the same coordinates. A multiple-person detection
vetoes a frame. Only a single aligned person, one pose and all 13 front points at 0.40 or higher can replace a weak
read. The unchanged estimator still checks position, tilt and length plausibility. Neither change retries a passing frame.
A newly usable frame can change an existing visit's median.

1. **Exposure.** Apply `CIExposureAdjust` at +2 EV to the original crop.
2. **Mirror.** Flip the shadow-lifted crop horizontally. After Vision, invert x and swap left and right joint names.
   Start from the existing reader again, without the exposure change.

| Tone | Visits | Existing failures | +2 EV | Mirror | New arm / leg error, +2 EV | New arm / leg error, mirror |
|---|---:|---:|---:|---:|---:|---:|
| 1 | 73 | 2 | 2 | 2 | — | — |
| 2 | 67 | 8 | 6 | 7 | 0.09 / 1.01¹ | 0.38 / 1.93 |
| 3 | 73 | 9 | 9 | 8 | — | 2.25 / 0.15 |
| 4 | 67 | 6 | 6 | 6 | — | — |
| 5 | 97 | 10 | 10 | 9 | — | 9.11 / 1.87 |
| 6 | 142 | 19 | 19 | 14 | — | 4.42 / 1.28 |
| 7 | 201 | 51 | 48 | 45 | 3.18 / 0.84 | 2.29 / 1.15 |
| 1–3 | 213 | 19 | 17 | 17 | 0.09 / 1.01¹ | 1.61 / 1.37 |
| 5–7 | 440 | 80 | 77 | 68 | 3.18 / 0.84 | 4.21 / 1.28 |
| All | 720 | 105 | 100 | 91 | 2.75 / 0.91¹ | 3.94 / 1.29 |

New errors are for rescued visits only. A dash means no rescue. ¹ The estimator withheld one of the two
tone-2 arm lengths after +2 EV. So there were four new arm lengths and five new leg lengths.

- **Exposure** reduced failures in tones 5–7 by 0.68 percentage points and in tones 1–3 by 0.94. The gap grew.
  Existing lengths did not change.
- **Mirror** reduced failures in tones 5–7 by 2.73 points. On those 12 rescues, arm error was **4.21 cm**
  against **3.29 cm** for the app's average at that height alone. The two worst arm errors were 9.11 and 9.48 cm.
  Leg error was 1.28 cm against 1.88 cm for height alone. Three previously successful visits changed.
- Across all returned lengths the arm / leg errors were 3.335 / 1.738 cm initially, 3.332 / 1.733 with exposure
  and 3.348 / 1.731 with the mirror. These small changes hide the risk in the newly accepted group.

I looked for at least two percentage points fewer failures in tones 5–7 without worse lengths. Neither passed both
tests. I stopped after these two attempts and froze the mirror method for one diagnostic comparison because it
recovered the most visits. No tuning followed that comparison.

### Added time per front photo

On a Mac, timing the extra transform and both Vision requests, excluding scene generation and the original reads.
The mean for all photos includes zero for the 908 frames that skipped this work.
On the new set, 101 of 1,960 frames took the mirror retry, averaging 0.66 ms extra across all frames.

| Extra read | Mean when tried | Median when tried | 95th percentile when tried | Mean across 960 photos |
|---|---:|---:|---:|---:|
| Exposure | 10.3 ms | 7.4 ms | 15.1 ms | 0.56 ms |
| Mirror with shadows lifted | 13.9 ms | 10.4 ms | 18.2 ms | 0.75 ms |

A difficult burst can pay on every frame. The live guidance intervals are 100 ms and 200 ms when hot. These Mac
measurements do not establish phone throughput, memory or heat. The app incurs no additional cost from this report.

## Reproducing the old result

I regenerated the original first visits on macOS 27.2.1. The 253 in [RESULTS.md](RESULTS.md) counts **successful** visits.
The denominator is 320 (120 from `held`, three frames per view including a side view, and the first stand of 200
`held-rounds` visits, one front frame). Those visits are development data now. Tones 1–7 are the seven colours in
`scans.py`, lightest first. They do not correspond to a clinical scale or to ancestry.

| Tone | Visits | Failed without a retry | Failed with lifted shadows |
|---|---:|---:|---:|
| 1 | 48 | 2 | 2 |
| 2 | 42 | 7 | 6 |
| 3 | 48 | 4 | 4 |
| 4 | 42 | 4 | 4 |
| 5 | 47 | 11 | 7 |
| 6 | 42 | 12 | 8 |
| 7 | 51 | 27 | 18 |
| 1–3 | 138 | 13 (9%) | 12 (9%) |
| 5–7 | 140 | 50 (36%) | 33 (24%) |
| All | 320 | 67 (21%) | 49 (15%) |

Of the 49 failures left after lifting shadows, 24 were missing or weak front points. The rest were arm position (13),
phone tilt (4), bent knees (1), uncertain person (1) or a rejected side view (6). The app now asks only for the front.

Of the 24, 19 were on tones 5–7. All six missing noses were in that group. Counting each point at most once per failed
visit, the other weak points in those 19 were left/right wrist (7/3), left/right elbow (4/1) and right hip (3).
Several points can fail together. The five failures from tones 1–3 all involved wrists.

Here is where those **19 front-point failures** occurred among the 140 visits in tones 5–7. The denominator is all
visits with that condition, including visits rejected for a different reason. These are small overlapping groups.

| Condition | Failed / visits |
|---|---|
| Tone 5, 6, 7 | 3/47, 5/42, 11/51 |
| Female, male | 10/76, 9/64 |
| Fitted top, T-shirt, sports bra, bare torso | 2/43, 8/44, 6/36, 3/17 |
| Leggings, shorts, loose trousers | 2/32, 7/61, 10/47 |
| Carpet, tile, wood | 9/47, 5/45, 5/48 |
| Wall mean RGB below 0.70, at least 0.70 | 13/79, 6/61 |
| Fewer than three objects behind, three or more | 7/68, 12/72 |
| Ambient intensity below 0.725, at least 0.725 | 10/70, 9/70 |
| Key light below 525, at least 525 | 10/76, 9/64 |
| Exposure offset negative, zero or positive | 10/71, 9/69 |
| Closer than 2.4 m, at least 2.4 m | 15/79, 4/61 |

Distance and loose clothing stand out more than raw light level. The bench compensates exposure automatically.
These counts cannot tell which factor caused a miss.

## Can we check on real people?

I found no accessible set that would let me measure this gap responsibly. I checked metadata and terms only.
No real photos were downloaded. In particular, inferring skin tone from the brightness of the failed image would
mix the group definition with the very lighting problem under test.

- [Sony COCO-KD](https://github.com/SonyResearch/coco_kd) provides perceived lighter/darker labels for fairness evaluation
  under MIT. Image rights vary. Joining its 657 labelled rows to the [COCO validation annotations](https://cocodataset.org/#download)
  by image ID, **zero** met the 720 px short-edge rule. The maximum was 640. Enlarging them would defeat the check.
- [Sony FHIBE](https://fairnessbenchmark.ai.sony/data-card/fhibe-datasheet) has tone and pose labels and allows commercial
  evaluation under its own terms. It requires an account and acceptance of the licence. I could not verify enough
  arms-out poses or matched length references. [Meta FACET](https://ai.meta.com/datasets/facet/) restricts evaluation
  to non-commercial research.
- [COMFI](https://zenodo.org/records/18163808) is CC BY 4.0. The earlier motion-capture test did not establish tone groups.
  [This CC BY lighting set](https://www.mdpi.com/2306-5729/4/1/3) photographs young men in five directions.
  Neither documents the labelled range of tones and arms-out scans needed for this comparison.

## Reproduction notes

Use the bench's pinned downloads, `scans.py`, `vision.swift` and `estimate.mjs`. These were local experiments.
The default bench command still produces only the older comparisons. No data or extra reader ships here.

- The old failure counts can be reproduced from `held` and `held-rounds` by comparing
  `estimate.mjs` with and without `--rescue` on the scans ending in `r0`. Count every status other than
  `estimated` as a failure. Use `wear.skin + 1` for the table label.
- For development remove the side observations and append the normal 400 `dev-more` visits in index order.
  In those 400, draw the original outfit then replace only its zero-based skin index with successive values from
  `default_rng(61831).permutation([0,1,2,3,4,4,5,5,5,5,6,6,6,6,6,6] * 25)` using NumPy.
- For the new set, replay the men/women draws from `scans.main` for **every** original entry of `SETS`. Exclude
  every selected (sex, survey ID) pair from `survey`. From the remaining rows in survey order, use one
  `default_rng(825317)` to choose 70 men, then 70 women, without replacement. Interleave, man first.
- For zero-based person index `i`, use `default_rng([825317,i])` for `factory.person`. Use the `held-rounds`
  recipe for two stands (`k` = 0, 1), with `default_rng([825317,i,0])` for the visit and
  `default_rng([825317,i,1,k])` for the stand. Render one front frame per stand. Repeat each stand for all seven
  tones, resetting the arm solver's cache and RNGs and overriding only the outfit's skin index after the normal draw.
  As in the original generator, the first call for a body also solves its standing hip height, which can change
  the arm solver's starting point slightly. The matched poses need not have pixel-identical geometry.
  Name the two scans with a common prefix per body and tone, ending in `r0` and `r1`.
- On each synthetic image use the plain crop (whole image if unavailable) and the lifted read exactly as in
  `estimate.mjs --rescue`. Keep a multiple-person refusal. If a box was obtainable and the selected reading is still
  weak, transform the original pixels in that reading's box as above. The mirror operation was
  `unmirrored(read(mirrored(lifted(image)), box: box))`. Never combine points from different detections.
  Keep the same image dimensions and box. Save each selected reading under a separate key in the bench's
  observations and use `estimate.mjs --reading KEY` separately on each. A folder name ending in `-rounds` also
  produces the joint `x2` estimates. Check the same visit IDs, the estimates gained and lost and both length counts.
- For the uncertainty on the change in gap, resample the **140 bodies** with replacement 10,000 times
  (`default_rng(621390)`), keeping all colours, stands and methods together. Report the 2.5 and 97.5 percentiles.
  This measures sampling variation within the drawing model only.

The bench uses rendered RGB images, its own crop approximation and fixed front poses. It does not exercise the
camera's pixel format, crop tracking between frames, the live guide, two ten-photo bursts, or consent and release
on a device. Plain drawn faces may change how often Vision finds the nose. The same synthetic body model is used
throughout. The remaining gap on real phones and the accuracy of rescued lengths on real people are unknown.
