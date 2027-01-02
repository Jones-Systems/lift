# Where the two-stand Body Scan misses

> **Correction, 2 January 2027:** the drawn photos behind these numbers had no camera noise, though the bench said they did.
> See [CAPTURE.md](CAPTURE.md).

On a balanced stress test, Body Scan beat height alone overall but overestimated short spans
and short legs. Its nominal 80% range included only **3.3% of short legs**. These are
simulated people. The error rates depend on our choice to give rare builds equal weight.

## Development results

The estimator is pinned at `9edf8f4c`. Each of 648 bodies gets two front photos, one per
stand. 587 returned both lengths from both stands, 57 from one stand. Two failed arm
position and two failed agreement. Errors are in cm after the app blends with height.
Bias is estimate minus truth. Median and p90 are absolute. Height RMS uses the same successes.

| Length and group | Returned | Bias | RMS | Median | p90 | In range | Height RMS |
|---|---:|---:|---:|---:|---:|---:|---:|
| Arm, all | 644/648 | +0.96 | 3.83 | 2.89 | 6.32 | 71.6% | 8.42 |
| Arm, short span | 214/216 | +4.58 | 5.05 | 4.50 | 7.30 | 42.5% | 10.09 |
| Arm, 185–205 cm | 214/216 | +1.38 | 4.57 | 3.47 | 7.22 | 62.6% | 8.37 |
| Arm, long legs | 216/216 | +1.39 | 4.00 | 3.24 | 6.70 | 67.6% | 8.59 |
| Hip to ankle, all | 644/648 | +0.59 | 2.74 | 2.49 | 4.18 | 46.3% | 4.02 |
| Hip to ankle, short legs | 213/216 | +3.68 | 3.76 | 3.66 | 4.64 | 3.3% | 4.78 |

On the 201 short spans where both runs used both stands, perfect projected points gave
+0.78 cm raw bias. Substituting Vision points changed it by −0.69. Blending then added
+4.41. For 188 short legs the corresponding steps were −1.91, +4.82 and +0.76 cm.
So the height average dominated short-span bias, while point placement dominated short-leg
bias. Perfect points still pass through camera geometry and constants calibrated for Vision.

Simulated surface depth with 2 cm Gaussian noise changed arm RMS by −0.056 cm
(95% interval −0.094 to −0.019). Leg readings were unchanged.

Among 108 matched development bodies, moving from 2.6 to 3.2 m changed arm RMS by
−0.259 cm (−0.463 to −0.061). Darkening the photo by 1.5 EV changed leg RMS by
+0.291 cm (+0.183 to +0.396). The darkest rendered tone lost 18 arm and 17 leg
readings against zero losses at tone 4. Synthetic lighting and faces could affect
this gap. No real-world disparity can be estimated here.

On 432 separately reserved bodies, camera-only arm RMS was 3.78 cm (427 returned,
70.7% coverage) and leg RMS was 2.83 cm (429 returned, 44.5% coverage). Height alone
missed by 8.56 and 4.05 cm respectively. Simulated depth gave 3.73 and 2.83 cm.
Group results stay sealed.

## What was drawn

* Each grid crosses sex of the [ANSUR II template](https://ph.health.mil/topics/workplacehealth/ergo/Pages/Anthropometric-Database.aspx)
  (US Army, unrestricted public release), three height bands from 140 to 205 cm,
  three span bands (−13 to −7, ±6, +7 to +13 cm relative to the frozen height mean),
  three leg bands (−6 to −3.5, ±3, +3.5 to +6 cm) and four size bands.
  There are three development and two reserved draws per cell. Generation seeds differ.
  All 1,740 previous survey IDs, including [the tone study](NO-RESULT.md), were excluded
  before splitting the remaining templates. Local scan numbers repeat across folders.
* Size labels (BMI 18–21, 22–29, 30–39, 45–49) are **nominal**. We approximate
  waist and hip girths from the 5th, 50th, 85th and 95th adult percentiles in
  [Fryar et al., NHANES 2021–23, tables 7, 12 and 14](https://www.cdc.gov/nchs/data/series/sr_03/sr03-050.pdf)
  ([US federal data](https://wwwn.cdc.gov/nchs/nhanes/NhanesCitation.aspx)).
  Pairing those marginals, scaling girths by the square root of relative stature,
  adding 6% in the top band and extrapolating stature are assumptions.
  No mesh was weighed. Sex affects proportions and girth targets. The renderer uses
  one [MHR model](https://github.com/facebookresearch/MHR) (Apache 2.0).
* On neutral development meshes the maximum absolute miss was below 0.001 cm for
  height, joint lengths and fingertip span, and 0.461 cm for six torso widths and
  depths. A pilot showed a hollow under the chest on larger bodies. We discarded it,
  fitted another section and checked the new renders. Hems, faces and soft tissue
  still look artificial. Real phone and tape tests remain necessary. Hip-to-ankle
  length needs a joint reference. Age, disability and limb difference remain untested.
* Six different bodies share a room, outfit, requested poses and camera (24 mm,
  90 cm high, level, 2.6 m plus stand jitter). For each condition one body per
  scene repeats both stands. The 108 development subjects repeat at 2.05 and 3.2 m,
  at 2.5° pitch, with −1.5 EV, in a T-shirt, with each other skin colour and with
  a 9% wider and deeper waist. Each changes one factor. The last approximates the
  scale of the waist contrast between ages 20–29 and 60–69 in table 12. It tests
  shape only. Skin colours are the bench palette.
  An initial waist-only run also moved the hands, since the resting arms pass
  through the same heights. We rejected it, restricted the change to trunk
  vertices and checked both stands of a probe for movement outside the trunk.
  After redrawing those 216 photos the arm RMS change was −0.016 cm (−0.054 to +0.021).
* The scorer resamples whole scenes 2,000 times to keep shared poses together and
  also gives paired body intervals. It compares RMS on common successes and refusals
  on everyone. Approximate detectable arm RMS differences (2.80 times bootstrap SD,
  two-sided 5%, 80% power) range from 0.26 to 0.94 cm across groups. For short versus
  middle span it is 0.58 cm. Intervals are exploratory with no multiplicity adjustment.

## Reproduce

Use the [bench prerequisites](README.md), a checkout with history and a private, empty
work directory outside the repository. From this folder, set `work` and `candidate`
to absolute paths. Rerun an interrupted draw to resume from completed six-scene chunks.

~~~sh
python3 -B fetch.py "$work"
if command -v build-gate >/dev/null; then
  build-gate run --max-jobs 1 --label Lift -- xcrun swiftc -j 1 -O vision.swift -o "$work/vision"
else
  xcrun swiftc -j 1 -O vision.swift -o "$work/vision"
fi
python3 -B draw_types.py "$work" types-dev
python3 -B score_types.py "$work" --baseline
python3 -B score_types.py "$work" "$candidate"
~~~

For secondary depth add `--mode depth` to both scoring commands. For one-factor tests
draw again with `--repeats` and score with `--mode repeats`. Use a standalone
`bodyScan.ts`. Lower deltas favor the candidate. Keep failures beside accuracy.
The baseline command saves per-visit JSON and group Markdown locally.

Keep `types-held` sealed until the candidate is frozen. Drawing takes the explicit
set name. Scoring requires both `--set types-held` and `--open-held`, prints only
overall figures and records each pass before running it. Check any interrupted
receipt before taking further action. The guard prevents accidental reuse. Keep the directory private.
