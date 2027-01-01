# When Body Scan should withhold a length

**Keep the app unchanged.** On 648 simulated bodies the proposed arm rule
reduced overall RMS error from 3.83 to 3.32 cm, yet made estimates worse for
the middle-span group. The leg rule covered only 16% of short legs.
A second rule that simply widened each length's range reached
80% overall and still missed over half of short legs. Neither passed.
The app still uses the same errors by stand count and keeps confidence at
`medium`. Landmark scores above 0.40 did not enter any rule.
See [the group results](#two-stands-across-body-types).

## Can a single warning identify a large miss?

I regenerated the front frames from `dev` (120 visits, three frames), `dev-more`
(400, one frame) and `dev-rounds` (60, first two stands). These are
[public US Army measurements](https://www.army.mil/article/188601/for_good_measure_natick_releases_raw_data_from_army_wide_anthropometric_survey)
on [MHR](https://github.com/facebookresearch/MHR) bodies (Apache 2.0). See
[the bench](README.md) for the pinned assets, camera model and limitations.
Here the target is survey span or the simulated thigh plus shin. The pose reader
sees rendered bodies. Only a consented phone study with independent measurements can
show how this works for real people. A tape can check span. Hip-to-ankle
length needs a joint-centre reference.

Of 580 visits (561 distinct templates), **514** (499 templates) returned both
lengths, leaving **11.4%** without a result. I used the usual crop and shadow
retry, then the app's unrounded `usedLength`. For each length I marked the
largest 10% of absolute errors as misses and called the rest good for this
comparison. A good reading can still be inaccurate. Each cell gives the
**percentage of misses caught / percentage of good results lost** if this
factor alone withheld that length. A random 10% cut should give about 10 / 10.

| Warning in a usable visit | Visits (misses) | Arm span | Hip to ankle |
|---|---:|---:|---:|
| Nearest to phone (≤1.68 m estimated) | 514 (52) | 13.5 / 9.7 | 9.6 / 10.2 |
| Most tilt (≥2.22°) | 514 (52) | 11.5 / 10.0 | 3.8 / 10.8 |
| Most knee bend (≥3.61°) | 514 (52) | 5.8 / 10.6 | 11.5 / 10.0 |
| Most elbow bend (≥11.75°) | 514 (52) | 5.8 / 10.6 | 7.7 / 10.4 |
| Most left/right chain difference (≥5.18% arm, 1.80% leg) | 514 (52) | **19.2 / 9.1** | 15.4 / 9.5 |
| Wrist furthest off level (≥6.21%) | 514 (52) | 11.5 / 10.0 | 13.5 / 9.7 |
| Narrowest shoulders (≤21.06%) | 514 (52) | 11.5 / 10.0 | 9.6 / 10.2 |
| Hips furthest from lens centre (≥0.098) | 514 (52) | 11.5 / 10.0 | 15.4 / 9.5 |
| Height furthest from 170 cm (≥14.6 cm) | 514 (52) | 11.5 / 10.4 | **25.0 / 8.9** |
| Raw reading furthest from height mean (≥2.07 / 1.81 SD) | 514 (52) | 11.5 / 10.0 | 7.7 / 10.4 |
| One usable stand of two | 57 (6) | 33.3 / 17.6 | 0 / 21.6 |
| Largest gap between stands (≥7.10 / 1.89 cm) | 46 (5) | 0 / 12.2 | 0 / 12.2 |
| Fewer than three usable frames of three | 99 (10) | 10.0 / 15.7 | 0 / 16.9 |
| Largest spread in one stand (≥4.48 / 1.14 cm) | 96 (10) | 10.0 / 10.5 | 10.0 / 10.5 |
| No usable depth when offered | 514 (52) | 17.3 / 17.1 | 19.2 / 16.9 |

The cut for each continuous input is its adverse decile, including ties
(thresholds shown rounded). I recomputed the worst decile in each eligible
subset. Only the last row uses simulated depth. For that row I projected
the clothed mesh at selected landmarks with `surface.py` and added one draw
of 2 cm Gaussian noise per point (NumPy seed 8549, sorted photo and point
names). Of 514 results, 426 used the correction. Arm RMS went from 3.19 to
3.04 cm and coverage from 81.7% to 85.2%. Legs were unchanged.

For geometry I used the estimator's levelled points at one distance. Divide
chain differences, larger absolute wrist-to-shoulder vertical offset and
shoulder width by nose-to-ankle span. A narrow shoulder width relative to
height is only a turn proxy. Distance in metres is 0.0087 × height in cm
divided by that span in camera-ray units. Bend is 180° minus the smaller
projected angle, tilt the larger absolute pitch or roll, lens offset the
hip midpoint's Euclidean distance from the optical centre in normalized image
coordinates. Take medians within stands then means across usable stands.
Spreads are the maximum minus minimum raw cm in a stand or between stand
medians. Never use the renderer's camera distance, joints or group labels
as predictors.

The single-stand warning caught **two** of six large arm misses.
Even the apparent leaders in the larger sample would discard many good
readings. Height alone is especially unsuitable as a reason to refuse.

## A simple rule to test

I tested the following arithmetic on the same accepted front frames. It
does not change the population means, the formula for the pull toward
height or which readings pass the original plausibility check.

1. **Arm span.** Mark a stand if estimated distance is under 2 m, arm
   asymmetry exceeds 5% or wrist offset exceeds 6%. Assign raw error of
   3.0% of height if marked and 2.4% otherwise. With usable wrist depth,
   use 2.5% and 2.1%. These round the approximate single-stand error scales
   observed in the central height band. Combine the stands' errors as
   `1 / sqrt(sum(1 / error²))`, treating them as independent. This is an
   assumption to test. The existing blend and interval both use this error.
2. **Hip to ankle.** Use 1.3% of height if leg asymmetry exceeds 1.8% or
   lens offset exceeds 0.10, otherwise 1.1%, for stand weights only.
   Retain the 1.2% error for the blend because errors persist across stands.
   Multiply the current half-width by 1.30 when height is at least 15 cm from 170 cm,
   otherwise by 0.95. Before this change the range covered 70% of the 50
   results near the ends and 82% of the other 464.
3. **Both lengths separately.** Weight stand medians by inverse squared
   error. Withhold just that length if any pair differs by more than
   `2.5 × hypot(error1, error2)`, or if every stand exceeds 10% arm
   asymmetry or 4% leg asymmetry respectively. Recheck the weighted value
   against the original plausibility limit. Round raw length and error to
   tenths as in the app. This experiment covers at most two stands.
   For mixed-depth bursts the prototype flags a stand for depth when at
   least half its usable frames have a valid scale. Only those frames
   get the correction. In the new grid each stand has one frame.

### Original development visits

All errors are in cm. Bias is estimate minus truth. Median and P90 use
absolute errors. Coverage is for the unrounded 80% range. For height alone I
use the app's mean ±1.28 population SD on matching baseline results.
Intervals are paired 95% bootstrap intervals for RMS change on results in
common (5,000 draws of people with replacement, seed 196, visits kept
together). Negative change favours the rule.

| Length and method | Returned / 580 | No result | Bias | RMS | Median | P90 | Coverage | RMS change (95%) |
|---|---:|---:|---:|---:|---:|---:|---:|---|
| Arm, height alone | 514 | — | +0.16 | 4.53 | 3.12 | 7.48 | 82.7% | |
| Arm, current | 514 | 11.4% | +0.11 | 3.19 | 2.19 | 5.29 | 81.7% | |
| Arm, rule | 514 | 11.4% | +0.10 | 3.16 | 2.12 | 5.29 | 79.0% | −0.028 [−0.074, +0.018] |
| Arm, simulated depth | 514 | 11.4% | +0.28 | 3.04 | 2.11 | 5.09 | 85.2% | |
| Arm, rule with simulated depth | 514 | 11.4% | +0.30 | 2.97 | 2.06 | 5.01 | 80.0% | −0.064 [−0.136, +0.007] |
| Leg, height alone | 514 | — | 0.00 | 2.34 | 1.58 | 3.89 | 80.9% | |
| Leg, current | 514 | 11.4% | +0.34 | 1.72 | 1.18 | 2.81 | 81.1% | |
| Leg, rule | 513 | 11.6% | +0.34 | 1.72 | 1.19 | 2.81 | 79.7% | within ±0.001 |

Stand weighting alone changed camera RMS by less than 0.001 cm for
each length. The extra refusals cost one leg estimate that missed by only
0.69 cm. The average arm half-width fell from 4.44 to 4.11 cm without
depth. Neither arm interval establishes a reduction in error.

### If only the arms fail

In a separate leg-only calculation I kept all standing-joint, person,
capture, level, framing, torso, facing, knee, agreement and plausibility
checks. I ignored elbow and wrist requirements only if there was no usable
front frame. I never inferred missing landmarks. On accepted frames, masking
either arm reproduced all 514 leg results to the saved tenth of a cm.

This recovered **38 of 66** refused visits (23 arm position, 14 low score,
one missing landmark), leaving **28/580 (4.8%)** without legs. On the 38
additions, bias was −0.96 cm, RMS 1.90, median 1.01, P90 2.98 and coverage
81.6%. Height alone gave −1.63, 2.96, 2.11, 4.72 and 68.4%. Across all 552
returns, leg RMS was 1.73 cm. The drawings all included both arms.
This tests a possible fallback after capture, without proving it works for
someone with a limb difference.

## Two stands across body types

I stopped tuning after the two rules failed and left the held set closed.
A temporary estimator and a separate analysis agreed on every returned
length, interval and refusal in the camera and simulated-depth runs.

The comparison uses all 648 simulated bodies in the development grid, with
two front frames per person, one per stand. I checked the original estimator's
lengths and refusals against the shared baseline for every visit. The
`types-dev` recipe (seed 9214703) crosses two template sexes, three heights,
three spans, three leg lengths and four nominal size bands, with three
bodies per cell. The span bands
are −13 to −7, −6 to +6 and +7 to +13 cm from the height mean. Leg bands
are −6 to −3.5, −3 to +3 and +3.5 to +6 cm. The size bands use waist and hip
measurements from [NHANES 2021–23](https://www.cdc.gov/nchs/data/series/sr_03/sr03-050.pdf)
as anchors, with the largest band extrapolated. BMI labels describe the
intended stress conditions. They do not represent measured weights or
population frequencies. The groups overlap. Three bodies per combination
are too few to assess combinations of characteristics.

Arrows compare **current → rule**, in cm except percentages. Neither length
gained or lost any camera results. The paired RMS intervals below resample
108 scenes, keeping people with the same room and pose together (2,000
draws, NumPy seed 183794). They describe sampling noise within this model
and are unadjusted for multiple comparisons. Resampling people individually
(5,000 draws) gave the same decision. The short-span change was −1.083 cm
[−1.210, −0.958], middle span +0.434 [+0.308, +0.561] and short leg
−0.001 [−0.003, +0.002]. I required a clear RMS improvement in the worst
group, no clear regression elsewhere and 75–85% coverage in every group
with at least 50 returns. All listed groups qualify.

**Pooled** tests a second idea in isolation. Keep every current point and
refusal and multiply the existing half-width by the 80th percentile of
absolute miss divided by half-width on this development grid. This is
in-sample calibration. No single multiplier works across groups. Even
the 75th percentile for short spans (1.43) exceeds the 85th for middle
spans (0.84). The analogous leg values are 1.79 and 0.90.

### Arm span

The pooled multiplier for this length was 1.172.

| Group | Returned | No result % | Height RMS | RMS | Paired RMS change [95%] | Bias | Median | P90 | Coverage % | Pooled % |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| All | 644/648 | 0.6 | 8.42 | 3.83 → 3.32 | -0.517 [-0.653, -0.370] | 0.96 → 1.25 | 2.89 → 2.15 | 6.32 → 5.60 | 71.6 → 68.6 | 80.0 |
| female | 321/324 | 0.9 | 8.37 | 3.90 → 3.41 | -0.487 [-0.636, -0.334] | 1.11 → 1.39 | 2.93 → 2.20 | 6.36 → 5.77 | 72.3 → 68.2 | 80.1 |
| male | 323/324 | 0.3 | 8.46 | 3.77 → 3.22 | -0.548 [-0.703, -0.387] | 0.81 → 1.10 | 2.85 → 2.05 | 6.22 → 5.43 | 70.9 → 69.0 | 79.9 |
| 140–155 | 215/216 | 0.5 | 8.48 | 3.03 → 2.44 | -0.585 [-0.812, -0.346] | 0.48 → 0.57 | 2.42 → 1.57 | 4.87 → 3.90 | 78.1 → 76.3 | 87.9 |
| 156–184 | 215/216 | 0.5 | 8.40 | 3.76 → 3.22 | -0.533 [-0.745, -0.291] | 1.03 → 1.35 | 2.88 → 2.06 | 6.05 → 5.16 | 74.0 → 68.8 | 81.9 |
| 185–205 | 214/216 | 0.9 | 8.37 | 4.57 → 4.09 | -0.483 [-0.713, -0.238] | 1.38 → 1.82 | 3.47 → 3.10 | 7.22 → 6.15 | 62.6 → 60.7 | 70.1 |
| short span | 214/216 | 0.9 | 10.09 | 5.05 → 3.96 | -1.083 [-1.235, -0.928] | 4.58 → 2.90 | 4.50 → 3.16 | 7.30 → 6.05 | 42.5 → 53.3 | 58.4 |
| middle span | 216/216 | 0.0 | 3.28 | 2.50 → 2.93 | +0.434 [+0.288, +0.576] | 0.98 → 1.36 | 1.77 → 1.99 | 4.06 → 4.80 | 92.6 → 74.1 | 96.8 |
| long span | 214/216 | 0.9 | 10.03 | 3.53 → 2.96 | -0.577 [-0.873, -0.262] | -2.68 → -0.52 | 2.54 → 1.82 | 5.65 → 5.12 | 79.4 → 78.5 | 84.6 |
| short leg | 213/216 | 1.4 | 8.17 | 3.62 → 3.15 | -0.471 [-0.687, -0.237] | 0.66 → 0.78 | 2.58 → 1.84 | 6.03 → 5.19 | 77.9 → 72.3 | 84.0 |
| middle leg | 215/216 | 0.5 | 8.48 | 3.87 → 3.24 | -0.625 [-0.838, -0.435] | 0.84 → 1.13 | 2.88 → 1.93 | 6.02 → 5.35 | 69.3 → 71.6 | 78.1 |
| long leg | 216/216 | 0.0 | 8.59 | 4.00 → 3.54 | -0.458 [-0.699, -0.178] | 1.39 → 1.82 | 3.24 → 2.60 | 6.70 → 5.70 | 67.6 → 62.0 | 77.8 |
| BMI 18–21 | 161/162 | 0.6 | 8.35 | 3.86 → 3.34 | -0.521 [-0.722, -0.298] | 0.97 → 1.21 | 2.98 → 2.25 | 6.29 → 5.62 | 70.2 → 65.8 | 78.9 |
| BMI 22–29 | 162/162 | 0.0 | 8.44 | 3.81 → 3.20 | -0.615 [-0.845, -0.395] | 0.97 → 1.22 | 2.85 → 2.03 | 6.33 → 5.41 | 72.8 → 72.2 | 82.1 |
| BMI 30–39 | 160/162 | 1.2 | 8.51 | 3.76 → 3.28 | -0.477 [-0.674, -0.254] | 0.86 → 1.10 | 2.87 → 2.28 | 5.97 → 5.44 | 71.2 → 68.1 | 78.8 |
| BMI 45–49 | 161/162 | 0.6 | 8.38 | 3.91 → 3.45 | -0.457 [-0.689, -0.224] | 1.05 → 1.45 | 2.93 → 2.07 | 6.52 → 5.77 | 72.0 → 68.3 | 80.1 |

### Hip to ankle

The pooled multiplier for this length was 1.525.

| Group | Returned | No result % | Height RMS | RMS | Paired RMS change [95%] | Bias | Median | P90 | Coverage % | Pooled % |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| All | 644/648 | 0.6 | 4.02 | 2.74 → 2.74 | 0.000 [-0.001, +0.001] | 0.59 → 0.59 | 2.49 → 2.49 | 4.18 → 4.18 | 46.3 → 57.9 | 80.0 |
| female | 321/324 | 0.9 | 4.01 | 2.70 → 2.70 | +0.001 [-0.001, +0.002] | 0.54 → 0.53 | 2.37 → 2.38 | 4.20 → 4.20 | 49.2 → 60.7 | 82.2 |
| male | 323/324 | 0.3 | 4.03 | 2.79 → 2.79 | -0.001 [-0.002, +0.001] | 0.64 → 0.64 | 2.59 → 2.59 | 4.14 → 4.14 | 43.3 → 55.1 | 77.7 |
| 140–155 | 215/216 | 0.5 | 4.07 | 2.59 → 2.59 | -0.002 [-0.005, +0.000] | 0.44 → 0.44 | 2.33 → 2.33 | 3.82 → 3.82 | 46.0 → 62.3 | 79.1 |
| 156–184 | 215/216 | 0.5 | 3.96 | 2.75 → 2.75 | +0.001 [-0.001, +0.004] | 0.67 → 0.67 | 2.48 → 2.48 | 4.05 → 4.05 | 46.0 → 44.2 | 78.6 |
| 185–205 | 214/216 | 0.9 | 4.03 | 2.89 → 2.89 | +0.000 [-0.001, +0.002] | 0.66 → 0.66 | 2.69 → 2.69 | 4.32 → 4.33 | 46.7 → 67.3 | 82.2 |
| short span | 214/216 | 0.9 | 4.02 | 2.74 → 2.74 | +0.001 [-0.001, +0.003] | 0.62 → 0.62 | 2.51 → 2.51 | 4.03 → 4.03 | 43.9 → 54.2 | 79.9 |
| middle span | 216/216 | 0.0 | 4.08 | 2.85 → 2.85 | +0.001 [-0.001, +0.004] | 0.56 → 0.56 | 2.69 → 2.69 | 4.30 → 4.30 | 41.7 → 56.9 | 77.3 |
| long span | 214/216 | 0.9 | 3.96 | 2.64 → 2.64 | -0.002 [-0.005, +0.001] | 0.59 → 0.59 | 2.27 → 2.27 | 4.04 → 4.04 | 53.3 → 62.6 | 82.7 |
| short leg | 213/216 | 1.4 | 4.78 | 3.76 → 3.76 | -0.001 [-0.003, +0.002] | 3.68 → 3.68 | 3.66 → 3.66 | 4.64 → 4.64 | 3.3 → 16.0 | 47.9 |
| middle leg | 215/216 | 0.5 | 1.74 | 1.42 → 1.42 | +0.000 [-0.001, +0.001] | 0.55 → 0.55 | 1.00 → 1.00 | 2.48 → 2.48 | 89.3 → 94.0 | 99.5 |
| long leg | 216/216 | 0.0 | 4.76 | 2.55 → 2.55 | +0.001 [-0.002, +0.004] | -2.42 → -2.42 | 2.43 → 2.43 | 3.40 → 3.40 | 45.8 → 63.4 | 92.1 |
| BMI 18–21 | 161/162 | 0.6 | 4.08 | 2.74 → 2.74 | -0.001 [-0.003, +0.000] | 0.15 → 0.16 | 2.68 → 2.68 | 3.96 → 3.96 | 41.6 → 55.3 | 81.4 |
| BMI 22–29 | 162/162 | 0.0 | 4.01 | 2.65 → 2.65 | -0.001 [-0.003, +0.002] | 0.56 → 0.56 | 2.53 → 2.53 | 3.79 → 3.79 | 47.5 → 56.8 | 84.0 |
| BMI 30–39 | 160/162 | 1.2 | 3.99 | 2.72 → 2.72 | 0.000 [-0.002, +0.002] | 0.68 → 0.68 | 2.35 → 2.35 | 4.28 → 4.28 | 48.1 → 60.6 | 80.0 |
| BMI 45–49 | 161/162 | 0.6 | 4.01 | 2.85 → 2.86 | +0.002 [-0.002, +0.006] | 0.96 → 0.96 | 2.44 → 2.44 | 4.45 → 4.45 | 47.8 → 59.0 | 74.5 |

### Why an extra refusal would be costly

Using the same adverse-decile procedure on these 644 camera returns gives
the following percentages caught / good lost. There were 65 large misses
per length. One frame per stand prevents a within-stand comparison. The
phone was set at 2.6 m with small changes between stands, so the distance
and tilt rows mainly describe measurement variation.

| Warning | Arm span | Hip to ankle |
|---|---:|---:|
| Nearest estimate | 18.5 / 9.2 | 13.8 / 9.7 |
| Most tilt | 15.4 / 9.5 | 13.8 / 9.7 |
| Most knee bend | 3.1 / 10.9 | 12.3 / 9.8 |
| Most elbow bend | 18.5 / 9.2 | 15.4 / 9.5 |
| Largest asymmetry | 21.5 / 8.8 | 15.4 / 9.5 |
| Wrist furthest off level | 12.3 / 9.8 | 10.8 / 10.0 |
| Narrowest shoulders | 15.4 / 9.5 | 7.7 / 10.4 |
| Hips furthest from lens centre | 18.5 / 9.2 | 3.1 / 10.9 |
| Height furthest from 170 cm | 20.0 / 9.0 | 15.4 / 9.5 |
| Raw reading furthest from height mean | 0 / 11.2 | 0 / 11.2 |
| One usable stand of two | 15.4 / 8.1 | 7.7 / 9.0 |
| Largest gap among 587 two-stand results (59 misses) | 8.5 / 10.2 | 8.5 / 10.2 |

The tested decile cut on departure from the height mean removed **zero**
of the worst 65 misses at either length. A consistent reading near the
height mean can be the wrong reading for an unusual build. Removing the
arm checks in the separate leg-only probe recovered just two more legs
here, with 3.65 cm RMS versus 4.20 from height alone. One was in range.
That leaves two refusals in 648 and insufficient evidence for those rescues.

### Additional checks

With simulated depth (same grid, one noise draw at 2 cm SD, seed 849832),
arm RMS went from 3.78 to 3.22 cm and refusals from 4 to 5 of 648. Coverage
fell from 70.2% to 66.3%. The same middle-span regression remained,
+0.570 cm [+0.419, +0.732]. Leg results do not use wrist depth.
The extra refusal was an arm span. When the arm is absent from a saved
result, depth provenance would have to stay consistent with the surviving
length. No depth record was saved by this experiment.

<details>
<summary>Simulated depth by group</summary>

Height RMS uses the rule’s returns. RMS changes use common returns.

#### Arm span with simulated depth

| Group | Returned | No result % | Height RMS | RMS | Paired change [95%] | Bias | Median | P90 | Coverage % |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| All | 644 → 643/648 | 0.6 → 0.8 | 8.42 | 3.78 → 3.22 | -0.558 [-0.710, -0.394] | 1.10 → 1.55 | 2.83 → 2.13 | 6.28 → 5.40 | 70.2 → 66.3 |
| female | 321/324 | 0.9 | 8.37 | 3.84 → 3.34 | -0.503 [-0.678, -0.310] | 1.24 → 1.71 | 2.82 → 2.18 | 6.34 → 5.61 | 69.8 → 65.1 |
| male | 323 → 322/324 | 0.3 → 0.6 | 8.46 | 3.72 → 3.11 | -0.615 [-0.786, -0.442] | 0.96 → 1.40 | 2.84 → 2.06 | 6.08 → 5.19 | 70.6 → 67.4 |
| 140–155 | 215/216 | 0.5 | 8.48 | 2.98 → 2.40 | -0.585 [-0.848, -0.299] | 0.59 → 0.77 | 2.34 → 1.59 | 4.71 → 3.80 | 77.2 → 76.7 |
| 156–184 | 215/216 | 0.5 | 8.40 | 3.74 → 3.16 | -0.579 [-0.827, -0.296] | 1.17 → 1.67 | 2.83 → 2.16 | 6.21 → 5.14 | 71.6 → 66.0 |
| 185–205 | 214 → 213/216 | 0.9 → 1.4 | 8.37 | 4.47 → 3.94 | -0.546 [-0.819, -0.269] | 1.55 → 2.23 | 3.54 → 3.01 | 7.13 → 6.14 | 61.7 → 55.9 |
| short span | 214/216 | 0.9 | 10.09 | 5.10 → 3.80 | -1.305 [-1.475, -1.133] | 4.69 → 2.71 | 4.70 → 2.75 | 7.32 → 6.16 | 38.3 → 53.7 |
| middle span | 216/216 | 0.0 | 3.28 | 2.43 → 3.00 | +0.570 [+0.419, +0.732] | 1.15 → 1.70 | 1.70 → 2.06 | 3.96 → 4.82 | 92.6 → 68.5 |
| long span | 214 → 213/216 | 0.9 → 1.4 | 10.03 | 3.32 → 2.79 | -0.535 [-0.877, -0.170] | -2.54 → 0.24 | 2.45 → 1.78 | 5.07 → 4.83 | 79.4 → 76.5 |
| short leg | 213 → 212/216 | 1.4 → 1.9 | 8.16 | 3.59 → 3.00 | -0.598 [-0.826, -0.351] | 0.78 → 0.99 | 2.43 → 1.80 | 5.90 → 4.82 | 74.6 → 71.2 |
| middle leg | 215/216 | 0.5 | 8.48 | 3.79 → 3.13 | -0.659 [-0.918, -0.421] | 0.99 → 1.47 | 2.83 → 1.90 | 5.88 → 4.96 | 68.8 → 69.3 |
| long leg | 216/216 | 0.0 | 8.59 | 3.94 → 3.51 | -0.431 [-0.715, -0.106] | 1.54 → 2.19 | 3.10 → 2.61 | 6.53 → 5.65 | 67.1 → 58.3 |
| BMI 18–21 | 161 → 160/162 | 0.6 → 1.2 | 8.34 | 3.77 → 3.15 | -0.631 [-0.866, -0.388] | 1.09 → 1.47 | 2.89 → 1.96 | 6.08 → 5.41 | 68.3 → 65.6 |
| BMI 22–29 | 162/162 | 0.0 | 8.44 | 3.80 → 3.17 | -0.629 [-0.902, -0.365] | 1.12 → 1.55 | 2.79 → 2.06 | 6.39 → 5.28 | 71.6 → 66.0 |
| BMI 30–39 | 160/162 | 1.2 | 8.51 | 3.64 → 3.14 | -0.502 [-0.723, -0.250] | 0.98 → 1.35 | 2.70 → 2.25 | 5.84 → 4.96 | 71.2 → 68.1 |
| BMI 45–49 | 161/162 | 0.6 | 8.38 | 3.90 → 3.42 | -0.473 [-0.743, -0.209] | 1.23 → 1.84 | 2.83 → 2.22 | 6.52 → 5.61 | 69.6 → 65.2 |

</details>

For a final check I kept the rule fixed on 108 of the same bodies, one
per scene, each under 12 changes to the original visit. These are 1,296
visits, still only 108 bodies. Near and far set distance to 2.05 and 3.2 m
before stand jitter. Tilt sets 2.5°, dim lowers exposure by 1.5 stops,
shirt swaps the fitted top for a T-shirt, and waist changes the rendered
surface. The tone numbers are synthetic colours (control 4). They do not
identify ancestry or establish performance across real skin tones. The
comparison within each row uses the same images for both methods.

The first waist variation also moved the hands. I used only its corrected
trunk-only replacement. Under dim lighting arm RMS fell from 4.16 to 3.56
cm, but refusals rose from 3 to 4 of 108 and coverage reached only 66.3%.
For synthetic tone 7, both methods withheld 18 arm and 17 leg results
out of 108. None of the 12 repeat conditions reached 75% leg coverage.
Height RMS in these comparisons uses the rule's returns. No further
adjustment was made.

<details>
<summary>Individual repeat conditions</summary>

#### Arm span on repeated visits

| Group | Returned | No result % | Height RMS | RMS | Paired change [95%] | Bias | Median | P90 | Coverage % |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| near | 105/108 | 2.8 | 8.88 | 4.05 → 3.56 | -0.489 [-0.662, -0.286] | 0.38 → 0.49 | 3.28 → 2.15 | 6.50 → 5.88 | 66.7 → 70.5 |
| far | 108 → 107/108 | 0.0 → 0.9 | 8.90 | 3.70 → 2.82 | -0.890 [-1.107, -0.661] | 0.57 → 0.91 | 3.09 → 2.12 | 5.52 → 4.54 | 68.5 → 76.6 |
| tilt | 106/108 | 1.9 | 8.93 | 3.98 → 3.27 | -0.711 [-0.964, -0.457] | 0.71 → 1.05 | 2.99 → 2.02 | 6.27 → 5.28 | 67.0 → 73.6 |
| dim | 105 → 104/108 | 2.8 → 3.7 | 8.79 | 4.16 → 3.56 | -0.569 [-0.801, -0.336] | 1.19 → 1.73 | 3.22 → 2.72 | 6.51 → 5.91 | 64.8 → 66.3 |
| shirt | 108/108 | 0.0 | 8.91 | 3.98 → 3.28 | -0.694 [-0.957, -0.429] | 0.67 → 1.11 | 3.15 → 2.22 | 5.82 → 5.07 | 67.6 → 70.4 |
| waist | 107/108 | 0.9 | 8.94 | 3.94 → 3.19 | -0.746 [-1.010, -0.475] | 0.56 → 0.94 | 3.16 → 1.92 | 5.78 → 4.95 | 70.1 → 74.8 |
| tone1 | 107/108 | 0.9 | 8.87 | 4.10 → 3.49 | -0.613 [-0.872, -0.340] | 0.78 → 1.21 | 3.26 → 2.23 | 6.21 → 5.49 | 65.4 → 69.2 |
| tone2 | 108/108 | 0.0 | 8.91 | 3.92 → 3.19 | -0.730 [-0.987, -0.471] | 0.64 → 1.04 | 3.02 → 2.05 | 5.95 → 4.77 | 66.7 → 70.4 |
| tone3 | 108/108 | 0.0 | 8.91 | 3.91 → 3.11 | -0.798 [-1.066, -0.529] | 0.49 → 0.82 | 3.15 → 2.08 | 5.68 → 4.84 | 65.7 → 73.1 |
| tone5 | 107/108 | 0.9 | 8.94 | 4.05 → 3.43 | -0.620 [-0.843, -0.386] | 0.85 → 1.30 | 3.18 → 2.30 | 6.26 → 5.40 | 65.4 → 67.3 |
| tone6 | 101/108 | 6.5 | 8.95 | 4.00 → 3.37 | -0.630 [-0.843, -0.403] | 0.73 → 1.12 | 3.14 → 2.40 | 6.32 → 5.62 | 69.3 → 72.3 |
| tone7 | 90/108 | 16.7 | 8.95 | 4.00 → 3.38 | -0.614 [-0.872, -0.370] | 0.39 → 0.74 | 3.13 → 2.19 | 6.18 → 5.22 | 71.1 → 74.4 |

#### Hip to ankle on repeated visits

| Group | Returned | No result % | Height RMS | RMS | Paired change [95%] | Bias | Median | P90 | Coverage % |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| near | 105/108 | 2.8 | 3.82 | 2.63 → 2.64 | +0.001 [-0.002, +0.004] | 0.81 → 0.81 | 2.17 → 2.17 | 4.08 → 4.08 | 52.4 → 70.5 |
| far | 108/108 | 0.0 | 3.82 | 2.53 → 2.53 | +0.001 [-0.000, +0.003] | 0.35 → 0.36 | 2.20 → 2.20 | 3.73 → 3.73 | 52.8 → 64.8 |
| tilt | 106/108 | 1.9 | 3.84 | 2.54 → 2.54 | -0.001 [-0.006, +0.004] | 0.40 → 0.40 | 2.28 → 2.28 | 3.91 → 3.86 | 51.9 → 65.1 |
| dim | 107/108 | 0.9 | 3.83 | 2.81 → 2.80 | -0.002 [-0.005, +0.001] | 0.86 → 0.86 | 2.59 → 2.60 | 4.45 → 4.42 | 45.8 → 57.0 |
| shirt | 108/108 | 0.0 | 3.82 | 2.60 → 2.60 | -0.002 [-0.007, +0.002] | -0.45 → -0.45 | 2.02 → 2.02 | 4.16 → 4.16 | 54.6 → 63.9 |
| waist | 107/108 | 0.9 | 3.81 | 2.69 → 2.69 | +0.000 [-0.004, +0.005] | 0.75 → 0.75 | 2.27 → 2.27 | 4.06 → 4.06 | 51.4 → 62.6 |
| tone1 | 108/108 | 0.0 | 3.82 | 2.50 → 2.50 | -0.001 [-0.003, +0.001] | 0.32 → 0.32 | 2.34 → 2.33 | 3.67 → 3.67 | 51.9 → 63.0 |
| tone2 | 108/108 | 0.0 | 3.82 | 2.51 → 2.51 | +0.002 [-0.000, +0.004] | 0.30 → 0.31 | 2.27 → 2.27 | 3.70 → 3.73 | 52.8 → 65.7 |
| tone3 | 108/108 | 0.0 | 3.82 | 2.52 → 2.52 | +0.001 [+0.000, +0.004] | 0.40 → 0.40 | 2.36 → 2.36 | 3.82 → 3.82 | 52.8 → 65.7 |
| tone5 | 107/108 | 0.9 | 3.80 | 2.57 → 2.57 | -0.001 [-0.005, +0.002] | 0.68 → 0.68 | 2.19 → 2.19 | 3.99 → 3.99 | 55.1 → 66.4 |
| tone6 | 101/108 | 6.5 | 3.81 | 2.65 → 2.65 | -0.001 [-0.003, +0.002] | 0.73 → 0.74 | 2.16 → 2.15 | 3.99 → 3.99 | 52.5 → 64.4 |
| tone7 | 91/108 | 15.7 | 3.79 | 2.66 → 2.65 | -0.002 [-0.007, +0.003] | 0.54 → 0.54 | 2.22 → 2.22 | 4.16 → 4.16 | 53.8 → 67.0 |

</details>

## What the current checks can miss

I ran the estimator at `9edf8f4c` on projected joints from the
[geometry test fixture](../../apps/form/src/body/__tests__/photoGeometry.test.cjs).
These are arithmetic checks with known inputs. They say nothing about how often the
pose reader invents a joint, or how a particular person can stand.

- Two front stands at 175 cm with arm chains of 0.86 and 1.03 times the nose-to-ankle
  span and unchanged legs pass together. The raw spans differ by about 33 cm.
  The result is 180.8 cm with a 176.6–185.1 cm interval. The agreement check looks
  only at torso divided by leg. The proposed difference check would withhold
  the arm span and keep the leg here. Conversely, changing the fixture's `leg` from 0.86
  to 1.02 across stands loses **both** lengths with `views_disagree`.
- At 175 cm the raw estimate can differ from the height average by up to
  `4 × hypot(population SD, unrounded reading error)`. That is 28.54 cm for one
  arm reading, 26.54 cm for two and 12.55 cm for either leg estimate. I projected
  both signs at 0.1 cm inside and outside each limit, with a level camera 2.6 m away.
  Only the affected length disappears outside. A plausible reading can still have
  a misleading range. For example, feed in raw values three population SD above
  average and suppose they are exactly right. After two identical stands the arm
  range ends at 192.0 cm for a 194.6 cm input and the leg range ends at 89.7 cm
  for 90.5 cm. The low extremes also fall outside. The check cannot distinguish
  unusual proportions from bad landmarks. Typed heights 135 and 215 cm work in
  the reference pose, while 134.9 and 215.1 cm return only camera ratios.
- On **either** side, removing elbow and wrist, knee and ankle, or just the ankle
  returns `missing_landmarks`. Lowering one elbow and wrist by 0.065 and 0.13 image
  heights returns `arms_position`. Moving one knee out by 0.06 image widths returns
  `knees_bent`. Each refuses the whole scan. An absent ankle removes part of the
  shared scale. A bent knee can shorten standing height in the image, compromising
  even arm span. I would withhold both in those cases. A front view can miss a
  bend toward the camera.

## What a partial result would need

The [API](../../services/api/src/body/schemas.ts) accepts one length, but all four
camera ratios are required. When an arm is out of view there is no honest wrist
span or upper-arm-to-forearm ratio to save. The [live guide](../../apps/form/src/body/capture/guide.ts)
also checks the full pose before capture. Supporting that case would need a way to
proceed with a partial pose and either an unsaved result or a change to the ratio
contract and readers. Never substitute a guessed point or a population ratio.

[ScanRows](../../apps/form/src/body/ScanResult.tsx) omits a missing length silently
and shows camera ratios when both lengths are absent. A partial refusal needs an
explanation of which length is unavailable. Existing landmark, arm, knee and
round guidance can help with a temporary obstruction, position or inconsistent
stands. The prompts to straighten or raise a limb may be impossible to follow.
Limb difference or restricted movement needs a way to finish without another
attempt and wording that does not assume a pose is possible. No wording or
screen changes are included here.
