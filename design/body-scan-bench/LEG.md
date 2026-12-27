# Hip-to-ankle length across body types

**Keep the current estimate.** Giving the scan more weight reduced the short-leg RMS miss from 3.76 to 3.68 cm on the stress grid.
It also increased error for ordinary leg proportions and shorter adults. Correcting for size helped the larger
survey-based drawings but increased the underestimate for long legs. Refusals were identical throughout. No candidate went to a
reserved set. The app, saved correction versions and range rules stay unchanged.

## Why a bigger correction can hurt

At fixed height, a centimetre of target difference in the drawing produced just **0.62 cm** in the raw scan on the grid
and **0.75 cm** on the ordinary survey draw. The app then retained about 57% of that reading's departure from average.
But dividing by the slope alone also amplifies noise. An ordinary leg can look short when Vision puts the hip too low.
Moving all such estimates down increases some errors.

Three separate experiments used exactly the same accepted legs from `9edf8f4c`. Lengths are in cm.
The target is the sum of thigh and shin, never an inseam measurement.

1. **Gain.** Subtract the app's height mean `0.4705 × height + 1.13` from both target and rounded raw reading
   to get x and y. Fit y on x, height and a constant on the ordinary development drawings. With slope s = 0.7510,
   RMS noise e = 1.860 for y − sx and population spread p = 2.33, the single multiplier
   `s p² / (s² p² + e²)` is **0.6252**. It combines inverse slope with the usual weight for noise e/s.
   Use mean + multiplier × y. Include level error in e because there is no transferable height or intercept correction.
   The raw height coefficient even changes sign between ordinary and stress drawings (−0.083 vs +0.016).
   Neither the grid's inflated spread (4.02) nor its minimum error sets this gain.
2. **Weight.** Both [matched surfaces](SECOND-MODEL.md) showed about 2 cm of hip rise from simulated BMI 25 to 46.
   As an isolated test subtract `0.850 × 2 × (BMI − 25) / 21` from the saved raw reading, round to tenths and
   blend as usual. Zero adjustment outside 25–46 inclusive, or without usable weight and height. This tests a linear
   interpolation between two simulated endpoints. The grid provides a nominal BMI band and a value sampled
   inside it. Girth targets drive its shape, so the sampled value is only a proxy. Ordinary drawings use survey weight.
   The scan already requests the account for height. `readSavedHeight` discards the available profile weight and
   `GuidedPhoto` passes only height into analysis. The study used no accounts and changed no capture code.
3. **Shoulder breadth.** Replace BMI in that test with a prediction using only the distance between the shoulders
   divided by nose-to-ankle height after lens and level correction. Use the median in each stand and mean over stands.
   The ordinary fit was `20.81 + 24.70 × share`. Correlation with BMI was only 0.13 there, against 0.56
   on the grid. This new size test avoids the previously rejected hip-width clothing correction.

The gain raised RMS for the middle leg group on the grid and for the 350 ordinary readings within one population SD
(+0.060, paired 95% interval +0.047 to +0.073). Among ordinary drawings with BMI ≥30, weight reduced RMS by
0.117 (0.049 to 0.180). But it added 0.173 (0.146 to 0.203) for long legs on the grid and 0.063 (0.037 to 0.093)
for ordinary drawings more than one SD above the mean. Shoulder breadth also hurt both long-leg groups. We stopped
there. No change cleared the rule of improving the worst group with no clear loss elsewhere.

## Is there another point that locates the hip?

The grid separates leg length from span and girth, which ordinary survey bodies do not. It allows a check of
whether a landmark adds information specifically at the extremes. After removing height and the raw leg reading
from both target and cue by linear regression, these were the remaining correlations.

| Levelled cue as a share of nose-to-ankle height | Ordinary | Grid |
|---|---:|---:|
| Mean knee height above ankle | +0.10 | −0.02 |
| Mean shoulder height above ankle | −0.004 | −0.23 |
| Mid-shoulder to mid-hip distance | −0.006 | −0.24 |
| Shoulder breadth | +0.24 | −0.19 |

The grid constrains head and foot allowance and shortens the torso as the leg grows. Its stronger torso relationship
does not transfer. Knee height was weak once the scan was known. We did not fit new corrections from these results,
repeat the segment split or change any raw ratio. See the [earlier rejected tests](RESULTS.md).

## What would an 80% range need to cover?

Empirical 80th percentile absolute misses of the current estimate, in cm on either side. Counts are returned visits.

