# Would a second angle or a moving leg help?

**Not enough to add one.** We tried a slow knee raise, a side photo with the thigh level, a back photo, a side photo and two
half-turned photos. None cleared the rule we wrote before looking at results. The app is unchanged.

- **Leg length: closed for these ideas.** Lifting or folding the leg does show Vision a better thigh. But the real hip moves while
  the leg lifts, and turning a side photo into centimetres adds its own error. Together they use up the gain.
- **Arm span: one lead, not a pass.** Two photos turned about 40° each way, joined with the front photos into one skeleton, cut the
  simulated arm miss by 0.3 to 0.6 cm. They beat simply taking more front photos only if people hold their arms the same
  way each time. If they don't, four front photos do as well.

Everything here is simulated people plus the openly licensed [COMFI](https://zenodo.org/records/18163808) recordings. All drawings were
free of camera grain because the bench's noise setting had no effect when they were made. Grain could only be expected to make
these results worse. No held-back people were opened.

## The rule

Set before any result. A view had to pass all of these.

1. Cut the RMS miss by at least 0.3 cm against today's app, on ordinary survey builds and on the [stress grid](BODY-TYPES.md),
   with the paired 95% interval clear of zero.
2. Also beat the same number of plain front photos. Otherwise the gain is from more photos, not from the angle.
3. Make no sex, height, span, leg or BMI group clearly worse.
4. Keep the 80% range between 75% and 88% right.
5. Not disagree with COMFI where COMFI can test it.
6. Still pass when people follow the instructions poorly.

Two misses in a row end an idea. Errors are in cm, estimate minus truth. Brackets are 95% intervals from resampling people.
Every new reading was tuned on other people than those it was scored on. The grid was scored with the fit from ordinary builds,
except in the knee-raise table.

## 1. Find the hip from a knee raise: missed

The idea: as the thigh swings, the knee draws an arc, and the centre of the arc is the hip.

**The arc has to be long.** This is how much of the knee point's own noise reaches the hip's height, for a perfect hinge.

| Thigh swings from hanging to | 45° | 60° | 75° | 90° | 110° |
|---|---:|---:|---:|---:|---:|
| Noise multiplied by | 40.6 | 21.7 | 12.9 | 8.2 | 4.7 |

Divide by the square root of the number of independent frames. Neighbouring video frames are not independent. From the front, a
forward raise points at the phone, so only a sideways raise of about 45° is visible. We dropped the front view on that ground. A
squat's shin swings only about 30 to 35°, which is too short as well.

**The hip is not a fixed hinge.** COMFI has 18 people doing slow leg lifts. We used 98 forward lifts and gave the method perfect
knee points seen exactly from the side.

| Top of the lift | Lifts | Hip rose | Hip height error, average | Spread (SD) |
|---|---:|---:|---:|---:|
| 45–60° | 25 | 1.8 | −0.6 | 7.7 |
| 60–75° | 17 | 3.1 | +2.7 | 5.5 |
| 75–90° | 24 | 3.7 | +1.1 | 4.2 |
| over 90° | 32 | 5.0 | +2.2 | 3.2 |

Learning the usual hip movement from the other people and averaging a person's lifts brings this to 2.5 to 2.9 cm per person. The
app's current leg reading already misses by about 1.7 to 2.1 cm on ordinary builds, so a perfect camera would still not fix it alone.

**With Vision's real error.** We drew 45 grid bodies side on at eight thigh angles and had Vision read all 360. We then laid COMFI's
hip movement over those errors.

| RMS miss in hip-to-ankle length | Grid builds | Weighted to a 3.1 cm spread |
|---|---:|---:|
| Today's app | 2.66 | 2.09 |
| Front photos, re-tuned | 1.63 | 1.56 |
| Front photos + knee raise | 1.47 | 1.44 |
| The same with perfect Vision | 1.30 | 1.26 |

The raise adds 0.12 to 0.16 cm over re-tuning. That misses the 0.3 cm rule. These re-tuned values were fitted on
the grid itself, so they only show what the raise adds. They are not a result the app could expect.

## 2. One side photo with the thigh level: missed twice

The drawings above suggested this. Standing side on, Vision sees only 0.65 cm of every extra centimetre of thigh. It misplaces the hip
along the trunk, which runs in line with a hanging thigh but across a level one.

| Thigh angle | 0° | 20° | 40° | 60° | 75° | 90° | 105° |
|---|---:|---:|---:|---:|---:|---:|---:|
| Seen per true cm of thigh | 0.65 | 0.55 | 0.63 | 0.84 | 0.87 | 0.96 | 0.91 |
| Leftover scatter | 1.1 | 1.3 | 1.3 | 1.2 | 1.2 | 1.3 | 1.6 |

We froze a method, then tested sitting side on and standing with the near knee up. The scale came only from typed height and the front
photos, as it would in the app. 43 of 50 ordinary people could be scored. Today's front scan gave no leg length for the other seven.

| Ordinary builds, 43 people | RMS | Against today | Against re-tuned front | 90% within | 80% range right |
|---|---:|---:|---:|---:|---:|
| Today's app | 1.68 | | | | 86% |
| Front photos, re-tuned | 1.46 | | | | |
| + sitting | 1.47 | −0.21 [−0.59, +0.15] | +0.02 [−0.03, +0.07] | 2.38 | 67% |
| + sitting, poor pose | 1.42 | −0.26 [−0.66, +0.13] | −0.04 [−0.14, +0.07] | 2.37 | 72% |
| + knee up | 1.38 | −0.30 [−0.70, +0.08] | −0.07 [−0.19, +0.04] | 2.27 | 77% |
| + knee up, poor pose | 1.50 | −0.18 [−0.57, +0.19] | +0.05 [−0.03, +0.13] | 2.39 | 65% |

Average error was within 0.02 cm of zero for all four. On the 45 grid bodies, sitting was **worse** than today's app: 3.43 against
2.66 cm (+0.77 [+0.28, +1.24]), with an average error of +1.35 cm and the range right for 29% against 53%. Tuning on ordinary builds
pulls rare builds toward average. Moving the phone by 2 cm between photos changed nothing important.

**Why it failed.** The seated leg follows true length well (0.98 per cm) but scatters by 2.9 cm. Phone height worked out from the front
photos was 3.1 cm too low with 1.4 cm of spread. Given the exact scale, sitting still gained nothing (0.00 [−0.09, +0.09]) and
knee up gained 0.18 [0.00, 0.37]. A better scale would not rescue it.

**Cross-checks.** On matched bodies from two unrelated [body models](SECOND-MODEL.md), the seated leg moved 0.95 and 1.11 cm per true
cm on MHR (BMI 25 and 46), and 0.85 and 1.12 on Anny. So the drawing model is not the cause. In COMFI's seated recordings the near
thigh gave 0.57 [0.31, 1.05] over 17 people. That is too wide to settle anything, and it does not support the idea.

## 3. Arm span from more than one angle

From the front, an arm swept forward or back looks short. If the elbow and wrist depth were known exactly, arm noise on the grid would
fall from 3.11 to 2.38 cm. That is the most that seeing depth alone could win on two photos.

We measured Vision's error on 50 drawn people from the front, back, side and 40° each way (299 of 300 photos read). From behind it
finds no nose, and elbows scatter by 3.2 cm sideways against 1.5 from the front. Then we simulated 391 ordinary and 384 grid people
with those errors, keeping all of one drawn person's errors together. Apart from today's app, each plan has four photos. Plans with a new view use two from the front and two from that view.

What matters most is whether someone sweeps their arms the same way in every photo. We set three levels before scoring.

| RMS miss in arm span, ordinary builds | Same habit every time, turn off by 4° | 60% habit, 8° | 20% habit, 12° |
|---|---:|---:|---:|
| Today's app, two front photos | 2.95 | 2.94 | 2.91 |
| Four front photos | 2.87 | 2.77 | 2.65 |
| Four front photos, one skeleton | 2.65 | 2.62 | 2.59 |
| **Front + turned, one skeleton** | **2.38** | **2.54** | **2.60** |
| Front + back, averaged | 2.90 | 2.98 | 3.06 |
| Front + back, one skeleton | 2.67 | 2.86 | 2.92 |
| Front + side, one skeleton | 2.86 | 2.87 | 2.90 |

| Front + turned, one skeleton | Same habit | 60% | 20% |
|---|---:|---:|---:|
| Ordinary, against today | −0.58 [−0.77, −0.39] | −0.40 [−0.59, −0.20] | −0.31 [−0.50, −0.12] |
| Ordinary, against four fronts | −0.49 [−0.68, −0.31] | −0.23 [−0.41, −0.06] | **−0.05 [−0.22, +0.10]** |
| Grid, against today | −1.28 [−1.50, −1.05] | −1.01 [−1.22, −0.81] | −0.84 [−1.02, −0.65] |
| Grid, against four fronts | −0.94 [−1.19, −0.70] | −0.50 [−0.70, −0.29] | **−0.15 [−0.30, +0.02]** |
| Ordinary: average error, 90% within | +0.01, 3.97 | +0.02, 4.29 | +0.02, 4.30 |
| Ordinary: 80% range right (today 83–84%) | 83% | 82% | 81% |

The bold entries are the miss. No grid group got clearly worse. Front + back and front + side missed as well, so both stop here.
Against four front photos put through the same skeleton fit, the turned photos help clearly at full habit (−0.27 [−0.39, −0.15]), and
not at 60% (−0.08 [−0.19, +0.04]) or 20%. Part of the gain is from the fitting method, which needs no new angle.

COMFI hints that the habit is strong: 97% [80%, 99%] of the forward sweep was shared between raises. But that is five people making two
raises each in one recording, not separate photos after turning round. It did not change the rule.

This simulation flatters the turned view in three ways. The fit is told how strong the habit is and how badly people turn. The 44 drawn
people whose Vision errors we reused are few. And it ignores photos that fail.

## Vision against real people, side on

From 288 COMFI frames of 16 people walking past the camera, compared with the marker-based joints.

| Joint | Seen higher than the markers by | Between people (SD) | Within a person (SD) |
|---|---:|---:|---:|
| Hip | 1.9 | 1.5 | 1.6 |
| Knee | 3.1 | 1.1 | 1.5 |
| Ankle | 1.5 | 1.4 | 1.4 |

The hip also sat 2.2 cm behind the markers' hip (2.0 between people, 3.4 within). Left and right were swapped in 13 of 288 frames.
These gaps mix Vision's error with the difference between where Vision and a marker model place a joint. They are not pure Vision error.

COMFI's own hip is not exact either. It sits 3 to 4 cm above the point each leg swings about as seen from its pelvis markers (SD 1.6 to
2.4 across checks). Skin sliding over the pelvis could explain that. Do not use COMFI to claim leg accuracy better than 1 to 2 cm.

