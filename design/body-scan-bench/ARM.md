# Arm span away from the height average

**Keep the current estimator.** The worst group on the simulated grid was people with short spans.
Changing how we account for hands increased their RMS miss from 5.05 to 5.42 cm.
Recalculating how much to trust the photo cut it to 4.26 cm, but increased the miss for middle spans
from 2.50 to 2.78 cm. That trade also appeared in the ordinary survey draw. Neither change clearly helped the worst
group without hurting another group.

For the 201 short spans with both stands accepted, the perfect-point bias was +0.78 cm.
Vision moved the reading by −0.69 cm. Blending then added **+4.41 cm**. Reducing how far the
raw reading can move from average, as the hand correction does, compounds this pull.

These are development experiments against `9edf8f4c`. Nothing was put forward for a held test.
The [accuracy targets](../body-scan/SPEC.md) and app stay as they were. Both saved correction versions,
`bench-2026-12-25` and `bench-2026-12-25-depth1`, still fit the [API schema](../../services/api/src/body/schemas.ts).

## What the hand measurements say

Let H be stature, S fingertip span and L right hand length in centimetres. I used the public measurements in
[ANSUR II](https://www.openlab.psu.edu/datasets/ansur2/) and checked the direction in
[ANSUR I](https://www.openlab.psu.edu/datasets/ansur/) from the US Army via Penn State.
Only [individual numerical facts](https://www.copyright.gov/register/tx-databases.html) enter the calculation.
Both surveys sampled military personnel. Neither establishes how Vision places wrists on a phone.

The grid changes the question. In `people.py` the neutral shoulder and arm chain C is S − 2L + 7.3.
The 7.3 cm allowance is an assumption. `bodies.py` fits segment lengths and stature. For the stress grid,
`type_grid.py` scales the template by height, then puts **all** additional span into the upper arms and
forearms. It adjusts the hand mesh to complete the neutral span before drawing the posed body.
So increasing span at fixed height adds nothing to the nominal hand contribution in that grid.
In the surveys, regressing 2L on S, H and an intercept gives **1.79 and 1.99 cm more for both hands**
per 10 cm extra span at fixed height (II and I respectively).

I took the union of the five original `dev*` draws, once per survey ID and sex, and weighted each sex equally
in each survey. Fitting S on C and H through the origin gave the following coefficients.

| Survey | n | C | H | Residual RMS, cm |
|---|---:|---:|---:|---:|
| ANSUR II development | 733 | 1.0984 | 0.0949 | 1.47 |
| ANSUR I | 3,982 | 1.1598 | 0.0414 | 1.35 |

**A. Change the hand conversion only.** The app's raw reading R is 1.097 times H times the corrected chain
divided by the nose-to-ankle distance. It already includes any accepted wrist depth adjustment. To preserve
the average reading, scale R by k = 1.09839924 × mean(C) / mean(S) = 0.90750557 and add
(1 − k) × mean(S) / mean(H) × H = 0.09490156 H. Round once to tenths of a centimetre, then blend as before.
This holds the survey mean fixed, without fitting an offset to a drawing. The older survey would give 0.0414 H.
The coefficient is sensitive to the sample and to the wrist definition. C itself contains S, so this fit cannot
validate the camera.

## How much to trust the photo

**B. Recalculate the blend independently.** Let M = 1.118 H − 15.55, x = S − M and y = R − M,
using the app’s saved, rounded reading here. Fit y/H on x/H through zero, with no new offset.
Call the slope g. For each number of usable stands, let q be the RMS of (y − gx)/H. With the current
population spread p = 4.83 cm, the linear estimate is

```text
M + [g p² / (g² p² + (q H)²)] × y
```

This estimates the response and noise together. Dividing a reading by its slope would also
divide its noise by that slope. Applying a separate hand adjustment on top could count the
same effect twice. Neither candidate changes who gets a reading or the range half-width.

I fitted B on the natural camera visits below plus the same 60 round visits with all three stands
offered. The latter supply three-stand data and count again in the fit. They are not independent.
The slope was 0.974. Each natural prediction excludes that person's visits from B's fit.
The grid used the full fit. The table gives residual RMS as a percent of height by usable stands,
with counts of readings in parentheses.

| Stands | Current assumption | Fitted | Below 160 cm | 160 to under 180 | 180 and up |
|---|---:|---:|---:|---:|---:|
| 1 | 3.0 | 2.67 (470) | 2.52 (70) | 2.71 (347) | 2.64 (53) |
| 2 | 2.6 | 2.05 (56) | 1.77 (9) | 2.12 (36) | 2.03 (11) |
| 3 | 2.5 | 2.00 (45) | 1.43 (7) | 1.94 (28) | 2.45 (10) |

One-stand residual RMS grew from 3.92 through 4.59 to 4.89 cm across these bins. Scaling by height
looks reasonable there. The mean residual also changed from +1.86 to −1.85 cm, so these are not
pure random errors. There are too few repeat stands to fit a separate curve by height. Smaller fitted errors
put more weight on photos even for ordinary spans, where a noisy departure can be misleading.

## Why tall bodies read long even with perfect points

These are **signed increments in cm**, restricted to people who returned both stands with both
Vision and projected joint centres. Each row adds up to the raw perfect-point bias before blending,
apart from rounding. The split depends on the order of substitution.

| Group | n | Conversion | Pose | Flattening | Height scale | Perspective remainder | Total |
|---|---:|---:|---:|---:|---:|---:|---:|
| 140–155 | 191 | +5.85 | −0.67 | −1.47 | −0.32 | −1.15 | +2.24 |
| 156–184 | 193 | +7.60 | −0.77 | −1.76 | −0.34 | −1.36 | +3.37 |
| 185–205 | 186 | +8.78 | −0.88 | −1.93 | −0.55 | −1.57 | +3.85 |
| Short span | 201 | +4.92 | −0.78 | −1.59 | −0.41 | −1.36 | +0.78 |
| Middle span | 191 | +7.60 | −0.77 | −1.72 | −0.41 | −1.41 | +3.29 |
| Long span | 178 | +9.98 | −0.78 | −1.86 | −0.38 | −1.30 | +5.66 |

1. Start at S and replace it with the neutral chain times 1.097 / 0.87. This includes the app's
   calibration for pose and Vision as well as the missing hands. The hand error alone is unknown.
2. Reconstruct 3D joint positions from the known projected centres, focal length and true camera depths.
   Substitute the posed 3D chain. Then drop the depth axis in the app's levelled coordinates.
   That loses length from forward or backward sweep, elbow bend and body rotation.
3. Replace the assumed 0.87 H by the reconstructed vertical nose-to-ankle separation. The last step
   takes the difference to the actual perfect-point reading, including the app's assumed distances,
   perspective and rounding. Average the two stands per person.

The camera was fixed at 24 mm equivalent and 90 cm high. Mean distance was 2.60 m in every height
band to two decimals. The conversion adds 2.93 cm more for tall than short bodies. All the remaining
steps together offset some of that difference. There is no evidence here for subtracting a fixed number
from tall people's readings. In particular, Vision shifts the tall mean by another −1.19 cm and the
blend by −1.22 cm on this subset.

In the separate distance repeats, 38 tall people returned 37, 38 and 38 arm readings at
nominal distances 2.05, 2.60 and 3.20 m. On the 37 common successes, raw Vision bias was
+1.63, +3.08 and +2.79 cm. Used RMS fell from 4.76 through 4.45 to 4.15 cm
(far minus near −0.61, paired 95% interval −1.18 to −0.02). Across all heights the counts were
105, 108 and 108 of 108, with used RMS 4.05, 3.88 and 3.68 cm on the common 105.
Standing farther back helped in these repeats without eliminating the offset.

## How wide a range would cover eight in ten?

At the current estimate, the 80th percentile of absolute miss is the required symmetric **half-width**.
People whose true span was far from average needed about **6.5 to 7 cm on either side** in the natural draw.
The app does not know that true departure. A rule that looks for an extreme raw reading would miss
people whose photo looks ordinary.

| Group | Stress grid, cm (returned) | Natural draw, cm (returned) |
|---|---:|---:|
| All | 5.01 (644) | 4.15 (514) |
| True short | 6.47 (214) | 6.45 (32) |
| True middle | 3.17 (216) | 3.46 (421) |
| True long | 4.27 (214) | 6.66 (29) |
| Raw departure below −7 cm | 5.44 (176) | 3.75 (78) |
| −7 to under −3 | 6.43 (62) | 4.40 (92) |
| −3 to under +3 | 5.18 (101) | 4.43 (188) |
| +3 to under +7 | 4.54 (65) | 4.06 (89) |
| +7 or more | 3.82 (240) | 4.09 (67) |

The tall grid group needed ±6.27 cm. These sample quantiles are diagnostics. A common ±7 cm would
cover far more than eight in ten middle spans. The data do not identify a reliable trigger for widening.

## Paired results

The simulated camera results use front photos with the current shadow retry. The stress grid has 648 drawings
with two stands each, balanced across 216 combinations. It deliberately overrepresents extremes.
The natural draw uses ANSUR II dimensions without the stress adjustments, still on **simulated** bodies.
Short and long spans are at least 7 cm below and above the height average. Middle is within 6 cm.
Intermediate cases count in the natural totals. Groups overlap. BMI labels are simulation targets.

Each result cell gives **signed bias / RMS / median absolute miss / 90th percentile miss / coverage %**
for the estimate used, in cm. Coverage uses the current nominal 80% half-width centred on each estimate.
Height RMS uses M on exactly the same people. None includes refusals and missing arm lengths.
Every comparison kept the same successes, so all changes in missing rates were zero [0, 0] points.
Δ is candidate minus current RMS with a paired 95% percentile interval. Resample whole scenes represented
in each grid group (108 scenes overall) or whole people elsewhere, keeping all their visits together (2,000 draws, NumPy seed
183794). Predictions stay fixed. The intervals omit fit uncertainty and are not adjusted for multiple groups.

### Stress grid

| Group | Returned | None % | Height RMS | Current | A | Δ A | B | Δ B |
|---|---|---|---|---|---|---|---|---|
| All | 644/648 | 0.6 | 8.42 | +0.96 / 3.83 / 2.89 / 6.32 / 71.6 | +0.87 / 4.12 / 3.26 / 6.60 / 63.0 | +0.287 [+0.252, +0.321] | +1.16 / 3.39 / 2.25 / 5.65 / 78.3 | -0.444 [-0.528, -0.352] |
| female | 321/324 | 0.9 | 8.37 | +1.11 / 3.90 / 2.93 / 6.36 / 72.3 | +1.02 / 4.18 / 3.23 / 6.72 / 63.9 | +0.276 [+0.236, +0.314] | +1.31 / 3.48 / 2.30 / 5.65 / 78.8 | -0.425 [-0.519, -0.330] |
| male | 323/324 | 0.3 | 8.46 | +0.81 / 3.77 / 2.85 / 6.22 / 70.9 | +0.73 / 4.07 / 3.26 / 6.45 / 62.2 | +0.298 [+0.261, +0.335] | +1.01 / 3.31 / 2.08 / 5.56 / 77.7 | -0.463 [-0.562, -0.364] |
| 140–155 | 215/216 | 0.5 | 8.48 | +0.48 / 3.03 / 2.42 / 4.87 / 78.1 | +0.54 / 3.42 / 2.76 / 5.33 / 67.0 | +0.394 [+0.337, +0.451] | +0.56 / 2.51 / 1.76 / 4.09 / 87.0 | -0.512 [-0.650, -0.365] |
| 156–184 | 215/216 | 0.5 | 8.40 | +1.03 / 3.76 / 2.88 / 6.05 / 74.0 | +0.91 / 4.05 / 3.23 / 6.38 / 63.7 | +0.299 [+0.242, +0.352] | +1.26 / 3.30 / 2.11 / 5.31 / 79.1 | -0.455 [-0.591, -0.309] |
| 185–205 | 214/216 | 0.9 | 8.37 | +1.38 / 4.57 / 3.47 / 7.22 / 62.6 | +1.18 / 4.78 / 3.84 / 7.57 / 58.4 | +0.211 [+0.152, +0.271] | +1.65 / 4.16 / 3.33 / 6.36 / 68.7 | -0.409 [-0.554, -0.261] |
| short span | 214/216 | 0.9 | 10.09 | +4.58 / 5.05 / 4.50 / 7.30 / 42.5 | +5.08 / 5.42 / 4.96 / 7.59 / 31.3 | +0.378 [+0.330, +0.427] | +3.46 / 4.26 / 3.52 / 6.39 / 62.6 | -0.785 [-0.876, -0.690] |
| middle span | 216/216 | 0.0 | 3.28 | +0.98 / 2.50 / 1.77 / 4.06 / 92.6 | +0.88 / 2.41 / 1.85 / 3.96 / 93.1 | -0.087 [-0.128, -0.047] | +1.22 / 2.78 / 1.84 / 4.52 / 87.5 | +0.282 [+0.193, +0.373] |
| long span | 214/216 | 0.9 | 10.03 | -2.68 / 3.53 / 2.54 / 5.65 / 79.4 | -3.34 / 3.98 / 3.23 / 6.06 / 64.5 | +0.445 [+0.395, +0.497] | -1.21 / 2.94 / 1.82 / 4.60 / 84.6 | -0.593 [-0.759, -0.423] |
| short leg | 213/216 | 1.4 | 8.17 | +0.66 / 3.62 / 2.58 / 6.03 / 77.9 | +0.63 / 3.91 / 2.98 / 6.41 / 70.0 | +0.285 [+0.233, +0.344] | +0.72 / 3.18 / 1.90 / 5.26 / 83.6 | -0.438 [-0.570, -0.295] |
| middle leg | 215/216 | 0.5 | 8.48 | +0.84 / 3.87 / 2.88 / 6.02 / 69.3 | +0.75 / 4.17 / 3.38 / 6.36 / 61.9 | +0.307 [+0.245, +0.371] | +1.03 / 3.38 / 2.24 / 5.31 / 80.5 | -0.491 [-0.631, -0.362] |
| long leg | 216/216 | 0.0 | 8.59 | +1.39 / 4.00 / 3.24 / 6.70 / 67.6 | +1.24 / 4.27 / 3.54 / 7.03 / 57.4 | +0.269 [+0.204, +0.323] | +1.71 / 3.60 / 2.63 / 5.91 / 70.8 | -0.405 [-0.549, -0.243] |
| BMI 18–21 | 161/162 | 0.6 | 8.35 | +0.97 / 3.86 / 2.98 / 6.29 / 70.2 | +0.89 / 4.14 / 3.44 / 6.46 / 61.5 | +0.282 [+0.235, +0.330] | +1.15 / 3.41 / 2.35 / 5.92 / 77.6 | -0.447 [-0.575, -0.312] |
| BMI 22–29 | 162/162 | 0.0 | 8.44 | +0.97 / 3.81 / 2.85 / 6.33 / 72.8 | +0.88 / 4.11 / 3.20 / 6.54 / 63.6 | +0.302 [+0.240, +0.361] | +1.15 / 3.31 / 2.05 / 5.43 / 79.6 | -0.504 [-0.644, -0.369] |
| BMI 30–39 | 160/162 | 1.2 | 8.51 | +0.86 / 3.76 / 2.87 / 5.97 / 71.2 | +0.79 / 4.06 / 3.24 / 6.63 / 63.1 | +0.299 [+0.249, +0.348] | +1.02 / 3.32 / 2.19 / 5.32 / 76.9 | -0.436 [-0.561, -0.306] |
| BMI 45–49 | 161/162 | 0.6 | 8.38 | +1.05 / 3.91 / 2.93 / 6.52 / 72.0 | +0.94 / 4.17 / 3.20 / 6.90 / 64.0 | +0.265 [+0.206, +0.321] | +1.30 / 3.52 / 2.38 / 5.84 / 78.9 | -0.389 [-0.533, -0.253] |

### Natural dimensions

There are 561 distinct people in the 580 visits. `dev` supplied three front frames in one stand,
`dev-more` one frame and `dev-rounds` one frame on each of the first two stands. A second rendering
of these same visits changed eight used values. Its overall Δ was +0.035 [+0.010, +0.061] for A and
−0.002 [−0.038, +0.033] for B. It does not count as an additional sample.

| Group | Returned | None % | Height RMS | Current | A | Δ A | B | Δ B |
|---|---|---|---|---|---|---|---|---|
| All | 514/580 | 11.4 | 4.53 | +0.11 / 3.19 / 2.19 / 5.29 / 81.7 | +0.11 / 3.23 / 2.19 / 5.42 / 81.7 | +0.036 [+0.011, +0.061] | +0.10 / 3.19 / 2.21 / 5.25 / 82.1 | -0.002 [-0.038, +0.033] |
| dev | 99/120 | 17.5 | 4.47 | -0.09 / 2.95 / 2.19 / 4.59 / 88.9 | -0.09 / 3.02 / 2.31 / 4.65 / 87.9 | +0.079 [+0.031, +0.125] | -0.09 / 2.89 / 2.18 / 4.35 / 89.9 | -0.055 [-0.118, +0.010] |
| dev-more | 358/400 | 10.5 | 4.45 | +0.18 / 3.23 / 2.19 / 5.42 / 79.9 | +0.19 / 3.24 / 2.12 / 5.62 / 80.4 | +0.015 [-0.012, +0.044] | +0.17 / 3.26 / 2.23 / 5.51 / 80.2 | +0.026 [-0.013, +0.064] |
| dev-rounds | 57/60 | 5.0 | 5.10 | -0.00 / 3.34 / 2.07 / 5.02 / 80.7 | +0.01 / 3.43 / 2.33 / 4.98 / 78.9 | +0.094 [+0.015, +0.180] | -0.03 / 3.25 / 2.06 / 5.11 / 80.7 | -0.091 [-0.241, +0.054] |
| ≤155 | 30/32 | 6.2 | 6.26 | +1.75 / 3.37 / 2.68 / 5.45 / 76.7 | +1.79 / 3.59 / 2.51 / 5.98 / 76.7 | +0.225 [+0.055, +0.403] | +1.79 / 3.15 / 2.25 / 5.05 / 80.0 | -0.217 [-0.457, +0.010] |
| 155–185 excl. | 464/521 | 10.9 | 4.41 | -0.03 / 3.17 / 2.18 / 5.27 / 82.1 | -0.02 / 3.20 / 2.17 / 5.37 / 81.9 | +0.026 [+0.003, +0.050] | -0.03 / 3.18 / 2.16 / 5.25 / 82.8 | +0.007 [-0.027, +0.041] |
| ≥185 | 20/27 | 25.9 | 4.20 | +0.75 / 3.33 / 2.30 / 5.12 / 80.0 | +0.80 / 3.29 / 2.08 / 4.85 / 85.0 | -0.048 [-0.197, +0.094] | +0.56 / 3.46 / 2.74 / 5.12 / 70.0 | +0.129 [-0.132, +0.386] |
| ≤−7 | 32/35 | 8.6 | 9.05 | +5.04 / 5.26 / 5.01 / 7.11 / 28.1 | +5.40 / 5.59 / 5.40 / 7.39 / 25.0 | +0.329 [+0.240, +0.433] | +4.53 / 4.83 / 4.41 / 6.76 / 43.8 | -0.433 [-0.564, -0.319] |
| ±6 | 421/469 | 10.2 | 3.14 | +0.13 / 2.65 / 1.75 / 4.47 / 90.0 | +0.14 / 2.59 / 1.69 / 4.24 / 91.2 | -0.061 [-0.081, -0.040] | +0.12 / 2.78 / 1.83 / 4.66 / 88.4 | +0.132 [+0.102, +0.161] |
| ≥+7 | 29/37 | 21.6 | 9.13 | -4.98 / 5.37 / 4.80 / 7.82 / 44.8 | -5.35 / 5.67 / 5.18 / 7.94 / 31.0 | +0.301 [+0.234, +0.381] | -4.42 / 4.97 / 4.35 / 7.57 / 51.7 | -0.404 [-0.528, -0.308] |
| female | 263/290 | 9.3 | 4.57 | +0.66 / 3.08 / 2.19 / 5.04 / 82.9 | +0.68 / 3.13 / 2.14 / 5.15 / 82.9 | +0.045 [+0.003, +0.089] | +0.67 / 3.07 / 2.10 / 5.18 / 83.7 | -0.010 [-0.069, +0.049] |
| male | 251/290 | 13.4 | 4.49 | -0.47 / 3.30 / 2.19 / 5.42 / 80.5 | -0.48 / 3.32 / 2.20 / 5.63 / 80.5 | +0.026 [-0.003, +0.056] | -0.51 / 3.30 / 2.33 / 5.39 / 80.5 | +0.006 [-0.038, +0.049] |
| Three stands offered | 57/60 | 5.0 | 5.10 | -0.13 / 3.06 / 2.11 / 4.27 / 86.0 | -0.10 / 3.17 / 2.04 / 4.55 / 80.7 | +0.107 [+0.025, +0.195] | -0.16 / 3.02 / 2.06 / 4.44 / 86.0 | -0.035 [-0.202, +0.137] |
| Repeat days | 126/144 | 12.5 | 4.21 | -0.54 / 3.49 / 2.52 / 5.92 / 77.0 | -0.55 / 3.49 / 2.55 / 5.68 / 77.8 | +0.001 [-0.087, +0.082] | -0.52 / 3.53 / 2.51 / 5.96 / 78.6 | +0.040 [-0.074, +0.157] |
| Wall | 190/200 | 5.0 | 4.76 | -1.58 / 3.25 / 2.17 / 5.46 / 84.7 | -1.39 / 3.25 / 2.13 / 5.46 / 84.2 | +0.001 [-0.043, +0.042] | -1.83 / 3.31 / 2.42 / 5.54 / 83.7 | +0.059 [+0.006, +0.116] |

The last three rows are separate checks outside the 580. They use the 60 people from the rounds draw,
six visits for each of 24 people, and 200 wall poses respectively. The very small groups are descriptive.

### Simulated depth

The current depth plausibility checks and partial wrist correction run before either experiment.
Here the visible surface has 2 cm standard deviation of added noise. The middle-span regression persists.

| Group | Returned | None % | Height RMS | Current | A | Δ A | B | Δ B |
|---|---|---|---|---|---|---|---|---|
| Grid | 644/648 | 0.6 | 8.42 | +1.10 / 3.78 / 2.83 / 6.28 / 70.2 | +1.00 / 4.08 / 3.21 / 6.55 / 64.0 | +0.297 [+0.264, +0.329] | +1.33 / 3.30 / 2.19 / 5.37 / 79.5 | -0.475 [-0.553, -0.393] |
| 185–205 | 214/216 | 0.9 | 8.37 | +1.55 / 4.47 / 3.54 / 7.13 / 61.7 | +1.33 / 4.70 / 3.81 / 7.33 / 58.4 | +0.225 [+0.167, +0.286] | +1.86 / 4.02 / 3.00 / 6.39 / 70.6 | -0.456 [-0.597, -0.321] |
| short span | 214/216 | 0.9 | 10.09 | +4.69 / 5.10 / 4.70 / 7.32 / 38.3 | +5.18 / 5.48 / 5.04 / 7.32 / 26.6 | +0.382 [+0.335, +0.429] | +3.59 / 4.29 / 3.65 / 6.51 / 59.3 | -0.811 [-0.896, -0.722] |
| middle span | 216/216 | 0.0 | 3.28 | +1.15 / 2.43 / 1.70 / 3.96 / 92.6 | +1.04 / 2.35 / 1.70 / 3.68 / 93.5 | -0.076 [-0.113, -0.039] | +1.42 / 2.68 / 1.83 / 4.34 / 90.3 | +0.254 [+0.171, +0.337] |
| long span | 214/216 | 0.9 | 10.03 | -2.54 / 3.32 / 2.45 / 5.07 / 79.4 | -3.21 / 3.79 / 3.03 / 5.57 / 71.5 | +0.471 [+0.424, +0.522] | -1.04 / 2.68 / 1.57 / 4.25 / 88.8 | -0.634 [-0.793, -0.473] |
| Natural | 514/580 | 11.4 | 4.53 | +0.28 / 3.04 / 2.11 / 5.09 / 85.2 | +0.27 / 3.10 / 2.10 / 5.11 / 84.2 | +0.065 [+0.041, +0.090] | +0.29 / 2.99 / 2.01 / 5.05 / 86.2 | -0.045 [-0.079, -0.010] |
| ≤−7 | 32/35 | 8.6 | 9.05 | +5.18 / 5.42 / 5.44 / 7.04 / 37.5 | +5.53 / 5.74 / 5.80 / 7.40 / 28.1 | +0.322 [+0.234, +0.419] | +4.70 / 5.00 / 4.68 / 6.89 / 46.9 | -0.423 [-0.547, -0.315] |
| ±6 | 421/469 | 10.2 | 3.14 | +0.30 / 2.48 / 1.69 / 4.07 / 92.9 | +0.29 / 2.45 / 1.71 / 4.02 / 92.9 | -0.028 [-0.048, -0.009] | +0.31 / 2.57 / 1.74 / 4.25 / 91.4 | +0.088 [+0.058, +0.116] |
| ≥+7 | 29/37 | 21.6 | 9.13 | -4.59 / 4.95 / 4.62 / 7.13 / 41.4 | -5.00 / 5.29 / 5.04 / 7.38 / 37.9 | +0.347 [+0.281, +0.420] | -3.98 / 4.48 / 4.11 / 6.69 / 65.5 | -0.469 [-0.597, -0.368] |

### Two body surfaces

I used the method from [the second-model study](https://github.com/Jones-Systems/lift/pull/472) on its
20 development skeletons. For each surface and person there were six visits, crossing simulated BMI 25
and 46 with hip-to-ankle length at the height mean and 4.75 cm either side. The torso absorbed the opposite
change. Each visit retained the original arm targets and two front stands. This tests the response to a
different surface on shared bones. It is a small sample with repeated observations. B excluded the matching person from
calibration. Its harm is particularly clear on Anny.

| Surface | Returned | None % | Height RMS | Current | A | Δ A | B | Δ B |
|---|---|---|---|---|---|---|---|---|
| Anny | 102/120 | 15.0 | 3.83 | +2.22 / 3.02 / 2.24 / 4.63 / 81.4 | +2.04 / 2.85 / 1.86 / 4.46 / 86.3 | -0.172 [-0.286, -0.059] | +2.68 / 3.58 / 3.04 / 5.67 / 69.6 | +0.563 [+0.306, +0.829] |
| MHR | 105/120 | 12.5 | 3.86 | -0.34 / 2.02 / 1.14 / 3.54 / 97.1 | -0.27 / 2.02 / 0.93 / 3.69 / 94.3 | -0.002 [-0.147, +0.130] | -0.46 / 2.21 / 1.68 / 3.49 / 95.2 | +0.191 [-0.150, +0.529] |

### Real motion

[COMFI](https://zenodo.org/records/18163808) (Chalabi et al., v5,
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)) supplies calibrated recordings and joint
centres. There is no tape span. Of 17 people with one calibration, 15 had usable arms-out moments.

First, I used only the marker geometry, with the same frame selection as `real.py`, counting each frame
index once per person. I projected each chain onto a level camera 3 m in front of the hip midpoint and
scaled exactly at that plane. The projected chain was 2.90 cm shorter on average than its 3D length
(3.92 cm RMS, median difference per person before pooling). This is a wrist-chain comparison.
It excludes Vision, height estimation and hand conversion. It illustrates why a correction inferred from
posed drawings alone is risky.

Next I used Vision on the arms-out recordings, reprojected as in `real.py`. The marker-based reference
scales each person's median arm chain so the group matches the survey's height-based predictions.
The cameras and markers underpin both the reference and the simulated frontal view. Both RMS
intervals include zero. A reduced RMS slightly but increased median miss. B did the reverse.

| Recording | Returned | None % | Height RMS | Current | A | Δ A | B | Δ B |
|---|---|---|---|---|---|---|---|---|
| Arms out | 15/15 | 0.0 | 4.92 | +0.28 / 4.62 / 2.87 / 7.04 / 73.3 | +0.22 / 4.55 / 3.23 / 7.01 / 73.3 | -0.068 [-0.204, +0.078] | +0.34 / 4.75 / 2.40 / 7.11 / 66.7 | +0.136 [-0.069, +0.319] |

## Reproduction notes

These were one-off replays. The [bench](README.md) still runs the unchanged estimator.
Use the [body type grid](https://github.com/Jones-Systems/lift/pull/480) development controls and
the 108 matched repeat subjects, with the published seeds. The grid scorer reproduced both
experiments' RMS changes in all 16 groups with and without simulated depth. For example, resampling
people individually instead of matched scenes gave +0.378 [+0.338, +0.416] cm for A on short spans.
B gave −0.785 [−0.868, −0.703] on short and +0.282 [+0.204, +0.363] on middle spans.

- Use the measured millimetre columns `stature`, `span`, `handlength` in II and `STATURE`, `SPAN`,
  `HAND_LNTH` in I, divided by 10. Use the five development selections in `scans.choose` for II.
  A uses these same development dimensions. Its natural results include the people used to fit it.
- For the natural draw use `scans.py` with front frames only. Combine the first two round stands
  before scoring. Keep the three-stand check separate. For depth, add independent Gaussian noise
  (SD 0.02 m) to the visible surface at each chosen point. Use NumPy `default_rng(8549)` in sorted
  photo ID then joint name order for the natural draw, and the grid scorer's depth mode for the grid.
- For A, apply the conversion after both arm plausibility checks, immediately before saving the rounded
  centimetres in the bench. For B, change only the weight multiplying the departure in `usedLength`.
  The full-fit q values are 0.02673186, 0.02049792 and 0.01996281. Keep the original width around
  the new centre to test location alone. No version of either experiment was saved in the app.

A real test still needs independent tape spans and repeated visits with phones. Neither the drawings nor
the recordings can establish how often a person at home will get a result or how wide their range should be.
