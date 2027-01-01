# Does the hip move on a second body model?

**Vision puts the hip higher on larger bodies on both surfaces.** From simulated BMI 25 to 46 it rose 2.03 cm on
MHR (95% interval 1.59 to 2.45) and 2.10 cm on Anny (1.69 to 2.55). Anny minus MHR was +0.07 cm (−0.31 to
+0.44). From 20 to 46 the rises differed, 3.01 vs 2.29 cm, difference −0.71 (−1.17 to −0.25). A common slope
across the full range is unsupported. Outward shifts from 25 to 46 were +3.74 vs +3.28 cm per side, difference
−0.46 (−1.51 to +0.17), sensitive to label reversals.

**Keep both factors unchanged.** At 46 raw leg bias was +0.76 vs +1.57 cm and raw arm bias −0.98 vs +3.81 cm.
Both refused 3/20. Arm bias had opposite signs at every size. Treat the common rise as a hypothesis only. Shared
skeleton, girth algorithm and renderer can cause shared errors. No real accuracy or age conclusion.

We drew six sizes per skeleton, 120 bodies per model. Paired percentile intervals resample skeletons 10,000
times. We expanded once from ten skeletons because the 25 to 46 difference interval (−0.30 to +0.59) exceeded
±0.5 cm, the spec's leg bias target used here as a practical comparison margin. These intervals are exploratory
because sample size depended on the first results.

## What was matched

Twenty different adults' **dimensions** from the start of the existing ANSUR II development draw, ten women and ten men.
Each skeleton appears at all six sizes on both surfaces. Two front stands per case, 480 synthetic images in all.
Same T-shirt, leggings, shoes or bare feet, skin colour, camera, pose targets, light and room within each pair.
One frame per stand, no depth, normal shadow rescue, unchanged estimator at `9edf8f4c`. No new survey split or tuning.

- MHR supplies the pose. For Anny we use the MakeHuman mesh, adult macro targets and skin weights directly,
  collapsing twist and finger bones for linear skinning. Shoulder, elbow, wrist, hip, knee and ankle start at
  the centres of the shoulder, elbow, hand, upper-leg, knee and ankle helper cubes. We map the bone endpoints
  to the same posed centres as MHR. Hip-to-ankle is thigh plus shin. Both use the survey fingertip span,
  scaling projected reach beyond each wrist to complete that straightened chain.
- Before fitting, the height-scaled Anny left hip was 1.29 cm higher on average (range −4.67 to +6.56 cm).
  This includes proportions and stance as well as rig convention. After fitting the joint target difference is
  0 cm by construction. Across all neutral poses, stature matched within 0.05 cm and straightened span within 0.01 cm.
  These are target checks, not independent verification of anatomical placement.
- Sizes are **BMI proxies**. We adjust girth until signed mesh volume in litres equals target BMI × height² in metres,
  assuming 1 kg/L. Anny also interpolates weight targets. The shared widening rule can create a shared error.
  Mesh intersections, density, fat distribution and the extreme shapes are unvalidated. Sample renders showed distinct
  clothed silhouettes, angular hems, stylised faces and exaggerated curves. Some fingertips leave the frame.
- Anny uses ten young and ten old adult shapes balanced by sex, with no age calibration. MHR has no corresponding
  age control here. This tests an independent surface on a common skeleton. Neither age effects nor true anatomical
  centres can be inferred.

## Vision relative to the projected centres

All 20 people contributed to each joint mean. Mean cm **up / outward** per side in the image plane at each true depth. Average available sides, then stands, then people.
Include detections even on refused scans. Left/right label reversals remain errors and can dominate horizontal means.

| Model and BMI | Shoulder | Elbow | Wrist | Hip | Knee | Ankle |
|---|---|---|---|---|---|---|
| MHR 20 | 0.0/1.4 | 1.5/0.5 | 1.1/-1.5 | 3.2/0.5 | 2.9/0.8 | 2.8/0.2 |
| MHR 25 | 0.3/2.5 | 1.6/0.6 | 1.1/-1.5 | 4.2/1.6 | 3.1/0.9 | 2.9/0.2 |
| MHR 30 | 0.6/3.2 | 1.6/0.6 | 1.1/-1.6 | 5.0/2.6 | 3.4/1.1 | 2.9/0.2 |
| MHR 35 | 0.8/3.6 | 1.6/0.6 | 1.1/-1.5 | 5.4/3.5 | 3.7/1.2 | 2.9/0.2 |
| MHR 40 | 1.1/3.9 | 1.6/0.5 | 0.9/-3.6 | 5.9/4.3 | 4.0/1.2 | 2.9/0.2 |
| MHR 46 | 1.3/4.1 | 1.4/0.2 | 1.0/-2.2 | 6.2/5.4 | 4.8/1.2 | 3.0/0.2 |
| Anny 20 | 1.1/-2.7 | 2.2/-6.8 | 1.5/-11.8 | 4.2/-1.2 | 2.3/-1.7 | 2.7/-2.0 |
| Anny 25 | 1.5/-0.8 | 2.2/-4.7 | 1.6/-7.8 | 4.4/0.1 | 2.2/-0.8 | 2.7/-1.2 |
| Anny 30 | 1.8/-0.1 | 2.2/-4.6 | 1.6/-7.8 | 5.1/1.0 | 2.8/-0.8 | 2.8/-1.2 |
| Anny 35 | 2.1/0.5 | 2.2/-4.3 | 1.6/-7.8 | 5.7/1.9 | 4.1/-0.9 | 3.0/-1.2 |
| Anny 40 | 2.5/1.0 | 2.2/-4.4 | 1.6/-7.8 | 6.1/2.6 | 5.2/-1.0 | 3.1/-1.2 |
| Anny 46 | 2.9/1.4 | 2.2/-4.3 | 1.6/-7.8 | 6.5/3.4 | 6.2/-1.1 | 3.1/-1.1 |

