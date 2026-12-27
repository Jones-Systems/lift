# Does the average for height travel beyond the Army sample?

**The same height can imply different average spans across samples.** Among women averaging about
147 cm tall, the app's line was 4.15 cm short in one Japanese age group and 1.28 cm short in a
Colombian group. In a Colombian group averaging 152 cm it was 1.39 cm long. Correcting every
short person's result in the same direction can introduce error.

[Body Scan](../../apps/form/src/body/scan/bodyScan.ts) at `9edf8f4c` uses arm span
`1.118 H − 15.55` with spread 4.83 and hip to ankle `0.4705 H + 1.13` with spread 2.33.
H and all errors are in cm. **Positive bias means too long.** Spread here is the standard
deviation (SD) of the errors around their group mean. A small SD can coexist with a large bias.
At H = 170, even a perfectly on-target two-stand reading retains 45% of the arm and 42% of
the leg bias because the app assigns raw errors of 4.4 and 2.0. A reading with a stated error
of zero would keep no bias from the average.

## Direct checks of the arm line

These are calculations from published summary statistics, without phone scans.
Each ± is an approximate 95% margin, conditional on independent people and a normal approximation.
Use small samples and rounded summaries as signals only. RMS includes bias.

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
  three readings averaged. Used the 638 tabulated students and sex-specific correlations,
  not the planned 660. The two age endpoints describe eligibility.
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
  analyzed only for group statistics. Restrict to age ≥20, H 135–215, positive exam weight,
  available BMI and measurements, no known pregnancy (RIDEXPRG or adult MAPF12 = 1 excluded).
  Use recorded age and the survey's own sex and race/ethnicity codes. Do not infer skin tone.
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
[ANSUR II files](https://www.openlab.psu.edu/ansur2/) and [joint construction](people.py).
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