## Cost to the person

Our estimates, not timed on anyone.

| Extra view | Extra steps | Extra time |
|---|---|---:|
| Knee raise | Turn side on, 3 slow raises past 90°, perhaps holding a wall | 20–30 s |
| Sitting side on | Find a seat without arms, place it, sit, hold | 30–60 s |
| Turned photos | Turn part way left, hold, turn part way right, hold | 15–25 s |
| Two more front photos | Lower and raise the arms twice | 10–15 s |

## What this means for a scan

- Do not ask for a back, side, seated or knee-raise view to improve these lengths. We found no evidence that it pays for the effort.
- A scan can show arm span and hip-to-ankle length only as estimates with a range. None of these views makes either one tape-accurate.
- The next test for arms is cheap. Have at least 20 consenting adults repeat the front pose with a break between, and see how much the
  forward sweep repeats. A strong habit would reopen the turned view. It would also weaken [repeat front visits](SEVERAL.md), so the same test settles both. Turning in one continuous hold, arms kept up, may also do it.

Only real people measured by hand can prove an arm-span gain. Hip-to-ankle length needs more than a tape, because the hip joint is inside
the body. It needs an independent joint measurement, such as medical imaging.

## Reproduce

The scripts are in [`views/`](views). They need the work folder from the [bench](README.md), including `types-dev` from
[Body types](BODY-TYPES.md). Use a second folder outside the repository for recordings, drawings and readings, and run from there.
Most scripts give their use in the first lines. Drawing and reading about 1,450 photos is the slow part. Scoring takes seconds to minutes.