| Group | Ordinary n | Half-width | Grid n | Half-width |
|---|---:|---:|---:|---:|
| All | 514 | 2.28 | 644 | 3.60 |
| True deviation below −3.5 | 30 | 3.63 | 213 | 4.35 |
| True deviation above +3.5 | 40 | 3.61 | 216 | 3.11 |
| Absolute raw deviation <1 | 152 | 2.25 | 137 | 3.98 |
| Absolute raw deviation 1 to <3 | 243 | 2.37 | 266 | 3.90 |
| Absolute raw deviation ≥3 | 119 | 2.21 | 241 | 3.10 |

A short **true** leg needs much more room than an ordinary one. The app only sees the **reading**. A reading near
average can hide a large miss, especially on the grid. Widening only far-from-average readings would miss those
people. A universal ±4.35 would overcover ordinary drawings. These are diagnostics for range calibration.

## Does the slope survive a change of body model?

Yes, on a shared skeleton. In the full ordinary draw the fixed-height slope was 0.751 [0.691, 0.809].
On the grid it was 0.622 [0.605, 0.639]. On the matched drawings below we can change just the leg and
compensate at the torso. For each pair with both legs returned, divide the difference in raw readings by the
9.5 cm difference in target length. Resample the paired skeletons for the interval (5,000 draws, seed 917).

| Surface | Simulated BMI | Paired skeletons | Mean slope [95% interval] |
|---|---:|---:|---:|
| MHR | 25 | 18/20 | 0.691 [0.658, 0.722] |
| MHR | 46 | 15/20 | 0.674 [0.640, 0.712] |
| Anny | 25 | 16/20 | 0.640 [0.605, 0.678] |
| Anny | 46 | 17/20 | 0.707 [0.659, 0.758] |

Both models agree about the cost of raising the gain. It improved the short and long groups but increased RMS
at the exact mean by 0.080 on MHR and 0.123 on Anny. The weight adjustment added 0.407 and 0.396 respectively
on long legs. A shift of the hip landmark alone cannot tell us how much to change the final estimate.

We repeated the [second-model recipe](SECOND-MODEL.md) with its first 20 development skeletons and just the
25 and 46 volume targets. Before fitting, set thigh plus shin to the height mean with an offset of −4.75, 0 or +4.75,
preserving their ratio. Subtract the change from torso length. Reuse the original person's seed, camera, clothes
and pose draws across all six variants. Two stands per variant on each surface give 480 front images.
Use the existing two-stand estimate with shadow rescue. The short, middle and long variants represent 20 people
repeated at two sizes per surface. Height alone is exact for the middle variant by construction. Anny changes the
surface, while joint targets, pose engine, volume assumptions, renderer and reader remain shared.

## What the public recordings say

The raw slope at fixed height was **0.68 [0.21, 1.10]** standing still and **0.71 [0.04, 1.04]** with arms out.
Both intervals include 1. The gain changed RMS by −0.026 [−0.104, +0.030] and −0.014 [−0.124, +0.089].
The direction agrees with the drawings, but the evidence is too weak to establish that the gain helps people.
The median miss with arms out went up from 1.05 to 1.15. Weight changed only three still estimates and two arms-out
estimates, too few to judge larger bodies. No adjustment was fitted on the recordings.

