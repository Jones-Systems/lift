# How well do Body Scan’s height averages fit other adults?

**Keep the current blend.** Both changes helped the group with the highest RMS error.
Each increased error for another group on the 648-body [development grid](#two-stand-development-grid).
The largest coverage gap was for legs. Among bodies with the shortest legs relative
to height, the nominal 80% range covered just 3.3% of returned results. Nothing here
establishes accuracy on a real phone.

**Shorter adults show different span patterns.** For women aged 70–79 in Fukui
(mean height 146.6 cm), the line predicted spans 4.15 cm too short on average.
For women aged 70–74 in Bogotá (149.5 cm) it predicted spans 0.39 cm too long,
with uncertainty spanning zero. The two studies used different poses.
The civilian surveys do not establish a better hip-to-ankle average. In the Army development
sample, women’s legs averaged 0.82 cm longer than the line predicted and men’s 0.63 cm shorter.
The leg targets themselves depend partly on sex-specific fits.

[Body Scan](../../apps/form/src/body/scan/bodyScan.ts) at `9edf8f4c` uses arm span
`1.118 H − 15.55` with spread 4.83 and hip to ankle `0.4705 H + 1.13` with spread 2.33.
H and all errors are in cm. RMS is the root mean square of the errors. **Positive bias means too long.** Spread here is the standard
deviation (SD) of the errors around their group mean. A small SD can coexist with a large bias.
At H = 170, even an exact two-stand reading retains about 45% of the arm and 42%
of the leg bias because the app assigns raw errors of 4.4 and 2.0. The app gives the photo
weight SD² / (SD² + raw error²) and the height line the rest.

## Direct checks of the arm line

These are calculations from published summary statistics, without phone scans.
Each ± is an approximate 95% margin, conditional on independent people and a normal approximation.
Use small samples and rounded summaries as signals only. RMS includes bias.
The app assumes a common 4.83 cm span SD. The two Jimma groups and several older
groups have smaller SDs, while two Bogotá groups exceed 7 cm. A single increase
would give more weight to the photo even where the current SD is already high.

| Sample, sex, years | n | Mean H | Bias | SD | RMS |
|---|---:|---:|---:|---:|---:|
| Jimma M 18–40 | 320 | 174.29 | -1.91±0.39 | 3.57±0.28 | 4.05 |
| Jimma F 18–40 | 318 | 161.08 | -2.69±0.43 | 3.92±0.30 | 4.75 |
| Fukui F 49–59 | 22 | 152.10 | +1.40±1.43 | 3.43±1.04 | 3.63 |
| Fukui F 60–69 | 26 | 149.10 | -2.86±1.87 | 4.86±1.35 | 5.56 |
| Fukui F 70–79 | 52 | 146.60 | -4.15±0.97 | 3.56±0.69 | 5.44 |
| Fukui F 80+ | 16 | 145.40 | -4.19±2.49 | 5.09±1.82 | 6.47 |
| Bogotá M 60–64 | 142 | 164.00 | +2.10±0.74 | 4.47±0.52 | 4.93 |
| Bogotá M 65–69 | 122 | 162.30 | +1.50±1.36 | 7.65±0.96 | 7.76 |
| Bogotá M 70–74 | 102 | 161.40 | +1.10±1.04 | 5.34±0.74 | 5.43 |
| Bogotá M 75–79 | 87 | 161.70 | +2.23±0.72 | 3.41±0.51 | 4.06 |
| Bogotá M 80+ | 82 | 161.50 | +1.71±0.88 | 4.07±0.63 | 4.39 |
| Bogotá F 60–64 | 240 | 152.00 | +1.39±0.50 | 3.92±0.35 | 4.15 |
| Bogotá F 65–69 | 215 | 149.80 | +0.53±0.50 | 3.71±0.35 | 3.74 |
| Bogotá F 70–74 | 183 | 149.50 | +0.39±0.56 | 3.88±0.40 | 3.89 |
| Bogotá F 75–79 | 134 | 148.50 | +0.37±1.21 | 7.17±0.86 | 7.15 |
| Bogotá F 80+ | 122 | 147.20 | -1.28±0.86 | 4.82±0.61 | 4.97 |

For mean span S, bias = 1.118 × mean H − 15.55 − S. Residual variance =
1.118² Var(H) + Var(span) − 2 × 1.118 Cov(H, span). Recover covariance from Pearson r times
both SDs, or half the sum of the two variances minus half the variance of their difference.
Use 1.96 SD / √n and 1.96 SD / √(2(n−1)) for the bias and SD margins. For RMS multiply the
sample variance by (n−1)/n before adding squared bias. Published cells do not support
individual height or BMI cuts, survey reweighting, or exact percentiles.

- [Digssie et al., Jimma University, Tables 1–4](https://doi.org/10.1186/s40101-018-0185-7)
  ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)). Middle fingertips, back to wall,
  three readings averaged. Used the 638 tabulated participants and sex-specific correlations,
  not the planned 660. The age limits describe eligibility.