| Step | Scripts |
|---|---|
| Recordings: fetch only the named files into `comfi/` | `fetch_comfi.py` |
| Knee raise, no Vision | `arc_noise.py`, `lifts.py`, `lifts_best_case.py`, `pivot.py`, `pivot_checks.py`, `lifts_pivot_truth.py` |
| Knee raise, drawn | `draw.py`, `draw_lifts.py`, `lift_score.py`, `lift_fit.py`, `bent_still.py` |
| Level thigh | `draw_level.py`, `draw_level_grid.py`, `level_thigh.py`, `level_why.py`, `draw_two_bodies.py`, `two_score.py` |
| Arm span | `draw_turned.py`, `bank.py`, `fused.py`, `arms_sim.py`, `arms_score.py`, `arms_oracle.py`, `habit.py` |
| Recordings against Vision | `walk_choose.py`, `walk_frames.py`, `walk_score.py`, `seat_frames.py`, `seat_score.py` |

The drawing scripts write `jobs.jsonl` for `vision.swift` and a `meta` file with the truth. Number the pairs as the scripts expect:
`meta1`/`seen1` lifts, `meta2`/`seen2` turned, `meta3`/`seen3` level, `meta4`/`seen4` level on the grid, `meta5` with `seen5-mhr` and
`seen5-anny` for the two bodies. For arms, run `arms_sim.py` for `natural` and `grid` with `1.0 4`, `0.6 8` and `0.2 12`, 400 people, seed 1, and
save each as `arms-<set>-<habit>.json`.

Keep both folders private and delete them after use. No photo, mesh, survey row or recording is in this repository.

Sources: COMFI (Chalabi et al., CC BY 4.0), [ANSUR II](https://www.openlab.psu.edu/ansur2/),
[MHR](https://github.com/facebookresearch/MHR) (Apache 2.0), and [Anny](https://github.com/naver/anny) (code Apache 2.0, body assets CC0).
