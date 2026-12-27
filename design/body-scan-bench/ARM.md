# Arm span away from the height average

**Keep the current estimator.** The worst group on the simulated grid was people with short spans.
Changing how we account for hands increased their RMS miss from 5.05 to 5.42 cm.
Recalculating how much to trust the photo cut it to 4.26 cm, but increased the miss for middle spans
from 2.50 to 2.78 cm. That trade also appeared in the ordinary survey draw. Both changes fail the rule
that the worst group must clearly improve without clear harm to another group.

These are development experiments against `9edf8f4c`. Nothing was put forward for a held test.
The app, depth correction, saved versions and [accuracy targets](../body-scan/SPEC.md) stay as they were.

## What the hand measurements say

Let H be stature, S fingertip span and L right hand length in centimetres. I used the public measurements in
[ANSUR II](https://www.openlab.psu.edu/datasets/ansur2/) and checked the direction in
[ANSUR I](https://www.openlab.psu.edu/datasets/ansur/) from the US Army via Penn State.
Only [individual numerical facts](https://www.copyright.gov/register/tx-databases.html) enter the calculation.
The second survey is another military sample. Neither establishes how Vision places wrists on a phone.

The grid changes the question. In `people.py` the neutral shoulder and arm chain C is S − 2L + 7.3.
The 7.3 cm allowance is an assumption. `bodies.py` fits segment lengths and stature. For the stress grid,
`type_grid.py` scales the template by height, then puts **all** additional span into the upper arms and
forearms. It adjusts the hand mesh to complete the neutral span before `draw_types.py` poses the body.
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
using the app's saved, rounded reading here. Fit y/H on x/H through zero, with no new offset.
Call its slope g and the RMS of (y − gx)/H for each usable stand count q. With the current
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
pure random errors. Too few repeat stands support a separate curve by height. Smaller fitted errors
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
   calibration for pose and Vision as well as the missing hands. It is **not** an isolated hand error.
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