## Lengths and failures

Each size has 20 attempts per model. No result counts scan refusals. Each length has its own returned count.
Raw is signed bias / RMS in cm before blending (arm factor 1.097, leg 0.850). Used is bias / RMS / median absolute
miss / 90th percentile miss after blending. Cover is the share inside the app's 80% range. H is height-only RMS
on those same returned cases. Positive means too long.

| Model and BMI | No result | Arm n | Raw | Used | Cover | H | Leg n | Raw | Used | Cover | H |
|---|---|---|---|---|---|---|---|---|---|---|---|
| MHR 20 | 5% | 19 | -0.77/3.52 | -0.22/1.70/0.99/3.09 | 100% | 3.74 | 19 | -1.65/2.06 | -0.84/1.65/0.84/3.12 | 84% | 2.25 |
| MHR 25 | 5% | 19 | -0.76/3.53 | -0.24/1.79/1.21/3.17 | 100% | 3.74 | 19 | -0.73/1.51 | -0.32/1.45/1.06/2.46 | 84% | 2.25 |
| MHR 30 | 5% | 19 | -0.94/3.61 | -0.34/1.87/1.21/3.40 | 100% | 3.74 | 19 | -0.09/1.49 | 0.05/1.49/1.20/2.20 | 89% | 2.25 |
| MHR 35 | 5% | 19 | -1.22/3.74 | -0.47/1.88/1.42/3.01 | 100% | 3.74 | 19 | 0.38/1.65 | 0.32/1.58/0.99/2.49 | 84% | 2.25 |
| MHR 40 | 10% | 18 | -1.00/3.66 | -0.39/1.91/1.34/3.15 | 100% | 3.82 | 18 | 0.63/1.73 | 0.46/1.70/1.03/2.60 | 78% | 2.31 |
| MHR 46 | 15% | 17 | -0.98/3.67 | -0.34/1.97/1.28/3.27 | 100% | 3.92 | 17 | 0.76/1.79 | 0.53/1.80/1.34/2.81 | 65% | 2.37 |
| Anny 20 | 10% | 18 | 3.66/6.12 | 2.06/3.02/2.31/4.60 | 83% | 3.74 | 18 | -0.01/2.20 | 0.22/1.62/1.14/2.83 | 83% | 2.11 |
| Anny 25 | 10% | 18 | 3.58/5.65 | 2.02/2.79/1.81/4.43 | 83% | 3.74 | 18 | 0.17/2.33 | 0.32/1.63/1.28/2.85 | 83% | 2.11 |
| Anny 30 | 15% | 17 | 3.89/6.00 | 2.24/3.09/2.15/4.81 | 82% | 3.83 | 17 | 0.62/2.35 | 0.57/1.70/1.42/2.57 | 82% | 2.16 |
| Anny 35 | 15% | 17 | 3.83/6.04 | 2.21/3.16/1.96/5.00 | 82% | 3.83 | 17 | 0.97/2.47 | 0.77/1.76/1.71/2.66 | 82% | 2.16 |
| Anny 40 | 15% | 17 | 3.98/6.19 | 2.29/3.27/2.02/4.94 | 76% | 3.83 | 17 | 1.19/2.63 | 0.89/1.84/1.48/2.84 | 76% | 2.16 |
| Anny 46 | 15% | 17 | 3.81/6.12 | 2.20/3.27/1.96/4.77 | 82% | 3.83 | 17 | 1.57/2.87 | 1.12/2.01/1.30/3.03 | 76% | 2.16 |

## Reproduce

Use the [bench prerequisites](README.md) and a fresh private folder outside the checkout. From this directory run

```sh
python3 fetch.py "$work"
xcrun swiftc -O vision.swift -o "$work/vision"
curl -fL https://files.pythonhosted.org/packages/5d/da/f0c21b55e0880e19dc109fc7f414447e2e78101068ebf6368ede77b1c958/anny-0.6.2-py3-none-any.whl -o "$work/anny.whl"
python3 second.py "$work" "$work/data" 0 10
python3 second_score.py "$work" 10
python3 second.py "$work" "$work/data" 10 20
python3 second_score.py "$work" 20
```

The generator skips finished person-size pairs. Remove sample JPEGs and private data after inspection.
[NAVER Anny](https://github.com/naver/anny#license) code is [Apache 2.0](https://github.com/naver/anny/blob/main/LICENSE).
The hash-checked [0.6.2 wheel](https://pypi.org/project/anny/0.6.2/#files) supplies only
[CC0 MPFB2 assets](https://github.com/naver/anny/blob/main/src/anny/data/mpfb2/LICENSE.md) here.
The base mesh header and `rigs/standard/weights.default.json` also explicitly say CC0.
No learned checkpoint, SMPL topology, optional download or Anny installation is needed.
See [bench sources](README.md#people) for MHR and ANSUR II. No assets ship in this change.