We reran the real-data steps of the [bench](README.md) with [COMFI v5](https://zenodo.org/records/18163808)
(Chalabi et al., [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)). There were 316 frames from
17 adults with unambiguous camera calibration, including 15 with usable arms-out poses. These groups overlap.
Use the ordinary crop from `real.py` with no mirror or shadow retry. Reference lengths use the static marker
centres. The bench reprojects points using known joint depths and straightens the arms for the still comparison.
This is a favourable camera setup. The current leg RMS reproduced the published 1.63 and 1.46.
The standing height-only result here is 2.07 with the frozen app height line. The older bench reports
2.06 using a line recalculated from the development survey.

## Reading the tables

Every cell in a method column gives **signed bias / RMS / median absolute miss / p90 absolute miss / coverage %**.
Positive bias means too long. Each challenger then gives its paired RMS change from current and 95% interval.
Negative change helps. Height RMS uses only the same returned legs. None includes refusals and withheld lengths.
Every comparison is after acceptance, so the paired change in none is exactly 0 percentage points [0, 0].
Coverage uses the unchanged app half-width centred on each estimate. These trials isolate point error.

- Stress tests use all 648 primary [`types-dev` visits](BODY-TYPES.md), two front stands and the usual shadow rescue. Groups overlap.
  Height bands are cm and the four groups starting at 18, 22, 30 and 45 are nominal BMI bands.
  Short and long legs are 3.5–6 cm from the height mean. Sizes are simulated. Grid frequencies say nothing about prevalence.
- “Natural” pools the original front-view `dev` (three frames), `dev-more` (one) and first two stands of
  `dev-rounds` (one each), with the same rescue. There are 580 visits from 561 survey IDs, 514 returned from 499 IDs.
  Subgroups below use those visits. The three repeat renders are separate checks, excluded from fitting and totals.
  Five returned estimates differed between renders of `dev-more`. The days set has six visits per person, and the older
  wall pose is a separate check only. The ordinary targets still come from simulated joint centres.
- For those survey sets use five folds by person. Sort distinct sex-prefixed development IDs from all five sets,
  take index modulo five, and omit that fold's IDs when fitting the gain and shoulder proxy on the three primary sets.
  Use the full ordinary fit elsewhere. No row from a reserved test contributes to either fit.
- Percentile intervals use 5,000 paired draws with replacement of whole represented scenes on the grid and
  people otherwise, retaining repeated successful readings together (NumPy seed 77513, restarted per group).
  Fits stay fixed in these draws. Regression slope intervals use the same units with seed 917 and refit the regression.
  These exploratory intervals describe sampling variation within each source. They do not cover differences
  between renderers, populations or devices, or adjust for multiple comparisons.
- Resampling individual returned people on the grid gave the same decisions. For the gain, the short-leg
  RMS change interval was [−0.101, −0.065] and the middle interval was [+0.005, +0.051]. For weight and
  breadth the long-leg intervals were [+0.136, +0.211] and [+0.059, +0.066].

### Stress grid

| Group | Returned (none) | Height RMS | Current | Gain | Weight | Breadth |
|---|---|---|---|---|---|---|
| Grid | 644/648 (0.6%) | 4.02 | +0.59/2.74/2.49/4.18/46.3 | +0.68/2.65/2.33/3.99/50.2 -0.097 [-0.112,-0.081] | +0.41/2.72/2.57/3.99/43.9 -0.027 [-0.044,-0.009] | +0.52/2.73/2.50/4.13/45.8 -0.015 [-0.018,-0.011] |
| Female | 321/324 (0.9%) | 4.01 | +0.54/2.70/2.37/4.20/49.2 | +0.63/2.59/2.20/4.06/53.0 -0.101 [-0.119,-0.083] | +0.36/2.68/2.48/3.98/45.5 -0.013 [-0.038,+0.014] | +0.47/2.68/2.39/4.13/48.3 -0.013 [-0.017,-0.008] |
| Male | 323/324 (0.3%) | 4.03 | +0.64/2.79/2.59/4.14/43.3 | +0.73/2.70/2.50/3.97/47.4 -0.092 [-0.111,-0.074] | +0.47/2.75/2.64/3.99/42.4 -0.040 [-0.065,-0.017] | +0.57/2.78/2.62/4.10/43.3 -0.016 [-0.020,-0.013] |
| 140–155 | 215/216 (0.5%) | 4.07 | +0.44/2.59/2.33/3.82/46.0 | +0.43/2.61/2.36/3.84/44.7 +0.023 [+0.018,+0.029] | +0.24/2.57/2.41/3.77/43.7 -0.014 [-0.061,+0.034] | +0.36/2.57/2.29/3.81/44.7 -0.017 [-0.031,-0.002] |
| 156–184 | 215/216 (0.5%) | 3.96 | +0.67/2.75/2.48/4.05/46.0 | +0.75/2.65/2.33/3.94/51.6 -0.096 [-0.116,-0.078] | +0.50/2.70/2.57/3.98/41.9 -0.048 [-0.091,-0.002] | +0.60/2.73/2.50/4.00/46.0 -0.015 [-0.026,-0.003] |
| 185–205 | 214/216 (0.9%) | 4.03 | +0.66/2.89/2.69/4.32/46.7 | +0.85/2.68/2.28/4.11/54.2 -0.210 [-0.253,-0.168] | +0.50/2.87/2.72/4.19/46.3 -0.019 [-0.055,+0.019] | +0.60/2.88/2.74/4.28/46.7 -0.012 [-0.021,-0.003] |
| Short span | 214/216 (0.9%) | 4.02 | +0.62/2.74/2.51/4.03/43.9 | +0.72/2.66/2.34/3.98/48.6 -0.085 [-0.121,-0.052] | +0.46/2.71/2.58/3.95/42.1 -0.028 [-0.065,+0.010] | +0.55/2.73/2.55/3.95/43.9 -0.012 [-0.023,-0.001] |
| Middle span | 216/216 (0.0%) | 4.08 | +0.56/2.85/2.69/4.30/41.7 | +0.64/2.75/2.52/4.19/45.4 -0.098 [-0.129,-0.067] | +0.39/2.81/2.72/4.05/42.1 -0.042 [-0.087,+0.001] | +0.50/2.84/2.71/4.25/42.6 -0.014 [-0.025,-0.002] |
| Long span | 214/216 (0.9%) | 3.96 | +0.59/2.64/2.27/4.04/53.3 | +0.68/2.53/2.07/3.91/56.5 -0.107 [-0.141,-0.076] | +0.39/2.63/2.44/3.98/47.7 -0.009 [-0.053,+0.038] | +0.52/2.62/2.30/3.99/50.9 -0.018 [-0.030,-0.004] |
| Short leg | 213/216 (1.4%) | 4.78 | +3.68/3.76/3.66/4.64/3.3 | +3.59/3.68/3.60/4.64/4.2 -0.083 [-0.105,-0.062] | +3.50/3.59/3.55/4.48/6.6 -0.172 [-0.204,-0.142] | +3.61/3.69/3.61/4.55/4.2 -0.066 [-0.069,-0.062] |
| Middle leg | 215/216 (0.5%) | 1.74 | +0.55/1.42/1.00/2.48/89.3 | +0.64/1.45/1.03/2.51/88.8 +0.028 [+0.005,+0.055] | +0.39/1.38/1.05/2.41/91.2 -0.037 [-0.074,-0.000] | +0.48/1.39/1.00/2.39/89.8 -0.027 [-0.034,-0.019] |
| Long leg | 216/216 (0.0%) | 4.76 | -2.42/2.55/2.43/3.40/45.8 | -2.15/2.34/2.20/3.27/56.9 -0.210 [-0.254,-0.167] | -2.60/2.72/2.71/3.53/33.8 +0.173 [+0.146,+0.203] | -2.48/2.61/2.49/3.45/43.1 +0.062 [+0.059,+0.066] |
| 18–21 | 161/162 (0.6%) | 4.08 | +0.15/2.74/2.68/3.96/41.6 | +0.19/2.61/2.49/3.82/46.6 -0.127 [-0.150,-0.105] | +0.15/2.74/2.68/3.96/41.6 +0.000 [+0.000,+0.000] | +0.10/2.74/2.68/3.91/42.2 -0.002 [-0.005,+0.001] |
| 22–29 | 162/162 (0.0%) | 4.01 | +0.56/2.65/2.53/3.79/47.5 | +0.64/2.55/2.31/3.73/50.0 -0.102 [-0.123,-0.078] | +0.51/2.64/2.57/3.77/46.3 -0.010 [-0.019,-0.001] | +0.50/2.64/2.51/3.77/46.3 -0.011 [-0.015,-0.006] |
| 30–39 | 160/162 (1.2%) | 3.99 | +0.68/2.72/2.35/4.28/48.1 | +0.77/2.63/2.19/4.15/54.4 -0.098 [-0.122,-0.074] | +0.25/2.66/2.52/3.99/43.1 -0.065 [-0.096,-0.034] | +0.61/2.71/2.47/4.24/47.5 -0.017 [-0.022,-0.011] |
| 45–49 | 161/162 (0.6%) | 4.01 | +0.96/2.85/2.44/4.45/47.8 | +1.11/2.79/2.35/4.39/49.7 -0.062 [-0.089,-0.033] | +0.74/2.82/2.56/4.21/44.7 -0.033 [-0.093,+0.026] | +0.88/2.83/2.44/4.32/47.2 -0.028 [-0.035,-0.021] |

### Survey proportions

| Group | Returned (none) | Height RMS | Current | Gain | Weight | Breadth |
|---|---|---|---|---|---|---|
| Natural | 514/580 (11.4%) | 2.34 | +0.34/1.72/1.18/2.81/81.1 | +0.35/1.72/1.17/2.78/81.5 -0.006 [-0.020,+0.008] | +0.22/1.69/1.13/2.67/82.5 -0.030 [-0.045,-0.016] | +0.26/1.71/1.16/2.77/80.9 -0.013 [-0.020,-0.006] |
| dev | 99/120 (17.5%) | 2.08 | +0.61/1.58/0.96/2.68/82.8 | +0.64/1.58/1.05/2.71/83.8 +0.008 [-0.021,+0.037] | +0.50/1.53/0.95/2.55/83.8 -0.050 [-0.079,-0.019] | +0.54/1.55/0.98/2.68/82.8 -0.026 [-0.039,-0.011] |
| dev-more | 358/400 (10.5%) | 2.35 | +0.31/1.71/1.16/2.82/81.0 | +0.32/1.70/1.18/2.79/81.3 -0.011 [-0.028,+0.005] | +0.20/1.69/1.14/2.77/82.7 -0.028 [-0.045,-0.011] | +0.23/1.70/1.16/2.78/80.7 -0.013 [-0.021,-0.004] |
| dev-rounds | 57/60 (5.0%) | 2.71 | +0.02/1.99/1.39/3.03/78.9 | +0.05/1.99/1.38/3.20/78.9 +0.001 [-0.041,+0.044] | -0.10/1.97/1.36/3.01/78.9 -0.019 [-0.060,+0.021] | -0.05/1.99/1.37/2.99/78.9 +0.003 [-0.018,+0.025] |
| Repeat dev | 99/120 (17.5%) | 2.08 | +0.61/1.58/0.96/2.68/82.8 | +0.64/1.58/1.05/2.71/83.8 +0.008 [-0.021,+0.037] | +0.50/1.53/0.95/2.55/83.8 -0.050 [-0.079,-0.019] | +0.54/1.55/0.98/2.68/82.8 -0.026 [-0.039,-0.011] |
| Repeat dev-more | 358/400 (10.5%) | 2.35 | +0.31/1.71/1.16/2.82/81.0 | +0.32/1.70/1.18/2.79/81.3 -0.011 [-0.028,+0.005] | +0.20/1.69/1.12/2.77/82.7 -0.028 [-0.045,-0.011] | +0.23/1.70/1.16/2.78/80.7 -0.013 [-0.021,-0.004] |
| Repeat dev-rounds | 57/60 (5.0%) | 2.71 | +0.02/1.99/1.39/3.03/78.9 | +0.05/1.99/1.38/3.20/78.9 +0.001 [-0.041,+0.044] | -0.10/1.97/1.36/3.01/78.9 -0.019 [-0.060,+0.021] | -0.05/1.99/1.37/2.99/78.9 +0.003 [-0.018,+0.025] |
| dev-days | 126/144 (12.5%) | 1.98 | +0.32/1.52/1.18/2.39/88.9 | +0.32/1.54/1.17/2.42/88.1 +0.013 [-0.024,+0.048] | +0.17/1.49/1.08/2.45/88.9 -0.035 [-0.104,+0.035] | +0.25/1.51/1.19/2.46/88.1 -0.011 [-0.035,+0.017] |
| dev-wall | 190/200 (5.0%) | 2.19 | +0.54/1.65/1.13/2.76/80.5 | +0.56/1.65/1.16/2.73/81.6 -0.009 [-0.033,+0.013] | +0.42/1.61/1.09/2.64/81.6 -0.046 [-0.074,-0.020] | +0.46/1.63/1.07/2.70/80.5 -0.023 [-0.034,-0.012] |
| Female | 263/290 (9.3%) | 2.26 | +0.30/1.68/1.15/2.68/82.5 | +0.37/1.69/1.12/2.70/82.9 +0.010 [-0.005,+0.025] | +0.23/1.68/1.11/2.64/82.5 -0.003 [-0.017,+0.011] | +0.22/1.67/1.13/2.74/82.1 -0.012 [-0.023,-0.000] |
| Male | 251/290 (13.4%) | 2.42 | +0.37/1.76/1.22/2.84/79.7 | +0.33/1.74/1.23/2.81/80.1 -0.023 [-0.046,-0.000] | +0.21/1.71/1.16/2.75/82.5 -0.058 [-0.083,-0.034] | +0.30/1.75/1.22/2.79/79.7 -0.014 [-0.023,-0.005] |
| H <160 | 77/91 (15.4%) | 2.27 | +1.04/1.99/1.34/3.19/72.7 | +1.08/2.01/1.35/3.21/72.7 +0.029 [+0.015,+0.047] | +0.97/1.96/1.30/3.19/75.3 -0.025 [-0.053,-0.002] | +0.94/1.94/1.24/3.09/74.0 -0.050 [-0.066,-0.032] |
| H 160–180 | 375/409 (8.3%) | 2.35 | +0.33/1.63/1.18/2.70/82.4 | +0.35/1.62/1.15/2.70/83.2 -0.014 [-0.029,+0.002] | +0.22/1.59/1.11/2.58/83.5 -0.040 [-0.057,-0.022] | +0.26/1.62/1.15/2.70/81.9 -0.010 [-0.018,-0.002] |
| H >180 | 62/80 (22.5%) | 2.37 | -0.52/1.90/1.10/3.68/83.9 | -0.55/1.89/1.03/3.64/82.3 -0.014 [-0.078,+0.049] | -0.67/1.91/1.05/3.68/85.5 +0.008 [-0.040,+0.057] | -0.57/1.92/1.13/3.78/83.9 +0.018 [+0.004,+0.030] |
| Leg <−2.33 | 81/84 (3.6%) | 3.66 | +2.35/2.60/2.48/3.60/46.9 | +2.25/2.53/2.32/3.61/50.6 -0.062 [-0.092,-0.034] | +2.19/2.46/2.20/3.60/55.6 -0.135 [-0.173,-0.101] | +2.27/2.52/2.37/3.54/49.4 -0.072 [-0.078,-0.065] |
| Within SD | 350/392 (10.7%) | 1.26 | +0.38/1.29/0.87/2.17/91.7 | +0.39/1.35/0.93/2.21/90.6 +0.060 [+0.047,+0.073] | +0.27/1.26/0.87/2.17/92.6 -0.024 [-0.039,-0.008] | +0.30/1.27/0.86/2.10/91.4 -0.017 [-0.026,-0.009] |
| Leg >2.33 | 83/104 (20.2%) | 3.78 | -1.82/2.19/1.77/3.63/69.9 | -1.66/2.08/1.66/3.51/73.5 -0.114 [-0.150,-0.081] | -1.89/2.25/1.81/3.68/66.3 +0.063 [+0.037,+0.093] | -1.89/2.25/1.83/3.69/67.5 +0.060 [+0.053,+0.067] |
| BMI <25 | 190/214 (11.2%) | 2.45 | +0.06/1.84/1.13/3.10/78.9 | +0.10/1.85/1.20/3.07/78.4 +0.007 [-0.014,+0.028] | +0.06/1.84/1.13/3.10/78.9 +0.000 [+0.000,+0.000] | -0.01/1.84/1.16/3.04/78.4 -0.002 [-0.015,+0.010] |
| 25–<30 | 232/264 (12.1%) | 2.26 | +0.38/1.60/1.17/2.67/84.1 | +0.38/1.59/1.17/2.63/85.3 -0.008 [-0.033,+0.016] | +0.26/1.58/1.13/2.57/84.1 -0.023 [-0.040,-0.006] | +0.30/1.59/1.15/2.66/83.6 -0.015 [-0.026,-0.004] |
| BMI ≥30 | 92/102 (9.8%) | 2.33 | +0.81/1.75/1.22/2.84/78.3 | +0.80/1.72/1.16/2.79/78.3 -0.032 [-0.057,-0.008] | +0.47/1.63/1.12/2.50/85.9 -0.117 [-0.180,-0.049] | +0.74/1.72/1.23/2.74/79.3 -0.032 [-0.045,-0.018] |

### Matched surfaces

| Group | Returned (none) | Height RMS | Current | Gain | Weight | Breadth |
|---|---|---|---|---|---|---|
| MHR all | 105/120 (12.5%) | 3.88 | +0.10/2.56/2.31/3.91/49.5 | +0.08/2.46/2.18/3.78/57.1 -0.101 [-0.128,-0.078] | -0.36/2.53/2.30/3.83/50.5 -0.029 [-0.107,+0.045] | -0.02/2.55/2.30/3.86/51.4 -0.003 [-0.019,+0.012] |
| MHR short | 37/40 (7.5%) | 4.75 | +2.93/3.05/2.82/4.03/24.3 | +2.75/2.91/2.66/3.96/45.9 -0.144 [-0.193,-0.102] | +2.45/2.57/2.40/3.49/40.5 -0.488 [-0.521,-0.438] | +2.81/2.94/2.74/3.91/35.1 -0.112 [-0.122,-0.102] |
| MHR mid | 35/40 (12.5%) | 0.00 | -0.00/0.88/0.65/1.41/100.0 | -0.01/0.96/0.68/1.60/100.0 +0.080 [+0.059,+0.101] | -0.45/0.84/0.65/1.22/100.0 -0.039 [-0.243,+0.131] | -0.12/0.88/0.56/1.38/100.0 +0.000 [-0.040,+0.040] |
| MHR long | 33/40 (17.5%) | 4.75 | -2.97/3.09/2.95/3.94/24.2 | -2.81/2.95/2.80/3.85/24.2 -0.134 [-0.172,-0.103] | -3.41/3.49/3.41/4.43/9.1 +0.407 [+0.351,+0.446] | -3.09/3.20/3.10/4.05/18.2 +0.111 [+0.102,+0.120] |
| MHR 25 | 56/60 (6.7%) | 3.86 | -0.38/2.50/2.30/3.78/50.0 | -0.43/2.39/2.14/3.66/60.7 -0.106 [-0.134,-0.081] | -0.38/2.50/2.30/3.78/50.0 +0.000 [+0.000,+0.000] | -0.48/2.52/2.23/3.80/55.4 +0.020 [+0.005,+0.033] |
| MHR 46 | 49/60 (18.3%) | 3.90 | +0.64/2.62/2.39/3.97/49.0 | +0.66/2.53/2.27/3.90/53.1 -0.096 [-0.130,-0.065] | -0.33/2.56/2.30/3.86/51.0 -0.061 [-0.234,+0.089] | +0.51/2.59/2.40/4.01/46.9 -0.028 [-0.048,-0.009] |
| Anny all | 102/120 (15.0%) | 3.88 | +0.44/2.80/2.23/4.59/52.0 | +0.45/2.76/2.06/4.57/55.9 -0.043 [-0.073,-0.013] | -0.05/2.74/2.05/4.52/53.9 -0.064 [-0.166,+0.040] | +0.34/2.79/2.27/4.53/52.9 -0.009 [-0.030,+0.014] |
| Anny short | 35/40 (12.5%) | 4.75 | +3.32/3.57/3.28/5.00/22.9 | +3.17/3.49/3.18/5.01/34.3 -0.080 [-0.137,-0.039] | +2.84/3.12/2.64/4.52/37.1 -0.452 [-0.489,-0.401] | +3.22/3.48/3.18/4.91/28.6 -0.086 [-0.094,-0.079] |
| Anny mid | 34/40 (15.0%) | 0.00 | +0.39/1.45/1.08/2.37/88.2 | +0.40/1.57/1.17/2.60/85.3 +0.123 [+0.090,+0.155] | -0.10/1.32/1.19/1.93/97.1 -0.128 [-0.329,+0.088] | +0.29/1.43/1.07/2.36/88.2 -0.017 [-0.054,+0.029] |
| Anny long | 33/40 (17.5%) | 4.75 | -2.56/2.93/2.57/4.58/45.5 | -2.40/2.84/2.48/4.57/48.5 -0.090 [-0.124,-0.063] | -3.07/3.33/3.07/4.72/27.3 +0.396 [+0.364,+0.427] | -2.66/3.03/2.63/4.70/42.4 +0.090 [+0.076,+0.104] |
| Anny 25 | 51/60 (15.0%) | 3.88 | +0.05/2.85/2.21/4.62/51.0 | +0.01/2.81/2.22/4.61/54.9 -0.041 [-0.072,-0.011] | +0.05/2.85/2.21/4.62/51.0 +0.000 [+0.000,+0.000] | -0.03/2.86/2.32/4.74/51.0 +0.009 [-0.010,+0.028] |
| Anny 46 | 51/60 (15.0%) | 3.88 | +0.83/2.75/2.24/4.53/52.9 | +0.88/2.71/2.01/4.51/56.9 -0.046 [-0.091,-0.003] | -0.15/2.62/2.00/4.14/56.9 -0.131 [-0.333,+0.080] | +0.71/2.73/2.26/4.41/54.9 -0.027 [-0.050,-0.001] |

### Public recordings

| Group | Returned (none) | Height RMS | Current | Gain | Weight | Breadth |
|---|---|---|---|---|---|---|
| Still | 17/17 (0.0%) | 2.07 | -0.62/1.63/0.99/3.06/82.4 | -0.63/1.60/0.94/3.08/82.4 -0.026 [-0.104,+0.030] | -0.64/1.63/0.99/3.06/82.4 +0.004 [-0.007,+0.017] | -0.67/1.65/0.98/3.07/82.4 +0.023 [-0.002,+0.042] |
| Arms out | 15/15 (0.0%) | 2.02 | -0.27/1.46/1.05/2.43/80.0 | -0.18/1.45/1.15/2.54/80.0 -0.014 [-0.124,+0.089] | -0.28/1.46/1.05/2.43/80.0 -0.009 [-0.035,+0.006] | -0.32/1.48/1.11/2.42/80.0 +0.011 [-0.017,+0.035] |

## Sources and limits

Use the [bench inputs](README.md) and the primary development grid. These are separate analyses of the
estimator outputs. The default bench command does not print the experimental columns. The ordinary front
renders were generated in batches of 20 in survey draw order. The repeat renders used the original
two-worker recipe including the side photos in generation, then excluded those photos from analysis.
These are development results. No simulated result can establish an error rate in a population.

The [US Army ANSUR II public release](https://www.army.mil/article/188601/for_good_measure_natick_releases_raw_data_from_army_wide_anthropometric_survey)
supplies dimensions. Landmarks approximate joint centres. [MHR](https://github.com/facebookresearch/MHR)
is Apache 2.0. The second surface uses [Anny's CC0 MPFB2 assets](https://github.com/naver/anny/blob/main/src/anny/data/mpfb2/LICENSE.md).
Neither the survey nor the stress grid establishes accuracy for older adults, limb differences, home clothing
or real iPhone captures. Hip-to-ankle requires independent joint-centre references. A tape alone cannot verify it.

## Can one calibration correct both errors?

**No. This route is finished.** All three fits cleared the required 0.20 cm improvement for short legs on the grid.
All three increased error for middle leg proportions on the grid and MHR, and for heights of 185–205 cm on the grid.
Neither weight-based fit protected long legs on larger bodies. Refusals stayed identical. Keep the current estimate
with or without weight. No reserved data were opened.

Before scoring, we chose three regressions of true length on rounded raw length and height, adding BMI,
its square root, or neither. The square root approximates a change in width at fixed height and density, motivated
by the slower hip rise at larger sizes on [both surfaces](SECOND-MODEL.md). Only the regenerated natural drawings
set coefficients, using the folds and paired intervals above. After accounting for height and BMI, raw slope was
0.763, true spread 2.28 cm and residual noise 1.60 cm. That gives a gain of 0.710. At the same raw reading and
height, the fit subtracts 0.086 cm per BMI point. BMI 46 exceeds the natural draw's maximum of 41.34.

Height and current are RMS misses in cm. The last three columns give change from current [95% interval].
No prespecified natural group had a clear increase. Both COMFI poses were inconclusive. Even on short grid
legs, the 90th percentile miss rose from 4.64 cm to 5.15, 5.22 and 5.37 cm respectively.

| Group | Returned | Height | Current | BMI | √BMI | No weight |
|---|---:|---:|---:|---:|---:|---:|
| Grid | 644/648 | 4.02 | 2.74 | +0.168 [+0.013, +0.310] | +0.157 [+0.002, +0.300] | +0.075 [-0.069, +0.203] |
| Grid short | 213/216 | 4.78 | 3.76 | -0.443 [-0.682, -0.220] | -0.400 [-0.639, -0.178] | -0.231 [-0.448, -0.025] |
| Grid middle | 215/216 | 1.74 | 1.42 | +0.668 [+0.500, +0.833] | +0.653 [+0.485, +0.816] | +0.578 [+0.420, +0.743] |
| Grid long | 216/216 | 4.76 | 2.55 | +0.626 [+0.345, +0.898] | +0.561 [+0.282, +0.828] | +0.177 [-0.060, +0.394] |
| Grid long, BMI 45–49 | 54/54 | 4.78 | 2.22 | +1.667 [+1.237, +2.068] | +1.489 [+1.065, +1.882] | +0.253 [-0.082, +0.554] |
| Natural | 514/580 | 2.34 | 1.72 | -0.150 [-0.223, -0.079] | -0.151 [-0.222, -0.079] | -0.115 [-0.187, -0.047] |
| MHR middle | 35/40 | 0.00 | 0.88 | +0.626 [+0.226, +0.963] | +0.548 [+0.155, +0.882] | +0.355 [+0.115, +0.583] |
| MHR long, BMI 46 | 15/20 | 4.75 | 2.69 | +1.537 [+1.169, +1.877] | +1.351 [+0.982, +1.689] | -0.087 [-0.430, +0.214] |
| Anny long, BMI 46 | 17/20 | 4.75 | 2.35 | +1.448 [+1.155, +1.703] | +1.268 [+0.976, +1.520] | -0.070 [-0.313, +0.139] |
| COMFI still | 17/17 | 2.07 | 1.63 | -0.014 [-0.444, +0.284] | -0.013 [-0.444, +0.290] | +0.071 [-0.290, +0.365] |
| COMFI arms out | 15/15 | 2.02 | 1.46 | +0.109 [-0.301, +0.443] | +0.111 [-0.300, +0.453] | +0.107 [-0.231, +0.385] |

The height term also failed to transfer. For a fixed departure of the reading from the height mean, the BMI fit
lowers the predicted departure by 0.71 cm for every 10 cm decrease in height at fixed BMI.
Among 18 long-legged drawings at 140–155 cm and BMI 45–49, RMS rose from 2.22 to 5.45 cm and coverage fell
from 50% to zero. The largest increase across all grid intersections was 3.63 cm in the three male templates
with middle span in that group. These small groups were selected after scoring. They cannot establish real error rates.