- [Abe et al., Fukui, Table 1](https://doi.org/10.1186/1471-2474-9-157)
  ([CC BY 2.0](https://creativecommons.org/licenses/by/2.0/)). Middle fingertips facing a wall,
  arms horizontal. Used the SD of the paired difference for 116 women.
- [Borda et al., SABE Bogotá, Table 1](https://doi.org/10.21203/rs.2.10875/v1)
  ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), preprint). Standing height,
  seated middle-fingertip span, three readings averaged. The table totals 1,429 people
  against 1,436 reported in the text. Used cell counts and paired-difference SDs.
  Protocol, selection, age and location all differ. These comparisons cannot isolate ancestry.

## What a change in height does

[Sorkin et al., Baltimore longitudinal study](https://pubmed.ncbi.nlm.nih.gov/10547143/)
report mean losses from age 30 to 70 of about 3 cm for men and 5 cm for women, rising to 5
and 8 cm by 80. Below is a sensitivity calculation for one hypothetical person, holding
limbs fixed. It makes no claim that an individual's span stays constant.

Start at 170 with both lengths on the line and perfectly calibrated photos. Suppose the
entire loss D is in the trunk and also reduces nose-to-ankle distance by D. With two usable
stands and no depth, multiply each original length by `0.87 × typed height / (0.87 × 170 − D)`.
Round that and the assigned error (2.6% or 1.2% of typed height) to tenths before blending.
Each pair of rows uses the same new photo, first with current then previous height.

| Loss | Typed | Raw span bias | Used span bias | Raw leg bias | Used leg bias |
|---:|---:|---:|---:|---:|---:|
| 3 | 167 | +0.49 | -1.21 | +0.19 | -0.49 |
| 3 | 170 | +3.59 | +1.96 | +1.69 | +0.97 |
| 5 | 165 | +0.79 | -2.03 | +0.39 | -0.78 |
| 5 | 170 | +6.09 | +3.33 | +2.89 | +1.66 |
| 8 | 162 | +1.29 | -3.12 | +0.59 | -1.15 |
| 8 | 170 | +9.99 | +5.46 | +4.69 | +2.70 |

If nose-to-ankle instead stays at 87% of current height, raw bias with current height
is zero. Entering the previous height multiplies raw lengths by 170/(170−D).
With D = 5 and current height, the height-only biases are −5.59 and −2.35.
A shorter typed height alone cannot identify how much trunk height someone lost.

## What civilian surveys can check

Neither survey measures fingertip span or hip-to-ankle joint centres. Each column uses
**its own** weighted line fitted to adults, and reports predicted minus observed segment
length. Transferring these offsets or SDs directly to the app would change the landmarks.
For example, at 75+ the upper leg and standing minus sitting height move in opposite
directions relative to their lines. At BMI 40–<50 the upper-leg SD reaches 2.82, up
from 1.93 below 25. CDC flags that adipose tissue can affect both tape measurements.

| Group | n 2017–20¹ | Upper arm bias | SD | Upper leg bias | SD | n III | Standing minus sitting bias | SD |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| All | 7832 | 0 (fit) | 1.69±0.06 | 0 (fit) | 2.26±0.09 | 15908 | 0 (fit) | 2.32±0.04 |
| 135–<155 | 959 | -0.07±0.11 | 1.66±0.12 | +0.11±0.19 | 2.16±0.16 | 1899 | -0.38±0.12 | 2.51±0.14 |
| 155–<165 | 2529 | +0.00±0.08 | 1.70±0.07 | -0.04±0.08 | 2.32±0.13 | 5296 | +0.12±0.06 | 2.21±0.07 |
| 165–<175 | 2566 | +0.02±0.10 | 1.68±0.08 | -0.02±0.11 | 2.20±0.10 | 5438 | -0.00±0.07 | 2.28±0.06 |
| 175–<185 | 1471 | +0.05±0.13 | 1.63±0.08 | +0.05±0.10 | 2.29±0.14 | 2786 | +0.02±0.09 | 2.40±0.13 |
| 185–215 | 307 | -0.25±0.34 | 1.98±0.37 | -0.07±0.28 | 2.37±0.18 | 489 | -0.23±0.31 | 2.54±0.31 |
| Women | 3974 | +0.08±0.05 | 1.69±0.07 | +0.11±0.06 | 2.31±0.09 | 8338 | -0.04±0.05 | 2.32±0.06 |
| Men | 3858 | -0.09±0.05 | 1.68±0.09 | -0.12±0.06 | 2.20±0.11 | 7570 | +0.04±0.05 | 2.33±0.06 |
| 20–39 | 2386 | +0.32±0.08 | 1.60±0.11 | -0.85±0.10 | 2.14±0.09 | 6502 | +0.29±0.05 | 2.26±0.09 |
| 40–59 | 2649 | +0.07±0.06 | 1.65±0.06 | +0.29±0.09 | 2.13±0.12 | 4326 | +0.34±0.08 | 2.22±0.06 |
| 60–74 | 2045 | -0.35±0.11 | 1.70±0.10 | +0.72±0.15 | 2.19±0.14 | 3261 | -0.68±0.10 | 2.15±0.07 |
| 75+ | 752 | -0.86±0.21 | 1.75±0.14 | +0.63±0.22 | 2.34±0.21 | 1819 | -1.99±0.18 | 2.37±0.09 |
| BMI <25 | 2013 | +0.83±0.10 | 1.49±0.17 | -0.06±0.13 | 1.93±0.09 | 6290 | -0.32±0.07 | 2.31±0.06 |
| 25–<30 | 2526 | +0.10±0.07 | 1.51±0.08 | -0.11±0.12 | 2.12±0.15 | 5538 | +0.01±0.07 | 2.24±0.06 |
| 30–<35 | 1723 | -0.43±0.11 | 1.59±0.10 | -0.06±0.18 | 2.29±0.14 | 2618 | +0.51±0.10 | 2.31±0.13 |
| 35–<40 | 888 | -0.61±0.19 | 1.72±0.12 | +0.16±0.23 | 2.69±0.21 | 945 | +0.70±0.24 | 2.38±0.14 |
| 40–<50 | 575 | -0.99±0.19 | 1.74±0.18 | +0.54±0.27 | 2.82±0.21 | 447 | +1.02±0.39 | 2.47±0.25 |
| 50+ | 107 | -1.67±0.59 | 2.12±0.36 | +0.70±0.94 | 3.33±0.69 | 70 | +1.03±0.91 | 2.24±0.36 |
| Mexican American | 916 | +0.17±0.21 | 1.59±0.16 | +0.06±0.22 | 2.20±0.13 | 4250 | +0.46±0.13 | 1.93±0.05 |
| Other Hispanic | 802 | +0.01±0.25 | 1.64±0.11 | -0.23±0.21 | 2.34±0.20 | — | — | — |
| NH White | 2713 | -0.04±0.06 | 1.67±0.09 | +0.26±0.08 | 2.14±0.12 | 6581 | +0.25±0.04 | 2.18±0.05 |
| NH Black | 2070 | -0.36±0.20 | 1.75±0.11 | -1.41±0.21 | 2.45±0.14 | 4436 | -2.27±0.13 | 2.31±0.07 |
| NH Asian | 958 | +0.80±0.14 | 1.57±0.08 | +0.22±0.23 | 2.08±0.13 | — | — | — |
| Other incl. multiracial | 373 | +0.10±0.24 | 1.73±0.16 | -0.23±0.27 | 2.29±0.36 | — | — | — |
| Other (III) | — | — | — | — | — | 641 | +0.39±0.24 | 2.19±0.16 |

¹ 2017–March 2020. Height bands in cm, age in years, BMI in kg/m². NH means non-Hispanic.
Survey categories differ. A dash indicates no comparable category. Counts are unweighted.
These are cross-sectional contrasts, sensitive to cohort, posture and measurement technique.

- CDC/NCHS [public-domain survey files](https://wwwn.cdc.gov/nchs/nhanes/NhanesCitation.aspx),
  used for [statistical reporting only](https://www.cdc.gov/nchs/policy/data-user-agreement.html).
  Restrict to age ≥20, H 135–215, positive exam weight,
  available BMI and measurements. Exclude reported pregnancy (RIDEXPRG or adult MAPF12 = 1).
  Use RIDAGEYR, RIAGENDR, RIDRETH3 or HSAGEIR, HSSEX, DMARETHN. These reporting groups
  do not measure ancestry or skin tone. Neither grouping enters the app.
- [2017–March 2020 body measures](https://wwwn.cdc.gov/Nchs/Data/Nhanes/Public/2017/DataFiles/P_BMX.htm)
  joined to [demographics](https://wwwn.cdc.gov/Nchs/Data/Nhanes/Public/2017/DataFiles/P_DEMO.htm)
  by SEQN. Retained 7,832 of 8,544 examined adults, no height comment flag. Weighted by
  WTMECPRP. [Manual](https://wwwn.cdc.gov/nchs/data/nhanes/public/2017/manuals/2017_Anthropometry_Procedures_Manual.pdf)
  defines upper arm (acromion region to elbow, BMXARML) and upper leg (groin crease to
  upper patella, BMXLEG). Fitted lines 0.229857 H − 0.910 and 0.290942 H − 9.467.
- [1988–94 NHANES III examination file](https://wwwn.cdc.gov/nchs/nhanes/nhanes3/datafiles.aspx)
  and [codebook](https://wwwn.cdc.gov/Nchs/data/nhanes3/1a/exam-acc.pdf). Retained 15,908 of
  16,573 positive-weight adults. WTPFEX6, unsubstituted BMPHT minus [erect seated
  height](https://wwwn.cdc.gov/Nchs/data/nhanes3/manuals/anthro.pdf) BMPSITHT, missing codes
  excluded. Fitted line 0.532674 H − 9.824. The seat surface depends on soft tissue.
- ± gives an approximate 95% margin from [Taylor linearization](https://wwwn.cdc.gov/nchs/nhanes/tutorials/varianceestimation.aspx)
  of each weighted domain mean and SD, including the fitted line. Sum influences by masked
  PSU within stratum (SDMVPSU/SDMVSTRA or SDPPSU6/SDPSTRA6), retaining zero contributions
  outside the domain. Use full-design t multipliers 2.060 and 2.010 (25 and 49 degrees of
  freedom). Treat sparse tails as exploratory. No adjustment for multiple comparisons.
  A zero overall mean follows from fitting an intercept.

## What the Army development sample can check

Measured span and the bench's **constructed** leg target. [Army public release and code
definitions](https://ph.health.mil/topics/workplacehealth/ergo/Pages/Anthropometric-Database.aspx),
[ANSUR II files](https://www.openlab.psu.edu/ansur2/) and [joint construction](people.py). The Army cleared the data for unlimited public release.
See also [US government works](https://uscode.house.gov/us/usc/t17/s105/).
Take the union of `choose` in [scans.py](scans.py) across the five `dev*` sets, one vote
per distinct (sex, subject ID), without civilian weighting. Height 143.9–195.2, age 18–58,
BMI 17.9–41.3 from measured mass and stature. Use SubjectNumericRace single codes 1–4 and
pool all remaining responses. No such label enters an estimate. These data helped fit
the original lines, so agreement is expected. Brackets give percentile 95% intervals
from 5,000 resamples of people within each row (NumPy seed 509). Three people at BMI
40+ count in totals but are too few to assess separately.

| Group | n | Span bias | Span SD | Leg bias | Leg SD |
|---|---:|---:|---:|---:|---:|
| All | 733 | 0.01 [-0.33, 0.35] | 4.68 [4.43, 4.93] | -0.07 [-0.24, 0.09] | 2.30 [2.18, 2.41] |
| 135–<155 | 36 | -0.06 [-1.81, 1.77] | 5.35 [3.99, 6.48] | 0.26 [-0.57, 1.15] | 2.60 [1.86, 3.20] |
| 155–<165 | 222 | -0.05 [-0.64, 0.51] | 4.41 [3.84, 4.99] | -0.38 [-0.63, -0.11] | 1.96 [1.78, 2.12] |
| 165–<175 | 262 | -0.41 [-0.97, 0.13] | 4.63 [4.27, 4.97] | 0.09 [-0.21, 0.39] | 2.46 [2.27, 2.64] |
| 175–<185 | 179 | 0.40 [-0.33, 1.13] | 4.95 [4.47, 5.39] | 0.11 [-0.23, 0.44] | 2.29 [2.01, 2.55] |
| 185–215 | 34 | 1.76 [0.47, 3.04] | 3.92 [2.90, 4.76] | -0.72 [-1.55, 0.05] | 2.41 [1.84, 2.84] |
| Women | 358 | 0.42 [-0.04, 0.88] | 4.43 [4.09, 4.76] | -0.82 [-1.03, -0.60] | 2.07 [1.91, 2.23] |
| Men | 375 | -0.37 [-0.88, 0.12] | 4.87 [4.50, 5.23] | 0.63 [0.40, 0.87] | 2.28 [2.10, 2.45] |
| <40 | 606 | 0.27 [-0.10, 0.63] | 4.60 [4.31, 4.89] | 0.07 [-0.11, 0.26] | 2.26 [2.13, 2.38] |
| 40–59 | 127 | -1.21 [-2.05, -0.38] | 4.87 [4.31, 5.38] | -0.75 [-1.16, -0.34] | 2.36 [2.05, 2.64] |
| BMI <25 | 259 | 0.85 [0.31, 1.38] | 4.42 [3.99, 4.82] | -0.63 [-0.90, -0.37] | 2.18 [1.97, 2.38] |
| 25–<30 | 337 | -0.23 [-0.74, 0.27] | 4.78 [4.39, 5.17] | 0.05 [-0.20, 0.29] | 2.30 [2.12, 2.47] |
| 30–<35 | 111 | -0.53 [-1.36, 0.33] | 4.51 [3.99, 4.97] | 0.69 [0.27, 1.10] | 2.19 [1.86, 2.50] |
| 35–<40 | 23 | -2.59 [-4.55, -0.71] | 4.77 [3.39, 5.84] | 0.65 [-0.42, 1.62] | 2.58 [1.57, 3.23] |
| White | 403 | 1.19 [0.77, 1.61] | 4.27 [4.00, 4.52] | 0.54 [0.35, 0.74] | 1.94 [1.80, 2.07] |
| Black | 138 | -3.42 [-4.17, -2.64] | 4.51 [3.84, 5.18] | -2.16 [-2.48, -1.84] | 1.92 [1.70, 2.14] |
| Hispanic | 65 | 0.21 [-0.72, 1.10] | 3.81 [3.24, 4.27] | 0.67 [0.19, 1.13] | 1.90 [1.49, 2.32] |
| Asian | 14 | 2.58 [-0.59, 5.63] | 5.98 [3.66, 7.75] | 2.48 [1.67, 3.27] | 1.52 [0.94, 1.91] |
| Other or multiple | 113 | -0.44 [-1.24, 0.35] | 4.36 [3.78, 4.90] | -0.47 [-0.93, -0.01] | 2.45 [2.09, 2.78] |

### Would sex or age add information?

RMS of refitted linear models. Leave one person out in the Army sample and one design
stratum out in each civilian survey, scoring held-out predictions with the original weights.
Add reported sex or age as a single additive term. No category is inferred for the app.

| Predictor | Army span | Army leg | Upper arm | Upper leg | Standing minus sitting |
|---|---:|---:|---:|---:|---:|
| Height | 4.68 | 2.30 | 1.69 | 2.26 | 2.32 |
| + sex | 4.62 | 2.09 | 1.69 | 2.26 | 2.32 |
| + age | 4.67 | 2.30 | 1.65 | 2.16 | 2.27 |
| + both | 4.60 | 2.09 | 1.65 | 2.15 | 2.26 |

The largest sex gain, 0.21 cm, is for a target constructed with sex-specific landmark
fits. It may partly reflect that construction. The age gains in civilians concern only
the proxy measurements. These results give no basis to request new profile fields.

## Two-stand development grid

The rule required a paired 95% interval showing lower RMS in the worst group and
no clear regression elsewhere. The two changes were fixed before comparing scores. Each changes only the calculation in
`usedLength`. The four-SD plausibility test in `lengthsOf` also reads `LENGTH_AVERAGES`,
so editing the shared constants would confound the experiment. All raw results and
refusals matched exactly. Both candidates failed. Tuning stopped and no holdout was opened.

- **Curve** adds `0.20 × (max(160−H, 0) − max(H−180, 0))` to the arm average before
  blending. This brings the slope at both ends down to 0.918. No civilian evidence
  here supports a new slope for joint-centre leg length.
- **Wider spread** multiplies each prior SD by 1.25 before computing both the weight
  and range. At H = 170 after two stands the arm reading gets 65% instead of 55%
  of the weight. This helps bodies far from the line but passes more photo error through.
- **Ends** is a coverage diagnostic only. Widen the current half-range by 25% below
  160 or above 180, with no change in point error or refusals. It brought overall span
  coverage to 80.7% but left short spans at 59.8% and middle spans at 96.8%. Short
  legs reached only 11.3%. No range change recommended from these data.

| Group | Returned | Height RMS | Current | Curve | Wider spread |
|---|---:|---:|---:|---:|---:|
| Short span | 214/216 | 10.09 | 5.05 | 4.74 | 4.31 |
| Middle span | 216/216 | 3.28 | 2.50 | 2.52 | **2.77** |
| Long span | 214/216 | 10.03 | 3.53 | **3.93** | 2.93 |
| Short leg | 213/216 | 4.78 | 3.76 | unchanged | 3.59 |
| Middle leg | 215/216 | 1.74 | 1.42 | unchanged | **1.45** |
| Long leg | 216/216 | 4.76 | 2.55 | unchanged | 2.19 |

Numbers after counts are RMS in cm. Bold marks clear regressions. With 2,000 paired
resamples of **people**, the curve moved short spans by −0.308 [−0.445, −0.150]
and long spans by +0.398 [+0.238, +0.560]. Wider spread moved short spans by
−0.739 [−0.813, −0.663] and middle spans by +0.277 [+0.205, +0.354]. For legs
those short and middle deltas were −0.167 [−0.184, −0.149] and +0.029 [+0.006, +0.052].
Resampling whole matched scenes below gives the same decisions. These exploratory
intervals describe simulation variability only. The small leg increase is enough to
fail the no-regression rule. Its practical significance remains unclear.

### Reading the detailed tables

Each result cell shows **signed bias / RMS / median absolute miss / 90th percentile
absolute miss / percent inside the 80% range**. Height RMS uses the original line on
the same returned people. Counts include every attempt. “None” includes refused visits
and withheld lengths. Δ is candidate minus current RMS [paired 95% interval]. Negative
helps. Ends gives coverage in percent. See [bench assumptions](README.md).

The camera comparison uses the `types-dev` grid (seed 9214703, `type_grid.py`
and `draw_types.py` at `97d85d76`), one front image per stand with lifted
shadows on weak readings. There are 108 scenes with six bodies each, three bodies per
combination of template sex, height, span, leg and nominal BMI. Short and long spans
are 7–13 cm from the Army line, middle spans within 6 cm. Leg offsets are 3.5–6
and up to 3 cm, respectively. These are designed stress cases. Neither the frequency
of these proportions nor the joint centres are established for civilian populations.
Coverage and RMS pooled over this grid depend on the chosen proportions.

For each comparison run [estimate.mjs](estimate.mjs) with `--rescue` on the same
observations, once per version. Check exact equality outside `used`. Resample
the represented scenes (108 overall) with replacement 2,000 times (NumPy
`default_rng(183794)` restarted for each row). Take percentiles 2.5 and 97.5
of paired RMS differences on returns. The secondary depth run adds independent
2 cm Gaussian noise to simulated surface depths (seed 849832). Current estimates matched
the grid's saved baseline for every visit in both runs. Simulated depth leaves the
same trade-off, +0.409 [0.209, 0.613] for the curve on long spans and +0.244
[0.170, 0.321] for wider spread on middle spans. Leg results stayed identical.

<details>
<summary>Camera results by group</summary>

### Arm span

| Group | Returned (none) | Height RMS | Current | Curve | Δ RMS | Wider spread | Δ RMS | Ends % |
|---|---|---|---|---|---|---|---|---|
| All | 644/648 (0.6%) | 8.42 | +0.96 / 3.83 / 2.89 / 6.32 / 71.6 | +0.75 / 3.84 / 2.97 / 6.01 / 69.9 | +0.003 [-0.124, +0.138] | +1.17 / 3.41 / 2.31 / 5.71 / 82.5 | -0.428 [-0.511, -0.337] | 80.7 |
| female | 321/324 (0.9%) | 8.37 | +1.11 / 3.90 / 2.93 / 6.36 / 72.3 | +0.87 / 3.88 / 2.95 / 6.11 / 68.2 | -0.016 [-0.160, +0.131] | +1.33 / 3.49 / 2.36 / 5.74 / 82.6 | -0.408 [-0.501, -0.310] | 80.4 |
| male | 323/324 (0.3%) | 8.46 | +0.81 / 3.77 / 2.85 / 6.22 / 70.9 | +0.63 / 3.79 / 2.98 / 5.86 / 71.5 | +0.023 [-0.111, +0.160] | +1.01 / 3.32 / 2.16 / 5.66 / 82.4 | -0.449 [-0.543, -0.354] | 81.1 |
| 140–155 | 215/216 (0.5%) | 8.48 | +0.48 / 3.03 / 2.42 / 4.87 / 78.1 | +1.44 / 3.30 / 2.62 / 5.20 / 70.2 | +0.272 [+0.118, +0.432] | +0.60 / 2.55 / 1.87 / 4.15 / 89.8 | -0.472 [-0.598, -0.328] | 90.7 |
| 156–184 | 215/216 (0.5%) | 8.40 | +1.03 / 3.76 / 2.88 / 6.05 / 74.0 | +1.02 / 3.75 / 2.86 / 6.02 / 74.9 | -0.006 [-0.026, +0.015] | +1.26 / 3.31 / 2.16 / 5.37 / 83.7 | -0.449 [-0.576, -0.308] | 77.2 |
| 185–205 | 214/216 (0.9%) | 8.37 | +1.38 / 4.57 / 3.47 / 7.22 / 62.6 | -0.21 / 4.39 / 3.60 / 6.70 / 64.5 | -0.180 [-0.487, +0.119] | +1.66 / 4.17 / 3.30 / 6.41 / 73.8 | -0.400 [-0.539, -0.256] | 74.3 |
| short span | 214/216 (0.9%) | 10.09 | +4.58 / 5.05 / 4.50 / 7.30 / 42.5 | +4.37 / 4.74 / 4.48 / 6.58 / 41.1 | -0.308 [-0.498, -0.108] | +3.56 / 4.31 / 3.54 / 6.47 / 67.8 | -0.739 [-0.820, -0.653] | 59.8 |
| middle span | 216/216 (0.0%) | 3.28 | +0.98 / 2.50 / 1.77 / 4.06 / 92.6 | +0.75 / 2.52 / 1.72 / 4.01 / 91.2 | +0.023 [-0.192, +0.233] | +1.21 / 2.77 / 1.83 / 4.43 / 93.1 | +0.277 [+0.192, +0.362] | 96.8 |
| long span | 214/216 (0.9%) | 10.03 | -2.68 / 3.53 / 2.54 / 5.65 / 79.4 | -2.87 / 3.93 / 2.80 / 6.30 / 77.1 | +0.398 [+0.198, +0.602] | -1.25 / 2.93 / 1.86 / 4.70 / 86.4 | -0.602 [-0.767, -0.429] | 85.5 |
| short leg | 213/216 (1.4%) | 8.17 | +0.66 / 3.62 / 2.58 / 6.03 / 77.9 | +0.50 / 3.57 / 2.70 / 5.78 / 74.6 | -0.055 [-0.241, +0.139] | +0.74 / 3.20 / 1.91 / 5.22 / 85.9 | -0.421 [-0.544, -0.288] | 84.5 |
| middle leg | 215/216 (0.5%) | 8.48 | +0.84 / 3.87 / 2.88 / 6.02 / 69.3 | +0.58 / 3.85 / 2.90 / 5.89 / 71.2 | -0.016 [-0.262, +0.230] | +1.07 / 3.37 / 2.30 / 5.40 / 83.7 | -0.493 [-0.631, -0.362] | 79.5 |
| long leg | 216/216 (0.0%) | 8.59 | +1.39 / 4.00 / 3.24 / 6.70 / 67.6 | +1.17 / 4.08 / 3.30 / 6.45 / 63.9 | +0.073 [-0.142, +0.291] | +1.70 / 3.63 / 2.79 / 5.98 / 77.8 | -0.374 [-0.510, -0.214] | 78.2 |
| BMI 18–21 | 161/162 (0.6%) | 8.35 | +0.97 / 3.86 / 2.98 / 6.29 / 70.2 | +0.76 / 3.80 / 2.99 / 5.87 / 71.4 | -0.057 [-0.247, +0.138] | +1.16 / 3.43 / 2.41 / 5.72 / 82.0 | -0.431 [-0.549, -0.303] | 83.9 |
| BMI 22–29 | 162/162 (0.0%) | 8.44 | +0.97 / 3.81 / 2.85 / 6.33 / 72.8 | +0.77 / 3.88 / 2.92 / 5.70 / 69.1 | +0.069 [-0.120, +0.265] | +1.17 / 3.35 / 2.14 / 5.56 / 82.7 | -0.465 [-0.602, -0.320] | 80.9 |
| BMI 30–39 | 160/162 (1.2%) | 8.51 | +0.86 / 3.76 / 2.87 / 5.97 / 71.2 | +0.65 / 3.82 / 2.87 / 6.10 / 69.4 | +0.068 [-0.102, +0.247] | +1.04 / 3.34 / 2.20 / 5.38 / 81.9 | -0.420 [-0.537, -0.290] | 79.4 |
| BMI 45–49 | 161/162 (0.6%) | 8.38 | +1.05 / 3.91 / 2.93 / 6.52 / 72.0 | +0.82 / 3.84 / 2.93 / 6.01 / 69.6 | -0.064 [-0.293, +0.175] | +1.31 / 3.51 / 2.31 / 5.94 / 83.2 | -0.398 [-0.537, -0.253] | 78.9 |

### Hip to ankle

| Group | Returned (none) | Height RMS | Current | Wider spread | Δ RMS | Ends % |
|---|---|---|---|---|---|---|
| All | 644/648 (0.6%) | 4.02 | +0.59 / 2.74 / 2.49 / 4.18 / 46.3 | +0.71 / 2.56 / 2.22 / 3.95 / 57.3 | -0.180 [-0.194, -0.165] | 56.5 |
| female | 321/324 (0.9%) | 4.01 | +0.54 / 2.70 / 2.37 / 4.20 / 49.2 | +0.66 / 2.51 / 2.02 / 3.96 / 61.1 | -0.186 [-0.204, -0.167] | 58.9 |
| male | 323/324 (0.3%) | 4.03 | +0.64 / 2.79 / 2.59 / 4.14 / 43.3 | +0.76 / 2.62 / 2.35 / 3.89 / 53.6 | -0.174 [-0.192, -0.155] | 54.2 |
| 140–155 | 215/216 (0.5%) | 4.07 | +0.44 / 2.59 / 2.33 / 3.82 / 46.0 | +0.52 / 2.40 / 2.02 / 3.62 / 55.3 | -0.184 [-0.211, -0.158] | 57.2 |
| 156–184 | 215/216 (0.5%) | 3.96 | +0.67 / 2.75 / 2.48 / 4.05 / 46.0 | +0.80 / 2.58 / 2.21 / 3.89 / 55.8 | -0.170 [-0.201, -0.137] | 48.4 |
| 185–205 | 214/216 (0.9%) | 4.03 | +0.66 / 2.89 / 2.69 / 4.32 / 46.7 | +0.82 / 2.71 / 2.36 / 4.12 / 60.7 | -0.186 [-0.223, -0.151] | 64.0 |
| short span | 214/216 (0.9%) | 4.02 | +0.62 / 2.74 / 2.51 / 4.03 / 43.9 | +0.75 / 2.57 / 2.27 / 3.88 / 57.5 | -0.173 [-0.208, -0.138] | 53.3 |
| middle span | 216/216 (0.0%) | 4.08 | +0.56 / 2.85 / 2.69 / 4.30 / 41.7 | +0.68 / 2.68 / 2.41 / 4.10 / 54.2 | -0.175 [-0.205, -0.145] | 54.2 |
| long span | 214/216 (0.9%) | 3.96 | +0.59 / 2.64 / 2.27 / 4.04 / 53.3 | +0.71 / 2.45 / 1.92 / 3.88 / 60.3 | -0.193 [-0.223, -0.163] | 62.1 |
| short leg | 213/216 (1.4%) | 4.78 | +3.68 / 3.76 / 3.66 / 4.64 / 3.3 | +3.49 / 3.59 / 3.51 / 4.55 / 9.9 | -0.167 [-0.186, -0.148] | 11.3 |
| middle leg | 215/216 (0.5%) | 1.74 | +0.55 / 1.42 / 1.00 / 2.48 / 89.3 | +0.68 / 1.45 / 1.04 / 2.58 / 90.7 | +0.029 [+0.005, +0.054] | 94.9 |
| long leg | 216/216 (0.0%) | 4.76 | -2.42 / 2.55 / 2.43 / 3.40 / 45.8 | -1.99 / 2.19 / 2.00 / 3.07 / 70.8 | -0.363 [-0.384, -0.343] | 63.0 |
| BMI 18–21 | 161/162 (0.6%) | 4.08 | +0.15 / 2.74 / 2.68 / 3.96 / 41.6 | +0.20 / 2.52 / 2.41 / 3.70 / 55.9 | -0.221 [-0.240, -0.203] | 52.8 |
| BMI 22–29 | 162/162 (0.0%) | 4.01 | +0.56 / 2.65 / 2.53 / 3.79 / 47.5 | +0.67 / 2.45 / 2.22 / 3.62 / 57.4 | -0.205 [-0.224, -0.185] | 56.2 |
| BMI 30–39 | 160/162 (1.2%) | 3.99 | +0.68 / 2.72 / 2.35 / 4.28 / 48.1 | +0.82 / 2.55 / 2.02 / 4.00 / 61.3 | -0.178 [-0.201, -0.153] | 58.1 |
| BMI 45–49 | 161/162 (0.6%) | 4.01 | +0.96 / 2.85 / 2.44 / 4.45 / 47.8 | +1.17 / 2.73 / 2.33 / 4.39 / 54.7 | -0.120 [-0.150, -0.091] | 59.0 |

</details>

<details>
<summary>Simulated depth by group, arm span</summary>

### Arm span

| Group | Returned (none) | Height RMS | Current | Curve | Δ RMS | Wider spread | Δ RMS | Ends % |
|---|---|---|---|---|---|---|---|---|
| All | 644/648 (0.6%) | 8.42 | +1.10 / 3.78 / 2.83 / 6.28 / 70.2 | +0.89 / 3.77 / 2.89 / 5.92 / 71.0 | -0.012 [-0.138, +0.122] | +1.34 / 3.32 / 2.26 / 5.45 / 83.7 | -0.458 [-0.533, -0.375] | 80.9 |
| female | 321/324 (0.9%) | 8.37 | +1.24 / 3.84 / 2.82 / 6.34 / 69.8 | +1.00 / 3.81 / 3.00 / 6.16 / 70.7 | -0.027 [-0.169, +0.120] | +1.49 / 3.40 / 2.31 / 5.74 / 82.6 | -0.438 [-0.525, -0.343] | 80.1 |
| male | 323/324 (0.3%) | 8.46 | +0.96 / 3.72 / 2.84 / 6.08 / 70.6 | +0.78 / 3.72 / 2.82 / 5.81 / 71.2 | +0.003 [-0.131, +0.141] | +1.19 / 3.24 / 2.21 / 5.31 / 84.8 | -0.480 [-0.564, -0.393] | 81.7 |
| 140–155 | 215/216 (0.5%) | 8.48 | +0.59 / 2.98 / 2.34 / 4.71 / 77.2 | +1.55 / 3.29 / 2.58 / 5.17 / 71.6 | +0.309 [+0.162, +0.460] | +0.73 / 2.51 / 1.87 / 4.09 / 91.2 | -0.474 [-0.600, -0.328] | 91.2 |
| 156–184 | 215/216 (0.5%) | 8.40 | +1.17 / 3.74 / 2.83 / 6.21 / 71.6 | +1.16 / 3.73 / 2.73 / 6.07 / 72.6 | -0.008 [-0.029, +0.013] | +1.43 / 3.26 / 2.21 / 5.36 / 83.7 | -0.477 [-0.593, -0.346] | 76.7 |
| 185–205 | 214/216 (0.9%) | 8.37 | +1.55 / 4.47 / 3.54 / 7.13 / 61.7 | -0.04 / 4.23 / 3.42 / 6.54 / 68.7 | -0.248 [-0.539, +0.048] | +1.87 / 4.02 / 2.98 / 6.44 / 76.2 | -0.450 [-0.580, -0.321] | 74.8 |
| short span | 214/216 (0.9%) | 10.09 | +4.69 / 5.10 / 4.70 / 7.32 / 38.3 | +4.48 / 4.79 / 4.57 / 6.61 / 39.7 | -0.309 [-0.498, -0.108] | +3.69 / 4.34 / 3.74 / 6.52 / 68.2 | -0.763 [-0.838, -0.681] | 56.1 |
| middle span | 216/216 (0.0%) | 3.28 | +1.15 / 2.43 / 1.70 / 3.96 / 92.6 | +0.92 / 2.41 / 1.60 / 3.84 / 93.5 | -0.018 [-0.213, +0.181] | +1.41 / 2.67 / 1.79 / 4.41 / 93.1 | +0.244 [+0.170, +0.321] | 97.2 |
| long span | 214/216 (0.9%) | 10.03 | -2.54 / 3.32 / 2.45 / 5.07 / 79.4 | -2.73 / 3.72 / 2.62 / 5.90 / 79.4 | +0.409 [+0.209, +0.613] | -1.08 / 2.67 / 1.63 / 4.27 / 89.7 | -0.642 [-0.796, -0.481] | 89.3 |
| short leg | 213/216 (1.4%) | 8.17 | +0.78 / 3.59 / 2.43 / 5.90 / 74.6 | +0.62 / 3.52 / 2.68 / 5.63 / 75.6 | -0.071 [-0.262, +0.131] | +0.89 / 3.12 / 1.96 / 4.94 / 87.3 | -0.471 [-0.585, -0.352] | 83.1 |
| middle leg | 215/216 (0.5%) | 8.48 | +0.99 / 3.79 / 2.83 / 5.88 / 68.8 | +0.73 / 3.77 / 2.83 / 5.92 / 71.6 | -0.020 [-0.258, +0.220] | +1.25 / 3.27 / 2.11 / 5.18 / 85.1 | -0.518 [-0.646, -0.394] | 81.4 |
| long leg | 216/216 (0.0%) | 8.59 | +1.54 / 3.94 / 3.10 / 6.53 / 67.1 | +1.32 / 3.99 / 3.16 / 6.35 / 65.7 | +0.048 [-0.164, +0.255] | +1.88 / 3.55 / 2.69 / 5.92 / 78.7 | -0.392 [-0.519, -0.238] | 78.2 |
| BMI 18–21 | 161/162 (0.6%) | 8.35 | +1.09 / 3.77 / 2.89 / 6.08 / 68.3 | +0.87 / 3.69 / 2.89 / 5.63 / 72.7 | -0.076 [-0.256, +0.120] | +1.30 / 3.29 / 2.36 / 5.36 / 83.9 | -0.476 [-0.592, -0.356] | 82.6 |
| BMI 22–29 | 162/162 (0.0%) | 8.44 | +1.12 / 3.80 / 2.79 / 6.39 / 71.6 | +0.92 / 3.87 / 2.92 / 6.38 / 71.0 | +0.065 [-0.126, +0.267] | +1.35 / 3.33 / 2.31 / 5.75 / 83.3 | -0.474 [-0.604, -0.336] | 79.0 |
| BMI 30–39 | 160/162 (1.2%) | 8.51 | +0.98 / 3.64 / 2.70 / 5.84 / 71.2 | +0.77 / 3.69 / 2.75 / 5.90 / 71.2 | +0.042 [-0.128, +0.221] | +1.18 / 3.17 / 2.07 / 5.13 / 85.0 | -0.478 [-0.585, -0.360] | 82.5 |
| BMI 45–49 | 161/162 (0.6%) | 8.38 | +1.23 / 3.90 / 2.83 / 6.52 / 69.6 | +1.00 / 3.82 / 3.00 / 6.13 / 68.9 | -0.077 [-0.301, +0.163] | +1.53 / 3.49 / 2.27 / 6.02 / 82.6 | -0.410 [-0.539, -0.279] | 79.5 |

</details>


## Would the same changes help the civilian samples?

**Simulation, arm span only.** The reported moments allow a sensitivity test without
assuming Army proportions. The curve raised RMS by 0.33 cm for simulated Bogotá
women aged 60–64. Wider spread helped in both Bogotá cells with residual SD above 7,
but its benefit was unclear in Jimma. The upper-leg and sitting-height data cannot
supply hip-to-ankle truth for this test.

For each published cell above, draw 10,000 synthetic (H, span) pairs from a bivariate
normal with the reported moments (NumPy seed 613, one stream in table order).
Cross each pair with the 30 same-sex `dev-rounds` donors in the two-stand comparison,
including all failures. Of 30 donors each, 30 female and 27 male bodies returned spans.
Add each donor's signed raw error divided by its height times the new height to the new
span. Use the donor's number of usable stands, the app's 135–215 cm limits, four-SD
rule and rounding, then compare all three blends on shared successes.

Each row below thus has 300,000 combinations but **only 30 error donors**. Intervals
resample those donors together across methods, conditional on fixed published moments,
with the same 2,000-draw procedure. This ignores uncertainty in the moments and assumes
photo errors transfer independently of age, BMI and proportions within sex. Reusing
the same donors across rows makes rows dependent. No real person from those studies
was photographed here. The “None” column describes only this simulation.

<details>
<summary>Simulated civilian span results by study, sex and age</summary>

| Sample | None % | Height RMS | Current | Curve | Δ RMS | Wider spread | Δ RMS | Ends % |
|---|---|---|---|---|---|---|---|---|
| Jimma M 18–40 | 10.0 | 4.05 | -1.76 / 3.11 / 2.21 / 5.11 / 82.6 | -1.79 / 3.12 / 2.22 / 5.12 / 82.5 | +0.01 [+0.00, +0.01] | -1.73 / 3.19 / 2.22 / 5.32 / 85.3 | +0.08 [-0.08, +0.23] | 83.5 |
| Jimma F 18–40 | 0.0 | 4.74 | -0.39 / 2.52 / 1.63 / 4.14 / 89.8 | -0.27 / 2.50 / 1.63 / 4.12 / 90.0 | -0.02 [-0.04, +0.01] | +0.05 / 2.53 / 1.64 / 4.15 / 92.3 | +0.01 [-0.15, +0.16] | 92.2 |
| Fukui F 49–59 | 0.0 | 3.70 | +1.38 / 2.67 / 1.95 / 4.30 / 86.9 | +2.03 / 3.09 / 2.36 / 4.88 / 79.4 | +0.41 [+0.28, +0.51] | +1.37 / 2.75 / 2.09 / 4.32 / 90.2 | +0.08 [-0.04, +0.20] | 94.7 |
| Fukui F 60–69 | 2.1 | 5.56 | -0.29 / 2.65 / 1.73 / 4.36 / 86.7 | +0.55 / 2.62 / 1.77 / 4.28 / 87.1 | -0.04 [-0.25, +0.17] | +0.12 / 2.57 / 1.67 / 4.22 / 90.7 | -0.09 [-0.24, +0.06] | 93.0 |
| Fukui F 70–79 | 2.9 | 5.43 | -0.83 / 2.41 / 1.50 / 3.98 / 89.4 | +0.19 / 2.28 / 1.52 / 3.74 / 91.5 | -0.13 [-0.39, +0.16] | -0.28 / 2.36 / 1.46 / 3.90 / 92.0 | -0.05 [-0.21, +0.12] | 94.7 |
| Fukui F 80+ | 5.3 | 6.07 | -0.62 / 2.64 / 1.70 / 4.34 / 86.1 | +0.45 / 2.41 / 1.59 / 3.99 / 89.6 | -0.23 [-0.50, +0.05] | -0.12 / 2.51 / 1.58 / 4.15 / 90.7 | -0.13 [-0.28, +0.02] | 92.9 |
| Bogotá M 60–64 | 10.0 | 4.96 | +0.12 / 2.80 / 1.83 / 4.59 / 86.7 | +0.22 / 2.79 / 1.82 / 4.57 / 86.9 | -0.01 [-0.04, +0.01] | -0.26 / 2.79 / 1.77 / 4.64 / 89.6 | -0.01 [-0.20, +0.15] | 88.8 |
| Bogotá M 65–69 | 10.3 | 7.71 | -0.07 / 3.92 / 2.61 / 6.42 / 71.2 | +0.09 / 3.84 / 2.54 / 6.28 / 72.3 | -0.08 [-0.12, -0.05] | -0.40 / 3.50 / 2.31 / 5.74 / 80.7 | -0.42 [-0.58, -0.26] | 75.4 |
| Bogotá M 70–74 | 10.0 | 5.43 | -0.36 / 3.07 / 2.04 / 5.05 / 82.4 | -0.21 / 3.03 / 2.00 / 4.97 / 83.1 | -0.05 [-0.08, -0.01] | -0.63 / 2.99 / 1.94 / 4.97 / 86.7 | -0.09 [-0.26, +0.07] | 86.0 |
| Bogotá M 75–79 | 10.0 | 4.11 | +0.18 / 2.47 / 1.58 / 4.04 / 90.8 | +0.34 / 2.46 / 1.57 / 4.00 / 91.1 | -0.01 [-0.06, +0.03] | -0.22 / 2.58 / 1.59 / 4.33 / 91.3 | +0.12 [-0.07, +0.28] | 93.1 |
| Bogotá M 80+ | 10.0 | 4.38 | -0.09 / 2.64 / 1.71 / 4.34 / 88.5 | +0.12 / 2.62 / 1.70 / 4.29 / 88.9 | -0.02 [-0.08, +0.03] | -0.42 / 2.71 / 1.70 / 4.54 / 90.0 | +0.07 [-0.11, +0.22] | 91.4 |
| Bogotá F 60–64 | 0.1 | 4.12 | +1.39 / 2.79 / 1.98 / 4.53 / 84.9 | +2.05 / 3.12 / 2.38 / 4.96 / 79.0 | +0.33 [+0.19, +0.43] | +1.39 / 2.82 / 2.09 / 4.50 / 88.9 | +0.03 [-0.09, +0.15] | 92.5 |
| Bogotá F 65–69 | 0.8 | 3.68 | +1.03 / 2.55 / 1.78 / 4.16 / 88.4 | +1.84 / 2.93 / 2.22 / 4.65 / 82.2 | +0.38 [+0.18, +0.53] | +1.11 / 2.65 / 1.93 / 4.24 / 90.9 | +0.09 [-0.03, +0.21] | 95.1 |
| Bogotá F 70–74 | 0.9 | 3.92 | +1.01 / 2.60 / 1.80 / 4.23 / 87.7 | +1.82 / 2.97 / 2.23 / 4.73 / 81.3 | +0.37 [+0.18, +0.53] | +1.09 / 2.67 / 1.93 / 4.28 / 90.4 | +0.07 [-0.05, +0.19] | 94.6 |
| Bogotá F 75–79 | 2.7 | 7.04 | +1.13 / 3.56 / 2.35 / 5.84 / 73.6 | +2.00 / 3.79 / 2.60 / 6.21 / 69.7 | +0.23 [+0.07, +0.37] | +1.19 / 3.24 / 2.19 / 5.31 / 81.4 | -0.31 [-0.44, -0.19] | 83.1 |
| Bogotá F 80+ | 3.6 | 4.80 | +0.38 / 2.61 / 1.74 / 4.28 / 87.1 | +1.35 / 2.83 / 2.00 / 4.60 / 83.3 | +0.22 [-0.03, +0.44] | +0.62 / 2.60 / 1.76 / 4.25 / 90.3 | -0.01 [-0.14, +0.12] | 93.8 |

</details>

## Checks on the original development sets

Of 580 first visits from 561 distinct people, 507 returned both lengths. Current span
RMS was 3.23 against 4.55 from height alone. For leg it was 1.72 against 2.35. The
curve raised span RMS by 0.038 [0.006, 0.073]. A wider spread had little net effect
(+0.029 [−0.033, 0.090] for span and −0.001 [−0.026, 0.022] for leg). Counts for
some subgroups are very small. The simulated skin colours are independent of the Army
reporting categories, so differences in returns cannot establish differences by skin tone.

Recreate the five development sets with the [original recipes](scans.py). Use both views
where present and the same shadow retry and methods as above. First visits follow
[score.py](score.py), taking r0 from dev, dev-more and dev-rounds. Groups following
that row describe these first visits. Rounds ×2 and ×3 use the same 60 people, keeping
single-stand returns. The dev-rounds and dev-days rows include every separate stand
or day. The original dev set checks a side view as well, so its refusal rate can
differ from a front-only run. Rows overlap and must never be added. Cluster the 2,000 paired draws by
survey person across all their visits. Omit subgroup rows below ten attempts, keep
those people in totals. These results concern simulated scans only.

<details>
<summary>Original development sets and first-visit groups</summary>

### Arm span

| Group | Returned (none) | Height RMS | Current | Curve | Δ RMS | Wider spread | Δ RMS | Ends % |
|---|---|---|---|---|---|---|---|---|
| dev | 97/120 (19.2%) | 4.51 | -0.14 / 2.95 / 2.19 / 4.60 / 88.7 | -0.12 / 2.96 / 2.19 / 4.48 / 88.7 | +0.009 [-0.015, +0.034] | -0.15 / 2.87 / 2.16 / 4.40 / 93.8 | -0.088 [-0.210, +0.038] | 90.7 |
| dev-more | 358/400 (10.5%) | 4.45 | +0.18 / 3.23 / 2.18 / 5.42 / 79.9 | +0.18 / 3.26 / 2.17 / 5.43 / 79.9 | +0.027 [-0.005, +0.060] | +0.15 / 3.31 / 2.18 / 5.49 / 86.0 | +0.079 [+0.007, +0.150] | 82.4 |
| dev-rounds | 157/180 (12.8%) | 5.18 | -0.02 / 3.48 / 2.30 / 5.21 / 77.7 | +0.01 / 3.62 / 2.32 / 5.98 / 76.4 | +0.146 [+0.041, +0.267] | -0.08 / 3.43 / 2.47 / 5.29 / 86.6 | -0.045 [-0.217, +0.125] | 82.2 |
| Rounds ×2 | 57/60 (5.0%) | 5.10 | -0.00 / 3.34 / 2.07 / 5.02 / 80.7 | +0.02 / 3.50 / 2.00 / 5.56 / 78.9 | +0.160 [+0.063, +0.270] | -0.02 / 3.29 / 2.10 / 5.40 / 87.7 | -0.051 [-0.204, +0.102] | 86.0 |
| Rounds ×3 | 57/60 (5.0%) | 5.10 | -0.13 / 3.06 / 2.11 / 4.27 / 86.0 | -0.10 / 3.19 / 2.11 / 4.54 / 84.2 | +0.128 [+0.045, +0.223] | -0.16 / 2.99 / 2.05 / 4.29 / 91.2 | -0.067 [-0.216, +0.083] | 89.5 |
| dev-days | 126/144 (12.5%) | 4.21 | -0.54 / 3.49 / 2.52 / 5.92 / 77.0 | -0.53 / 3.63 / 2.60 / 5.96 / 73.0 | +0.147 [+0.002, +0.338] | -0.51 / 3.59 / 2.47 / 6.04 / 81.7 | +0.109 [-0.096, +0.322] | 79.4 |
| dev-wall | 190/200 (5.0%) | 4.76 | -1.58 / 3.25 / 2.17 / 5.46 / 84.7 | -1.57 / 3.30 / 2.23 / 5.59 / 84.2 | +0.047 [+0.007, +0.095] | -2.06 / 3.42 / 2.47 / 5.52 / 85.3 | +0.171 [+0.068, +0.278] | 86.8 |
| First visits | 507/580 (12.6%) | 4.55 | +0.05 / 3.23 / 2.23 / 5.30 / 81.3 | +0.06 / 3.26 / 2.25 / 5.37 / 81.1 | +0.038 [+0.006, +0.073] | +0.02 / 3.25 / 2.21 / 5.31 / 87.4 | +0.029 [-0.033, +0.090] | 83.6 |
| 135–<155 | 29/32 (9.4%) | 6.37 | +1.78 / 3.52 / 2.60 / 6.12 / 75.9 | +2.55 / 4.03 / 2.66 / 6.78 / 72.4 | +0.507 [+0.230, +0.717] | +1.90 / 3.25 / 1.78 / 6.00 / 82.8 | -0.273 [-0.581, +0.071] | 86.2 |
| 155–<165 | 155/181 (14.4%) | 4.12 | +0.55 / 2.84 / 1.97 / 4.89 / 85.2 | +0.62 / 2.85 / 2.08 / 5.01 / 85.8 | +0.010 [-0.013, +0.034] | +0.63 / 2.91 / 2.04 / 4.78 / 90.3 | +0.079 [-0.036, +0.193] | 89.0 |
| 165–<175 | 188/202 (6.9%) | 4.47 | -0.30 / 3.32 / 2.35 / 5.47 / 77.7 | -0.30 / 3.32 / 2.35 / 5.47 / 77.7 | +0.000 [+0.000, +0.000] | -0.27 / 3.36 / 2.16 / 5.40 / 86.2 | +0.044 [-0.059, +0.143] | 77.7 |
| 175–<185 | 116/138 (15.9%) | 4.72 | -0.63 / 3.46 / 2.48 / 5.97 / 82.8 | -0.72 / 3.49 / 2.40 / 6.00 / 81.9 | +0.028 [+0.003, +0.053] | -0.89 / 3.45 / 2.65 / 5.48 / 87.1 | -0.008 [-0.114, +0.092] | 83.6 |
| 185–215 | 19/27 (29.6%) | 4.24 | +0.98 / 3.29 / 2.29 / 5.15 / 84.2 | +0.02 / 3.15 / 2.62 / 4.80 / 84.2 | -0.139 [-0.496, +0.298] | +0.64 / 3.53 / 3.02 / 5.61 / 84.2 | +0.237 [-0.254, +0.689] | 94.7 |
| Women | 258/290 (11.0%) | 4.61 | +0.56 / 3.12 / 2.17 / 5.06 / 82.2 | +0.68 / 3.20 / 2.22 / 5.15 / 82.2 | +0.074 [+0.022, +0.134] | +0.54 / 3.14 / 2.05 / 5.29 / 87.6 | +0.021 [-0.075, +0.120] | 85.7 |
| Men | 249/290 (14.1%) | 4.49 | -0.46 / 3.33 / 2.29 / 5.43 / 80.3 | -0.58 / 3.33 / 2.26 / 5.43 / 79.9 | +0.003 [-0.030, +0.035] | -0.52 / 3.37 / 2.43 / 5.37 / 87.1 | +0.037 [-0.046, +0.115] | 81.5 |
| <40 | 423/485 (12.8%) | 4.54 | +0.15 / 3.20 / 2.23 / 5.31 / 80.4 | +0.16 / 3.24 / 2.25 / 5.40 / 80.1 | +0.042 [+0.007, +0.084] | +0.11 / 3.23 / 2.17 / 5.31 / 87.0 | +0.025 [-0.044, +0.092] | 82.7 |
| 40–59 | 84/95 (11.6%) | 4.59 | -0.43 / 3.35 / 2.17 / 5.08 / 85.7 | -0.43 / 3.37 / 2.28 / 5.01 / 85.7 | +0.018 [-0.046, +0.083] | -0.41 / 3.40 / 2.34 / 5.88 / 89.3 | +0.048 [-0.092, +0.191] | 88.1 |
| BMI <25 | 186/214 (13.1%) | 4.68 | +0.45 / 3.12 / 2.21 / 5.11 / 83.3 | +0.50 / 3.20 / 2.21 / 5.42 / 82.8 | +0.078 [+0.004, +0.159] | +0.39 / 3.08 / 2.03 / 5.03 / 88.7 | -0.036 [-0.147, +0.081] | 85.5 |
| 25–<30 | 230/264 (12.9%) | 4.56 | -0.04 / 3.29 / 2.38 / 5.28 / 79.1 | -0.03 / 3.30 / 2.38 / 5.29 / 79.6 | +0.009 [-0.023, +0.036] | -0.07 / 3.33 / 2.41 / 5.34 / 86.1 | +0.040 [-0.051, +0.130] | 82.2 |
| 30–<35 | 80/88 (9.1%) | 4.28 | -0.37 / 3.20 / 1.92 / 5.41 / 83.8 | -0.42 / 3.24 / 1.95 / 4.94 / 82.5 | +0.042 [-0.011, +0.104] | -0.35 / 3.31 / 2.09 / 4.91 / 90.0 | +0.113 [-0.012, +0.248] | 85.0 |
| 35–<40 | 9/12 (25.0%) | 3.09 | -1.74 / 3.39 / 2.70 / 5.30 / 77.8 | -2.00 / 3.48 / 2.70 / 5.30 / 77.8 | +0.082 [+0.000, +0.271] | -1.79 / 3.66 / 3.20 / 5.72 / 77.8 | +0.266 [+0.070, +0.472] | 77.8 |
| White | 278/309 (10.0%) | 4.26 | +0.51 / 3.20 / 2.15 / 5.41 / 81.7 | +0.46 / 3.22 / 2.16 / 5.42 / 81.3 | +0.017 [-0.015, +0.046] | +0.35 / 3.27 / 2.18 / 5.36 / 87.1 | +0.068 [-0.010, +0.144] | 83.8 |
| Black | 95/115 (17.4%) | 5.28 | -1.77 / 3.24 / 2.19 / 4.93 / 84.2 | -1.68 / 3.22 / 2.19 / 4.91 / 84.2 | -0.015 [-0.059, +0.027] | -1.46 / 3.12 / 2.08 / 4.70 / 91.6 | -0.118 [-0.265, +0.028] | 86.3 |
| Hispanic | 43/48 (10.4%) | 3.94 | +0.51 / 2.98 / 2.14 / 4.93 / 81.4 | +0.60 / 3.03 / 2.26 / 5.02 / 81.4 | +0.051 [-0.004, +0.115] | +0.53 / 3.19 / 1.97 / 5.51 / 83.7 | +0.213 [+0.008, +0.406] | 86.0 |
| Asian | 8/12 (33.3%) | 7.81 | +4.10 / 5.28 / 5.58 / 7.22 / 37.5 | +4.34 / 5.62 / 5.58 / 8.19 / 37.5 | +0.344 [+0.000, +0.723] | +3.88 / 4.83 / 4.64 / 6.87 / 62.5 | -0.450 [-0.823, -0.034] | 37.5 |
| Other or multiple | 83/96 (13.5%) | 4.45 | +0.00 / 3.15 / 2.41 / 5.07 / 80.7 | +0.06 / 3.26 / 2.45 / 5.13 / 80.7 | +0.115 [+0.016, +0.262] | -0.02 / 3.19 / 2.38 / 5.26 / 88.0 | +0.048 [-0.122, +0.224] | 83.1 |

### Hip to ankle

| Group | Returned (none) | Height RMS | Current | Wider spread | Δ RMS | Ends % |
|---|---|---|---|---|---|---|
| dev | 97/120 (19.2%) | 2.08 | +0.59 / 1.55 / 0.96 / 2.66 / 83.5 | +0.66 / 1.58 / 1.05 / 2.68 / 85.6 | +0.026 [-0.024, +0.076] | 85.6 |
| dev-more | 358/400 (10.5%) | 2.35 | +0.31 / 1.71 / 1.16 / 2.82 / 81.0 | +0.36 / 1.71 / 1.16 / 2.82 / 85.5 | -0.008 [-0.035, +0.019] | 83.0 |
| dev-rounds | 157/180 (12.8%) | 2.72 | +0.12 / 2.05 / 1.45 / 3.04 / 75.2 | +0.20 / 2.06 / 1.45 / 3.14 / 77.7 | +0.005 [-0.059, +0.078] | 82.8 |
| Rounds ×2 | 57/60 (5.0%) | 2.71 | +0.02 / 1.99 / 1.39 / 3.03 / 78.9 | +0.10 / 1.98 / 1.36 / 3.18 / 82.5 | -0.007 [-0.078, +0.075] | 82.5 |
| Rounds ×3 | 57/60 (5.0%) | 2.71 | +0.07 / 2.00 / 1.39 / 2.99 / 78.9 | +0.16 / 1.99 / 1.46 / 3.16 / 82.5 | -0.007 [-0.075, +0.070] | 84.2 |
| dev-days | 126/144 (12.5%) | 1.98 | +0.32 / 1.52 / 1.18 / 2.39 / 88.9 | +0.37 / 1.55 / 1.18 / 2.49 / 90.5 | +0.022 [-0.055, +0.097] | 90.5 |
| dev-wall | 190/200 (5.0%) | 2.19 | +0.54 / 1.65 / 1.13 / 2.76 / 80.5 | +0.61 / 1.68 / 1.16 / 2.77 / 84.7 | +0.021 [-0.019, +0.060] | 83.2 |
| First visits | 507/580 (12.6%) | 2.35 | +0.34 / 1.72 / 1.16 / 2.82 / 80.9 | +0.39 / 1.72 / 1.15 / 2.82 / 84.6 | -0.001 [-0.026, +0.022] | 83.4 |
| 135–<155 | 29/32 (9.4%) | 3.07 | +1.48 / 2.52 / 1.61 / 3.74 / 58.6 | +1.60 / 2.54 / 1.92 / 3.61 / 62.1 | +0.019 [-0.074, +0.157] | 72.4 |
| 155–<165 | 155/181 (14.4%) | 1.98 | +0.59 / 1.60 / 1.01 / 2.68 / 81.3 | +0.75 / 1.67 / 1.11 / 2.71 / 83.2 | +0.072 [+0.034, +0.111] | 85.8 |
| 165–<175 | 188/202 (6.9%) | 2.53 | +0.35 / 1.63 / 1.23 / 2.64 / 83.0 | +0.37 / 1.57 / 1.15 / 2.60 / 89.4 | -0.057 [-0.096, -0.017] | 83.0 |
| 175–<185 | 116/138 (15.9%) | 2.25 | -0.10 / 1.71 / 1.05 / 2.82 / 82.8 | -0.12 / 1.70 / 0.99 / 3.00 / 84.5 | -0.014 [-0.068, +0.033] | 83.6 |
| 185–215 | 19/27 (29.6%) | 2.52 | -0.97 / 2.12 / 1.63 / 3.73 / 78.9 | -1.03 / 2.10 / 1.57 / 3.55 / 84.2 | -0.024 [-0.113, +0.075] | 84.2 |
| Women | 258/290 (11.0%) | 2.26 | +0.30 / 1.68 / 1.13 / 2.71 / 82.2 | +0.47 / 1.72 / 1.11 / 2.79 / 84.9 | +0.038 [+0.001, +0.074] | 86.0 |
| Men | 249/290 (14.1%) | 2.43 | +0.37 / 1.77 / 1.22 / 2.84 / 79.5 | +0.31 / 1.73 / 1.18 / 2.83 / 84.3 | -0.041 [-0.072, -0.012] | 80.7 |
| <40 | 423/485 (12.8%) | 2.31 | +0.44 / 1.72 / 1.18 / 2.79 / 81.1 | +0.48 / 1.73 / 1.17 / 2.81 / 84.9 | +0.010 [-0.014, +0.035] | 83.9 |
| 40–59 | 84/95 (11.6%) | 2.54 | -0.18 / 1.75 / 1.03 / 3.03 / 79.8 | -0.08 / 1.69 / 1.10 / 2.93 / 83.3 | -0.061 [-0.117, -0.002] | 81.0 |
| BMI <25 | 186/214 (13.1%) | 2.45 | +0.06 / 1.84 / 1.17 / 3.00 / 79.6 | +0.18 / 1.86 / 1.20 / 2.95 / 81.2 | +0.017 [-0.023, +0.060] | 81.7 |
| 25–<30 | 230/264 (12.9%) | 2.26 | +0.36 / 1.60 / 1.16 / 2.67 / 83.5 | +0.39 / 1.60 / 1.13 / 2.64 / 88.3 | -0.003 [-0.039, +0.033] | 86.1 |
| 30–<35 | 80/88 (9.1%) | 2.25 | +0.85 / 1.71 / 1.22 / 2.71 / 78.8 | +0.85 / 1.69 / 1.21 / 2.83 / 83.8 | -0.029 [-0.074, +0.019] | 82.5 |
| 35–<40 | 9/12 (25.0%) | 3.03 | +0.68 / 2.23 / 1.00 / 3.18 / 55.6 | +0.59 / 2.10 / 0.94 / 3.13 / 66.7 | -0.122 [-0.201, -0.038] | 55.6 |
| White | 278/309 (10.0%) | 2.07 | +0.52 / 1.66 / 1.12 / 2.80 / 82.7 | +0.50 / 1.68 / 1.11 / 2.83 / 86.0 | +0.019 [-0.008, +0.046] | 84.5 |
| Black | 95/115 (17.4%) | 2.78 | -0.71 / 1.74 / 1.19 / 2.79 / 81.1 | -0.49 / 1.70 / 1.12 / 2.74 / 83.2 | -0.042 [-0.106, +0.021] | 83.2 |
| Hispanic | 43/48 (10.4%) | 1.98 | +1.27 / 1.68 / 1.44 / 2.82 / 76.7 | +1.31 / 1.74 / 1.43 / 2.69 / 79.1 | +0.067 [-0.010, +0.144] | 86.0 |
| Asian | 8/12 (33.3%) | 3.23 | +1.46 / 2.23 / 1.49 / 3.74 / 62.5 | +1.25 / 2.10 / 1.31 / 3.57 / 75.0 | -0.124 [-0.213, +0.025] | 62.5 |
| Other or multiple | 83/96 (13.5%) | 2.71 | +0.34 / 1.87 / 1.27 / 2.68 / 78.3 | +0.47 / 1.83 / 1.37 / 2.78 / 85.5 | -0.041 [-0.100, +0.026] | 80.7 |

</details>

## One change to the scene at a time

A subset of 108 development bodies, one per scene, appears in twelve conditions each
(1,296 two-stand visits). Each condition is compared with the current estimator on the
same images. The groups reuse the same bodies across all twelve conditions. Tone numbers are
rendering choices only. The raw observations, including all failures, were shared
between methods. Only the corrected waist condition, which keeps the hands fixed,
is included. Wider spread lowered pooled RMS within each of the twelve conditions,
but pooling hides the regressions for middle proportions above. In the darkest
rendered tone (tone 7), 18 of 108 spans and 17 of 108 leg lengths were unavailable
with all three methods. Changing the blend cannot recover a missing reading.

<details>
<summary>Two-stand repeats by condition</summary>

### Arm span

| Group | Returned (none) | Height RMS | Current | Curve | Δ RMS | Wider spread | Δ RMS | Ends % |
|---|---|---|---|---|---|---|---|---|
| near | 105/108 (2.8%) | 8.88 | +0.38 / 4.05 / 3.28 / 6.50 / 66.7 | +0.10 / 4.28 / 3.23 / 6.82 / 65.7 | +0.224 [-0.052, +0.490] | +0.61 / 3.53 / 2.55 / 5.63 / 81.9 | -0.521 [-0.683, -0.360] | 79.0 |
| far | 108/108 (0.0%) | 8.91 | +0.57 / 3.70 / 3.09 / 5.52 / 68.5 | +0.31 / 3.83 / 3.07 / 6.06 / 69.4 | +0.130 [-0.098, +0.366] | +0.84 / 3.05 / 2.49 / 4.61 / 90.7 | -0.648 [-0.781, -0.508] | 82.4 |
| tilt | 106/108 (1.9%) | 8.93 | +0.71 / 3.98 / 2.99 / 6.27 / 67.0 | +0.44 / 4.10 / 3.02 / 6.77 / 65.1 | +0.117 [-0.129, +0.365] | +0.99 / 3.45 / 2.26 / 5.52 / 81.1 | -0.533 [-0.689, -0.379] | 80.2 |
| dim | 105/108 (2.8%) | 8.81 | +1.19 / 4.16 / 3.22 / 6.51 / 64.8 | +0.90 / 4.28 / 3.23 / 6.95 / 61.9 | +0.119 [-0.119, +0.368] | +1.52 / 3.71 / 2.56 / 5.96 / 81.9 | -0.454 [-0.600, -0.306] | 77.1 |
| shirt | 108/108 (0.0%) | 8.91 | +0.67 / 3.98 / 3.15 / 5.82 / 67.6 | +0.41 / 4.07 / 3.07 / 6.27 / 67.6 | +0.097 [-0.141, +0.341] | +0.97 / 3.44 / 2.28 / 5.02 / 86.1 | -0.533 [-0.693, -0.375] | 79.6 |
| waist | 107/108 (0.9%) | 8.94 | +0.56 / 3.94 / 3.16 / 5.78 / 70.1 | +0.31 / 4.09 / 3.12 / 6.37 / 66.4 | +0.156 [-0.096, +0.413] | +0.84 / 3.35 / 2.36 / 4.97 / 87.9 | -0.581 [-0.746, -0.416] | 83.2 |
| tone1 | 107/108 (0.9%) | 8.87 | +0.78 / 4.10 / 3.26 / 6.21 / 65.4 | +0.54 / 4.19 / 3.45 / 6.38 / 64.5 | +0.086 [-0.159, +0.323] | +1.07 / 3.62 / 2.47 / 5.41 / 79.4 | -0.482 [-0.631, -0.329] | 78.5 |
| tone2 | 108/108 (0.0%) | 8.91 | +0.64 / 3.92 / 3.02 / 5.95 / 66.7 | +0.37 / 4.06 / 3.24 / 6.33 / 61.1 | +0.140 [-0.109, +0.383] | +0.93 / 3.35 / 2.17 / 5.24 / 82.4 | -0.566 [-0.714, -0.411] | 75.9 |
| tone3 | 108/108 (0.0%) | 8.91 | +0.49 / 3.91 / 3.15 / 5.68 / 65.7 | +0.23 / 4.05 / 3.39 / 6.19 / 62.0 | +0.146 [-0.099, +0.383] | +0.75 / 3.30 / 2.36 / 4.89 / 86.1 | -0.605 [-0.760, -0.451] | 82.4 |
| tone5 | 107/108 (0.9%) | 8.94 | +0.85 / 4.05 / 3.18 / 6.26 / 65.4 | +0.58 / 4.19 / 3.00 / 6.54 / 67.3 | +0.148 [-0.092, +0.383] | +1.18 / 3.53 / 2.69 / 5.58 / 81.3 | -0.513 [-0.654, -0.368] | 76.6 |
| tone6 | 101/108 (6.5%) | 8.95 | +0.73 / 4.00 / 3.14 / 6.32 / 69.3 | +0.39 / 4.21 / 3.26 / 6.41 / 65.3 | +0.208 [-0.033, +0.442] | +1.06 / 3.41 / 2.44 / 5.61 / 83.2 | -0.593 [-0.733, -0.462] | 81.2 |
| tone7 | 90/108 (16.7%) | 8.95 | +0.39 / 4.00 / 3.13 / 6.18 / 71.1 | +0.07 / 4.19 / 3.11 / 6.84 / 68.9 | +0.191 [-0.071, +0.455] | +0.71 / 3.48 / 2.27 / 5.57 / 82.2 | -0.521 [-0.701, -0.357] | 78.9 |

### Hip to ankle

| Group | Returned (none) | Height RMS | Current | Wider spread | Δ RMS | Ends % |
|---|---|---|---|---|---|---|
| near | 105/108 (2.8%) | 3.82 | +0.81 / 2.63 / 2.17 / 4.08 / 52.4 | +0.99 / 2.51 / 1.95 / 4.12 / 62.9 | -0.122 [-0.167, -0.078] | 67.6 |
| far | 108/108 (0.0%) | 3.82 | +0.35 / 2.53 / 2.20 / 3.73 / 52.8 | +0.46 / 2.34 / 1.91 / 3.56 / 65.7 | -0.191 [-0.224, -0.156] | 66.7 |
| tilt | 106/108 (1.9%) | 3.84 | +0.40 / 2.54 / 2.28 / 3.91 / 51.9 | +0.52 / 2.35 / 1.96 / 3.80 / 63.2 | -0.191 [-0.226, -0.156] | 63.2 |
| dim | 107/108 (0.9%) | 3.83 | +0.86 / 2.81 / 2.59 / 4.45 / 45.8 | +1.07 / 2.71 / 2.23 / 4.48 / 54.2 | -0.097 [-0.144, -0.051] | 57.0 |
| shirt | 108/108 (0.0%) | 3.82 | -0.45 / 2.60 / 2.02 / 4.16 / 54.6 | -0.50 / 2.43 / 1.80 / 4.05 / 66.7 | -0.171 [-0.207, -0.137] | 64.8 |
| waist | 107/108 (0.9%) | 3.81 | +0.75 / 2.69 / 2.27 / 4.06 / 51.4 | +0.92 / 2.55 / 1.87 / 4.01 / 61.7 | -0.132 [-0.172, -0.093] | 61.7 |
| tone1 | 108/108 (0.0%) | 3.82 | +0.32 / 2.50 / 2.34 / 3.67 / 51.9 | +0.42 / 2.30 / 2.00 / 3.40 / 64.8 | -0.203 [-0.236, -0.170] | 65.7 |
| tone2 | 108/108 (0.0%) | 3.82 | +0.30 / 2.51 / 2.27 / 3.70 / 52.8 | +0.40 / 2.30 / 1.92 / 3.49 / 64.8 | -0.201 [-0.234, -0.169] | 65.7 |
| tone3 | 108/108 (0.0%) | 3.82 | +0.40 / 2.52 / 2.36 / 3.82 / 52.8 | +0.52 / 2.32 / 1.96 / 3.65 / 64.8 | -0.193 [-0.227, -0.159] | 66.7 |
| tone5 | 107/108 (0.9%) | 3.80 | +0.68 / 2.57 / 2.19 / 3.99 / 55.1 | +0.86 / 2.42 / 1.95 / 3.83 / 62.6 | -0.149 [-0.191, -0.107] | 66.4 |
| tone6 | 101/108 (6.5%) | 3.81 | +0.73 / 2.65 / 2.16 / 3.99 / 52.5 | +0.91 / 2.52 / 1.93 / 3.88 / 59.4 | -0.129 [-0.174, -0.087] | 64.4 |
| tone7 | 91/108 (15.7%) | 3.79 | +0.54 / 2.66 / 2.22 / 4.16 / 53.8 | +0.73 / 2.53 / 1.80 / 4.07 / 63.7 | -0.127 [-0.174, -0.085] | 65.9 |

</details>

## Limits on the decision

These stress cases deliberately overrepresent unusual proportions. The original
sample helped set the averages. The civilian data check the span line but provide
no actual camera errors. None of these comparisons tests real at-home scans or
independently measures hip-to-ankle centres. The remaining question is whether a
new method can reduce errors on both sides of the average without worsening results
near it. A test on people needs current measured height, an independent taped span,
a suitable joint reference for the leg and explicit accounting for everyone unable
to take the pose. No demographic input, refusal rule or app behavior changed.
