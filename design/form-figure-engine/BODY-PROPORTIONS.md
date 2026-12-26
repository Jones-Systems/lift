# Engineering Spec — A figure with your proportions

<!-- codex-section:begin id="spec.form-figure-body-proportions#ctx.artifact-header.001" -->
Artifact Type: `engineering-spec`

Artifact ID: `spec.form-figure-body-proportions`

Purpose: Fit the 3D exercise figure and its movement to a person's own proportions.

Governing artifact: `none`

Specification owner: figure body-fit workstream

Integration owner: repository maintainer

Consumers: figure engine, native renderer, lift review, live camera analysis, muscle timing

Authority effect: none
<!-- codex-section:end id="spec.form-figure-body-proportions#ctx.artifact-header.001" -->

<!-- codex-section:begin id="spec.form-figure-body-proportions#ctx.project-summary.001" -->
## Project Summary

Every person sees the same 170 cm body, and every exercise file was tuned to that body's bones. This work lets the figure take a
person's height and proportions, lets each movement adjust so that it still reaches the floor, holds the bar and keeps its
balance, and says what the person can do about what stops them.

**The owner approved the work on 25 December 2026. Both unfitted figures pass all 12 audits. Visual review is pending. No screen uses this work.** The code is
[`figure3d/fit/`](../../apps/form/src/features/shared/figure3d/fit/). See it on four people in the study viewer: [`bodies/`](bodies/).

What we would promise: *your size, your reach and a suggested setup.* We would not promise an ideal movement. The
evidence does not support one.

Not included: medical advice, injury claims, and anything that guesses a person's sex.

How sure we are is marked like this. **A**: measured in a controlled study. **B**: measured, but only a link between two things.
**C**: geometry. **D**: coaching opinion. **X**: no good evidence, so it must not change by itself.
<!-- codex-section:end id="spec.form-figure-body-proportions#ctx.project-summary.001" -->

<!-- codex-section:begin id="spec.form-figure-body-proportions#req.requirements.001" -->
## Requirements

1. The original model is a 169.8 cm man. For a person with height alone, use the equal mix at that height.
2. Size, limb lengths and ankles are solved **together**, on the person's own body. No table looks them up one by one.
3. A fitted body keeps its skin, hands, muscle map and speed.
4. Things a body touches come first: feet flat, plates on the floor, bar in the hands, bar over the middle of the foot. Technique
   that is only suggested comes second and is labelled as suggested.
5. A limit holds for the whole rep, not only at the bottom.
6. Real objects never change size: bar, plates, bench and dumbbells.
7. One rule owns squat lean. The figure, recorded review and live camera analysis all read it.
8. The app never says a proportion is long, short, unusual, good or bad, and never gives a rank.
9. Nobody is told to change a lift for a limit that was not measured. An answer alone can suggest something to try, marked “if”.
10. Ankle movement is stored apart from proportions, and for the session only unless the person chooses otherwise.
<!-- codex-section:end id="spec.form-figure-body-proportions#req.requirements.001" -->

<!-- codex-section:begin id="spec.form-figure-body-proportions#ctx.averages.001" -->
## What is average, and is our figure average?

**Average.** Use [ANSUR II](https://www.openlab.psu.edu/ansur2/), a free public survey that measured 4,082 men and 1,986 women by
hand. For each sex it gives the usual length of each part at a given height, and how much people of that height differ. Check it
against [NHANES 2021–2023](https://wwwn.cdc.gov/Nchs/Data/Nhanes/Public/2021/DataFiles/BMX_L.htm) for the wider public. Body-part
weights come from [de Leva](https://doi.org/10.1016/0021-9290(95)00178-6), which has separate numbers for men and women.

**No sex given.** Use men and women in equal parts at the person's height. Do not guess sex from height: at 160 cm that would
quietly call nine in ten people women.

**Spread at one height.** [The calculation](bodies/averages.py) reproduces all 24 lines. The old spread was the mean of the
two covariance tables. Keep it for the equal mix and for compatibility with existing men's fits. Use the women's table when
specified. The following are estimates from the survey, in cm. The assumed 1.2 cm thigh spread removes some of the error
in locating the hip by touch.

| Standard deviation | Men in survey | Women in survey | Old mix |
|---|---:|---:|---:|
| Hip to ankle | 2.10 | 2.04 | 2.07 |
| Trunk | 2.18 | 1.98 | 2.09 |
| Hip width | 2.23 | 2.46 | 2.35 |

The links between parts matter more. A hip-to-ankle scan 3 cm over the mean with 1.1 cm error takes 0.33 cm off a woman's
estimated hip width, previously 0.58 cm. The uncertainty after that reading is 2.45 cm, previously 2.31 cm.

**Civilian check.** Refit both surveys at ages 20–49. For NHANES use each measured pair and its positive examination weight
(`WTMEC2YR`). Each entry below gives the estimate at 170 cm, then the gain per 10 cm of height, both in cm.

| Group and measurement | ANSUR II | NHANES | NHANES pairs |
|---|---:|---:|---:|
| Women, upper arm | 32.63 / 2.12 | 37.67 / 2.10 | 1,285 |
| Women, upper leg | 42.66 / 2.69 | 39.60 / 2.58 | 1,245 |
| Men, upper arm | 32.38 / 2.02 | 38.13 / 2.11 | 1,007 |
| Men, upper leg | 41.68 / 2.75 | 40.20 / 2.57 | 982 |

The slopes are close. The group differences at 170 cm even change sign. [NHANES sections 3.4.5–6](https://wwwn.cdc.gov/nchs/data/nhanes/public/2021/manuals/2021-Anthropometry-Procedures-Manual-508.pdf)
measure from the groin crease to the kneecap and down the back of the arm to the elbow tip. ANSUR uses standing hip
and knee landmarks and the distance from shoulder to radial head. Keep the original lines. This check cannot validate
absolute joint lengths or separate the landmark difference from a population difference.

**Our figure is close to an average 170 cm man, except for its feet.** Measured on the skin, the way the survey measures people:

| Part | Figure, cm | Average man of that height | Difference, in usual spreads (SD) |
|---|---:|---:|---:|
| Arm span | 175.0 | 175.5 | −0.1 |
| Elbow to fingertip | 47.1 | 46.5 | +0.4 |
| Buttock to knee, sitting | 59.7 | 59.7 | 0 |
| Knee height, sitting | 52.5 | 53.3 | −0.6 |
| Hip width | 35.5 | 33.8 | +0.8 |
| **Foot** | **23.8** | **26.3** | **−2.8** |

- **Change:** make the feet 1.9 cm longer, to 26.0 cm. All 12 lifts still pass the audit with the longer feet.
- **Do not change:** the arm, shoulder, thigh and shin joints. Published joint-centre tables suggest a longer forearm, but the arm
  built from them is about 187 cm from tip to tip, where people of this height measure 175. It also breaks three lifts.
- **Female figure.** The second sculpt comes from
  [Human Base Meshes 1.4.1](https://download.blender.org/demo/asset-bundles/human-base-meshes/human-base-meshes-bundle-v1.4.1.zip) (CC0).
  It has its own 70 joint centres and bind pose. Both figures use the same 64,142 points in the same order,
  with the same triangles, muscle borders, fibre directions and skin weights. The sports top and shorts move with the skin.
  See the [bake and checks](README.md#rebuild-the-female-figure).

The female anatomy file records the crown in metres and the standing height and parts in centimetres.
Standing height adds the ankle height, straight shin and thigh lengths, and the rise from hip to crown.
The trunk runs from hip to shoulder. The head includes the neck. The hand runs from wrist to the middle fingernail.
The foot is measured along the floor in the direction of the second toe.

**Widths are estimates.** The male fit uses 40.6 and 33.8 cm for shoulders and hips. Those match the survey means
at 170 cm to about a millimetre. His shoulder and hip joint centres are 35.2 and 17.2 cm apart.
The female file uses the corresponding women's survey lines at 169.26 cm, giving 37.6 and 36.4 cm.
Her joints are 34.8 and 17.4 cm apart. The fit widths and joint distances serve different purposes.
<!-- codex-section:end id="spec.form-figure-body-proportions#ctx.averages.001" -->

<!-- codex-section:begin id="spec.form-figure-body-proportions#ctx.inputs.001" -->
## Where the numbers come from

No sliders and no tape measure (owner's decision). The body scan gives the lengths.

| Number | From | How sure |
|---|---|---|
| Height | The profile | 1.5 to 3 cm |
| Hip to ankle | [Body Scan](../../apps/form/src/body/scan/) `lengths` | The scan's own error, about 1.2% |
| Arm span | Not used yet. Body Scan reads it, but on 15 real people it said little more than their height did | — |
| How far the ankle and hip bend | The assessment, logged lifts and optional side views | Each reading carries its own error |

- **A reading is never taken at its word.** It moves the average for that height as far as its own error allows, and it moves the
  parts that go with it: a longer reach also makes longer legs a little more likely. When the scan gets better, the figure follows by itself.
- **Compare like with like.** Body Scan's lengths are already corrected to true lengths, joint to joint as here, so they are set against the
  average of the person's own group and need no `usual`. Its own average is one line through men and women together, 2.5 cm off for
  a man of 160 cm. `usual` is for a method that reads with an offset, such as a tape. Use `cm` and `errorCm`, not the scan's
  `usedLength()`, which is already moved toward the average.
- **The scan cannot tell thigh from shin.** It reads the whole leg. A leg read 3 cm longer than usual, with an error of 1.1 cm, gives a thigh 1.1 cm
  longer, give or take 0.9.
- **The leg's range is 1.2 times wider than its error says.** The scan's pose model also pulls a leg toward the average build. `personFrom` takes
  the scan's own factor for that, and leaves the arm span out.
- **Ankles and hips.** The assessment can ask what happened, including whether the heels wanted to lift. A spoken answer
  can offer help to try. It gives no angle. A side view can add degrees. A bend shown with the heel down proves at least that
  much. Ending the rep there proves no limit. If the heels rise on the way down, keep the last bend clearly seen with
  the feet flat. That describes this rep. Habit or balance can also change when the heels rise. A slowdown on the way
  up tells us where the load slowed. It does not identify a joint or a weak muscle.
- **Compare the same angles.** The ankle is the shin forward from upright over a flat foot. Do not use a range measured
  against another part of the foot. The hip is the thigh against the pelvis in `readStill`. A camera sees the
  thigh against the trunk. The caller must account for that offset and its error or leave the hip out.
  There is no assumed conversion here.
- **Existing unloaded readings only.** `ankleFrom` still accepts an earlier shin reading. [Lifters read 42°, give or take
  5.7](https://doi.org/10.1519/JSC.0000000000001872). At 42° or above the figure keeps its usual 35° ceiling. Each degree
  below 42° lowers it by 0.78°. The estimate allows 3° for the reading and 4.4° for how much lifters hold back under load,
  about 5° together. Testers used [an iPhone](https://doi.org/10.1186/s13047-019-0347-9) and
  [an Android app](https://doi.org/10.7717/peerj.11977). The 3° for someone alone is a guess. The lifters used 11.4° less
  on average under a bar, but each degree lower in the test went with only 0.56° less under load. The estimate stays above
  what they used and meets it near 25°. A deeper bend already shown can raise that estimate.
- **Women who train.** In the weight-bearing lunge, [44 collegiate women averaged 43.2° ± 6.0°, 104 men 41.1° ± 6.9°](https://nata.kglmeridian.com/downloadpdf/view/journals/attr/54/6s/article-pS-1.pdf#page=343)
  (phone inclinometer, conference abstract, p = 0.078). [28 national squad gymnasts averaged 45.0° ± 6.8°, 27 men 45.6° ± 5.4°](https://pubmed.ncbi.nlm.nih.gov/31884244/)
  (digital inclinometer, p > 0.05). [124 professional women volleyball players averaged 43.1° ± 6.0°](https://doi.org/10.3389/fspor.2026.1879769)
  (digital goniometer, both legs averaged after warm-up). The differences go both ways. None establishes a different
  42° reference or a rule for how much bend women use under a loaded bar.
- **Storage.** The figure reads numbers for one fit. It does not ask the questions, read video or save an assessment.
<!-- codex-section:end id="spec.form-figure-body-proportions#ctx.inputs.001" -->

<!-- codex-section:begin id="spec.form-figure-body-proportions#ctx.shape.001" -->
## How the figure changes shape

Each bone gets one stretch. It moves the joints below that bone and the skin the bone holds, so the two cannot come apart. The renderer
multiplies it into the bone's own matrix, which adds nothing per frame, so the model file is not rebuilt.

- **Legs grow faster than height.** A 190 cm man's legs are about 2 cm longer than an enlarged 170 cm man's, and a 150 cm man's are 2 cm
  shorter. So tall and short people differ in shape before anything is measured.
- **The parts add up to the person's height,** whatever each was read as.
- **Limits:** height 140 to 210 cm, and three standard deviations for any reading. A slip of the camera cannot make a monster.
- **Skin, mass and outlines move too:** `Body.grown` holds how much larger each part is, and every length in the engine that belongs to the body uses it.
- **Clothes, face and shoulder swell go along.** The shader finds them on the figure before it is stretched. Light and shade allow for the stretch as well: a man scaled
  evenly and seen from as much nearer now gives the same picture to within 0.01% of his skin, where 1 to 2.5% was visibly off before.
- **One ruler.** Calibrate the survey on the original man once. The old rule treated him as average in either group, so at
  169.8 cm the shoulders, hips and legs came out identical. Now each model supplies its own dimensions. The same person
  sets the target on either one. The feet still grow from the model's 24.1 cm to the survey length. Ankle height scales
  with stature. At 170 cm the women's ankle landmark is 5.5 mm lower in the survey. Use the group difference in knee
  height (12 mm) to move the knee on this fixed-height ankle. Using the full shin difference (18 mm) would count the
  lower ankle as extra knee height. This transfer from surface landmarks to joints is an estimate.
- **Balance.** Use Table 4 above for each group's mass shares and centres along the trunk, upper arm, forearm, hand,
  thigh and shin. The collarbones stand in for the top of the breastbone. Use wrist to middle knuckle and knee to
  ankle joint. Keep the rig's skull offset and heel-to-toe-joint fraction. The paper starts at the crown and ends the foot
  at the toe tip. The underlying sample was 15 women and 100 men. A woman's thigh accounts for 14.78% and shin for
  4.81%, against 14.16% and 4.33% for a man, per leg. When the group is unknown, average both tables first.
  Allow for the length of each part and scale the shares back to one body. The bar's share stays fixed.

**Worked out on the original model at 170 cm, with no scan or ankle restriction.** Widths below are the solver's
measurements. The shoulder measure adds 2 cm at reference size to the distance between the joints.

| Measurement | Man | Woman before | Woman now |
|---|---:|---:|---:|
| Thigh / shin, cm | 41.03 / 38.49 | 41.03 / 38.49 | 41.95 / 39.71 |
| Shoulder width / hip joint spacing, cm | 37.23 / 17.21 | 37.23 / 17.22 | 34.60 / 18.59 |
| Upper arm / forearm, cm | 27.11 / 23.60 | 27.11 / 23.61 | 27.33 / 23.06 |
| Squat lean / ankle bend at the bottom, degrees | 31.3 / 30.6 | 31.2 / 30.4 | 31.8 / 31.5 |
| Deadlift starting lean from upright, degrees | 69.5 | 69.8 | 72.7 |
| Bench grip, cm | 68.9 | 68.9 | 66.2 |
| Reverse lunge step, cm | 89.5 | 89.5 | 91.9 |

On the very same woman's pose, changing only mass shares and centres moves the combined balance point 0.3 mm
back and 1.1 mm down at the bottom of the squat, 1.0 mm back and 0.9 mm up at the deadlift start. Both bars weigh
80% of body mass. These are model results. No angle is prescribed by group.
<!-- codex-section:end id="spec.form-figure-body-proportions#ctx.shape.001" -->

<!-- codex-section:begin id="spec.form-figure-body-proportions#dec.squat-rule.001" -->
## The squat rule

Keep the feet flat, the bar over the middle of the foot, and the thighs level at the bottom. If a body's bones need more reach:

1. **The ankle takes 60% of the change and the trunk takes 40%,** until the ankle reaches 35°, or the person's own limit.
2. **Then the trunk leans further,** up to 45° from hip to shoulder.
3. **Then the squat stops higher,** and the guidance says so. It also stops when lifter and bar together would sit more than 6.6 cm behind mid-foot. That number is our estimate.

This is solved at eight depths, because an ankle can bend further on the way down than at the bottom. An early proof checked the bottom
only, and its ankle went 3.4° past a 20° limit half way down.

Why not let only the trunk lean? [A study of 50 trained lifters](https://doi.org/10.3390/app15179448) found that the knee goes
0.73 cm further forward for each extra centimetre of thigh (95% range 0.40 to 1.07). A trunk-only rule gives 0.04. **Grade B.** The
60/40 split is our own choice inside that range.

**Always measure lean from hip to shoulder.** The engine's `trunk` angle is the tilt of the rib cage: 45° where hip to shoulder is
31°. Studies and pose trackers measure hip to shoulder.
<!-- codex-section:end id="spec.form-figure-body-proportions#dec.squat-rule.001" -->

<!-- codex-section:begin id="spec.form-figure-body-proportions#ctx.lifts.001" -->
## How each lift changes

| Lift | Always holds | Worked out for each body | When ankles are stiff | Help offered |
|---|---|---|---|---|
| Back squat | Flat feet, bar over mid-foot, level thighs | Ankle, knee and trunk (B), grip for the shoulders and wrists (C) | Leans, then stops higher | Wider stance, 2 cm under the heels, or both (B) |
| Deadlift | Plates on the floor, bar at the shins, straight arms | Starting hip and knee angles, shoulder height at lockout to clear the thighs (C) | Hips start higher | Plates raised 2.5 to 10 cm (D) |
| Reverse lunge | Front foot flat, rear knee near the floor | Drop, balance, foot height during the step and dumbbell clearance (C) | Longer step, body further back between the feet | — |
| Romanian deadlift | Balance, bar against the legs | Stops before the plates reach the floor (C) | — | — |
| Bench press | Head and hips on the pad, bar to chest | Grip and point of contact on the chest to stay within the elbow tuck range (C) | — | — |
| Overhead press | Bar clears the face, ends over mid-foot | Grip at the chest, past the face and at lockout (C) | — | — |
| Bent-over row | Balance, bar clears the knees and the floor | Trunk height to clear the floor, elbow path to keep the forearm under the load (C) | — | — |
| Push-up, pull-up | Hands fixed, chest to the floor or chin over the bar | Hand width, elbow bend (C) | — | — |
| Curl, lateral raise | Dumbbells clear the thighs | Where the hands start so the turning bells clear the legs (C) | — | — |
| Calf raise | Front of the foot planted | Size only | — | — |

**Must not change with body shape (X):** any angle by sex, bar position on the back, sumo or conventional, the target range for elbow tuck, tempo.
In 47 new lifters, proportions [did not reliably predict](https://www.jssm.org/tablejssm-18-448.xml/table004.xml) which deadlift style was stronger.

The angle ranges in an exercise file judge only the reference body. A fitted exercise drops the ones that follow from the bones.
<!-- codex-section:end id="spec.form-figure-body-proportions#ctx.lifts.001" -->

<!-- codex-section:begin id="spec.form-figure-body-proportions#ctx.proof.001" -->
## What it shows

Four men. About one man in twenty has thighs more than 2 cm longer than usual for his height, and as many 2 cm shorter. Under a bar, lifters bent their ankles 30.8°, give or take 4.8, so
about one in twenty has 23° or less. **18° is rare.**

| | 160 cm, thighs −2 cm | 160 cm, thighs +2 cm | 190 cm, thighs −2 cm | 190 cm, thighs +2 cm |
|---|---|---|---|---|
| Squat lean, free ankles | 30° | 33° | 30° | 33° |
| Squat lean, 23° ankles | 33° | 41° | 34° | 42° |
| Help at 23° | Wider stance, if heels lift | Heels up 2 cm | Wider stance, if heels lift | Heels up 2 cm |
| Squat lean, 18° ankles | 36° | 43°, stops 13 cm high | 38° | 43°, stops 15 cm high |
| Help at 18° | Wider stance, if heels lift | Heels up 2 cm | Heels up 2 cm | Both |
| Needs no help from | 21° | 28° | 22° | 28° |
| Deadlift at 18°: back above level at the start | 25° | 16° | 14° | 4°, so try the plates 2.5 cm up |
| Lunge step, free ankles, then 23° | 80, 81 cm | 86, 89 cm | 99, 100 cm | 105, 108 cm |

These examples use the guide’s default 3° of doubt for a supplied ankle limit. “Needs no help from” means the
setup can go. The reference movement can still ask for more ankle bend.

- **Ankles matter most, and thighs decide what they do.** On their own, 23° ankles add 6° of lean and these thighs add or take 1.5°. Together they add nearly 3° more, or take
  over 2° away. That is why one rule for each would be wrong.
- **Height hardly changes the angles, but it changes the help.** The same 2 cm under a longer foot is a gentler slope, so a tall person gets less from it.
- **It agrees with the studies we have, a little on the careful side.** Lean rises 0.44° for each degree the shin test falls short, over readings of 26 to 40° ([studied](https://doi.org/10.1519/JSC.0000000000001872): 0.64°, standard error 0.24). A
  [wider stance](https://pmc.ncbi.nlm.nih.gov/articles/PMC6033510/) and a [2.5 cm heel wedge](https://pubmed.ncbi.nlm.nih.gov/28538320/) both helped in trials.
- **Earlier simulated builds.** We drew 450 men from the survey's spread, with ankle limits of 10 to 35°. All 5,400 lifts fitted. Previously one lunge failed.
  The first 24 builds per seed also went through a full audit of each rep. It passed **1,728 of 1,728**, up from 1,714. On 144 further builds drawn once after the fixes,
  **1,715 of 1,728** passed. The original six seeds start at 11 and the six unseen seeds at 100011. Each set advances by 1,000.
- **What changed.** A fit at one end of a rep can miss what happens in between. The press now checks the wrist as the bar passes the face.
  The row checks forearm tilt as the bar rises. The curl allows for the turning end of the dumbbell. A lunge can lower the arc of the rear foot to
  leave room for the front knee to bend while keeping the landing and the reach. Solving plate height and ankle bend more precisely
  kept the largest knee change under 3° when a foot grew by 1 cm in the extra deadlift check (178 cm, 20° ankle limit).
- **When a fit fails.** The fitter checks 13 depths for a finite pose, standing ankle bend and squat limits. It checks starting plate height when stands are specified. If a limit fails, guidance falls back to the scanned figure for that lift with a note.
  The full audit is a separate test. It can still catch faults the fitter misses.

### Fitting men and women after joining the two figures

The earlier grip fix cleared the 152 cm curl. The 180 cm squat also passed. The 152 cm lunge still missed.
We used the earlier 144 simulated men and 72 simulated women to find out why. The full audit flagged 13 lifts
for men, 27 for women on the female figure and 33 for the same women on the original figure. After the changes,
all 73 passed. Rechecking the other changed fits found no new misses.

- In the lunge the old shift followed the difference between two hip widths. That missed where the planted toe
  was when the back foot lifted. Swapping mass tables on the same pose made little difference. The fit now
  checks the centre of mass of body and weights against the toe, and the bells against the legs during the step.
- Lowering the shoulders still let a bar catch the thigh just before standing. This replaces the shoulder
  adjustment above. Both deadlifts now bring the bar forward near the hip and spread its turn around the knee
  to keep the hips from jerking.
  Lunges and calf raises now let the bells move out. The fitted file records that distance in metres as `hands.space`.
- A squat grip can free the shoulder but bend the wrist. Bring the elbows forward if the grip cannot do both.
  The bench touch point also has to keep the forearms upright. In a row, check that at the chest and on the way up.
- Changing the mass shares and centres on the female figure took one index pad from 2.999 to 3.003 mm inside the pull-up bar.
  Flattening both index pads by 0.25 mm in the sculpt brought that contact to 2.754 mm. The joints did not move.

**Fresh test after freezing the fit.** We drew 24 builds per group at seeds 200011 to 205011 in steps of 1,000.
Height in cm followed a normal distribution, 175.6 ± 6.9 for men and 162.85 ± 6.42 for women, clipped to
141–209 and 143–185. We drew parts together from the survey spread at that height and ankles from 33° ± 5°,
clipped to 10–35°. We replayed each build before and after and counted warnings as misses. The two women's
rows use the same 144 simulated builds.

| Group and figure | Lifts passing out of 1,728, before → after | All 12 passing out of 144, before → after |
|---|---:|---:|
| Men, original | 1,718 → 1,725 | 134 → 141 |
| Women, female | 1,665 → 1,724 | 86 → 140 |
| Women, original | 1,647 → 1,723 | 75 → 139 |

Of 154 misses, 142 cleared and 12 remained. No previously passing lift failed. The full audit found
no thigh contacts past its limit and no sideways balance warnings after the fix. Both figures kept
their 12 original playback tracks byte for byte against the joined version.

### Earlier comparison of women on the original model

Before the grip, clearance and swing fixes above, we drew 24 at a time with seeds 11, 1011, …, 5011, then 6011 through 11011 for a fresh group.
Use a normal draw for height (162.85 ± 6.42 cm) clipped to 143–185 cm, with the first two heights in each group
set to the two ends. The upper end goes beyond the survey maximum of 182.9 cm. Draw the parts together from the
women's covariance at that height. Draw ankle limits as for the men (33° ± 5°, clipped to 10–35°). Count any
finding, including a warning, as a miss. Keep the heights, part differences and ankles identical before and after in each group.

**Adding the women’s measurements exposed a fitting problem.** Of 1,728 lifts on 144 women, 1,685 passed before and 1,502 with those measurements.
Fifteen misses cleared, 28 remained and 198 appeared. On 144 fresh women, 1,692 passed before and 1,507 with those measurements. The quick check returned
every lift. Only 30 and 29 women respectively passed all 12. These counts describe the earlier solver on the original skin.
They tell us nothing about a woman's ability to lift.

Missed lifts in each group of 144 women, with the cause on the build with those measurements unless marked otherwise.

| Lift | First group, before → after | Fresh group, before → after | What gave way |
|---|---:|---:|---|
| Biceps curl | 11 → 101 | 9 → 107 | The hand clears the thigh at the start but the turning dumbbell can catch it soon after. |
| Reverse lunge | 1 → 68 | 0 → 68 | 67 and 68 thigh contacts. The shift onto the front foot also leaves 5 and 4 outside the sideways balance limit. |
| Calf raise | 0 → 11 | 0 → 7 | As in the lunge, the hands hang a fixed distance outside the shoulders, regardless of hip width. |
| Bent-over row | 8 → 27 | 1 → 19 | The hinge clears the plates but the bent forearm tips over 10° forward or back under the bar. |
| Back squat | 5 → 11 | 3 → 6 | The fixed grip ratio asks for too much arm rotation (11 and 5). One fresh case bends the wrist and splays the forearm. |
| Overhead press | 6 → 7 | 1 → 5 | Grip is fitted at the start. At lockout the wrist bends sideways, the forearm splays or the shoulder falls short of 155°. |
| Bench press | 7 → 0 | 11 → 6 | Choosing the narrower of two grip estimates still leaves 4 wrists bent sideways and 2 elbows tucked under 42°. |
| Deadlift | 3 → 1 | 7 → 2 | The bar path along the front of the legs can still cut into a thigh near standing. |
| Romanian deadlift | 1 → 0 | 4 → 1 | Same bar clearance problem. |
| Pull-up | 1 → 0 | 0 → 0 | One playback jump over 3 mm before the change. |
| Push-up, lateral raise | 0 → 0 | 0 → 0 | Both clear throughout. |

Findings can overlap within one lift. Of 447 misses, 361 involve a dumbbell going into a thigh. On the 152 cm test
body, the curl starts 2 mm clear and reaches 19 mm inside at 12% depth. Adding 1° at the start still fails.
Adding 2° clears this example. The lunge starts 9 mm clear and ends 9 mm inside. The later fit checks the path and
changes hand spacing. Equipment and audit limits stay fixed.

**Fixed equipment.** Try the average build at each whole centimetre, 140 through 185, at 35° and 14° limits.
The first failing height is specific to the build and the audit. It is not a minimum height for the exercise.

- **Deadlift, 45 cm plates.** No audit miss down to 140 cm. Starting lean stays between 70.9° and 73.3° with
  free ankles. At 14° the lean first exceeds the guide's 80° threshold going *up* at 156 cm, reaching 88.0° at
  185 cm. With individual proportions there were three thigh contacts at 154.4, 162.2 and 166.5 cm.
- **Bench press, 42 cm pad.** No audit miss down to 140 cm. At chest contact the head sinks 3.5–5.2 mm
  into the pad. The six misses on individual builds span 154.4–170.1 cm. All involve the arms. The fitter only
  checks ankle limits on standing lifts.
- **Reverse lunge.** Moving down from 185 cm, the dumbbell first exceeds the 6 mm thigh allowance at 165 cm
  with free ankles and 163 cm at 14°. At 143 cm it goes about 11 mm in either way. With individual proportions
  even a 185 cm build can fail. Below 155 cm, 17 of 32 lunges missed, against one deadlift and one bench press.

### What is still weak

- **Real people differ more than bones explain.** See the first look at real squats below. The words say "about" and "give or take".
- **Bones alone change little.** Without the ankle reading, most people see their own size and reach and nearly the usual angles.
- **The earlier unloaded test leaves about 5° of doubt,** worth 3 or 4° of lean. Direct readings have their own errors.
- **Fresh builds.** Men still had one squat jolt and two rows with an elbow jolt. Women on the female
  figure had one row with an elbow jolt and three squats outside arm or wrist limits. One wrist bent
  20° sideways. On the original figure the same women had three pull-ups with a snapping thumb, one
  row with a tilted forearm and one bench press with a bent wrist. Every one passed the quick fit.
- **Uneven builds.** Vary each part independently by up to 12% on 48 builds per group, seed 3.
  All lifts fitted. The full audit passed 572 of 576 on the original figure for men and 569 on the female
  figure for women. Two overhead presses on the female figure caught the head. In a separate test at 155, 178 and 195 cm,
  changing one part by 1 cm moved a joint by at most 2.998° for men and 2.750° for women at five depths.
- **Drawn contact.** The audit uses outlines. In six rendered builds the bar could still sit about 3 mm
  inside a shin on a deadlift or 5 mm above the chest on a bench press. The elbows looked round at full bend.
  Even scaling changed at most 0.006% of foreground pixels by over 20 brightness levels on the original
  poses and 0.003% on fitted poses.
  Applying equal input factors to the unscaled female figure changed up to 3.68%. Those factors use the
  original man's dimensions, so they also change her proportions.
- **Cost of the joined fit.** Against the previous men's solver on the same machine, median times for all
  12 guides rose from 58 to 59 ms without a shin reading and 90 to 93 ms at 22°. With the just-in-time
  compiler off they rose from 734 to 787 ms and 1,195 to 1,223 ms. We alternated the versions on 181
  and 182 cm builds, four pairs with the compiler on and three with it off. The 181 cm build at 22°
  needed 8,051 arm solves, up from 7,833. Phone timing remains unknown.
- **Earlier tests on men.** All 1,728 lifts passed the fitter’s 13 checks. The full audit found 13 misses. On six Romanian deadlifts, two deadlifts and one lunge,
  a weight crossed the skin by 6 to 22 mm. Three squats missed an arm or wrist limit. One deadlift had a jolt.
- **Earlier extreme builds.** On 48 synthetic bodies with each part varied independently by up to 12%, all 576 lifts fitted and 560 passed the full audit, up from 528.
  One lunge previously failed to fit. Six lifts still put a weight into the skin, seven missed a joint or trunk angle and three had a jolt.
- **Earlier timings.** On a shared Mac, with Node's just-in-time compiler off, all 12 lifts with guidance took 0.81 s instead of 7.82 s
  without a shin reading and 1.53 s instead of 9.53 s at 22°. These are medians of three paired runs on simulated 181 and 182 cm builds.
  With the compiler on, medians over four runs fell from 434 to 55 ms and from 536 to 89 ms, respectively.
  For a simulated 181 cm man with a 22° shin reading, solving the arms took 7,833 calls, down from 61,622. Guidance shares the checked poses and repeated
  trials for that lift only. Without the compiler, at 22°, the squat took 389 ms and the deadlift took 291 ms at the median.
  The deadlift missed the 250 ms aim. The lunge and overhead press also ran over it once each.
  We compared 1,200 fitted lifts on 100 other simulated builds (seed 8011) with the slower solver after the geometry fixes. Across 158,000 playback
  samples the largest joint change was 0.02054° and the largest change in a bone's rotation was 0.02208°. This includes the tighter
  solve for the deadlift start. The scanned figure's 12 playback tracks matched exactly. Fit each lift off the screen when it opens and keep the result.
<!-- codex-section:end id="spec.form-figure-body-proportions#ctx.proof.001" -->

<!-- codex-section:begin id="spec.form-figure-body-proportions#ac.acceptance.001" -->
## Acceptance

Run on 12 test bodies from 150 to 200 cm, each part up to 12% longer or shorter by itself (`tests/fit-uneven.test.cjs`). At least nine lifts in ten must pass outright, and the rest may only be strained: a weight a few
millimetres into the skin, or a wrist just past its limit.

- Deadlift plates within 5 mm of the floor at the start and end.
- Squat depth within 3° of its target, or a stated reason.
- Ankle and hip inside their limits. Head on the bench pad. Bar and dumbbells outside the reshaped skin.
- One centimetre of body change moves no joint by more than 3°.
- The figure and lift review agree on squat lean within 0.5°.

**Against real people.** Keep at least 30% of people out of all tuning. For each, compare a figure with their own bones, one with average
bones and one with somebody else's bones. Technique may follow bones by itself only if their own bones win, above all for
people far from average.

- **First look, 25 December 2026: a hint, not proof.** [Li and others' public markers](https://zenodo.org/records/18377667) (CC BY 4.0) hold squats without a known load from 19 men, about 60 each. The questions
  and the seven held-out men were fixed before any file was opened, and the held-out men were read once.

  | Mean error, degrees | 12 men we could look at | 7 men held out |
  |---|---|---|
  | Lean, from own bones, own depth and own ankle bend | 10.1 | 10.7 |
  | Lean, from average bones for the height | 11.6 | 14.4 |
  | Lean, from another man's bones | 14.4 | 16.0 |
  | Lean, by saying the group's average | 7.1 | 7.7 |
  | Ankle bend, from depth and own bones by the 60 to 40 rule | 6.2 | 3.6 |
  | Ankle bend, from depth and average bones | 8.0 | 6.8 |

  Own bones beat average ones for 7 of 12 men and then 5 of 7, by 1.5 ± 2.6° and 3.7 ± 2.8°, which chance can do. A knee marker set too high or low also flatters a man's own bones. Nothing here beats simply saying the
  group's average lean: men of one build squat several degrees apart. More ankle bend went with less lean, 0.68 ± 0.43° and 0.44 ± 0.45° for each degree, as in the figure. So the figure may show what bones and ankles ask
  for, but no app may call a person's own lean wrong because it differs.
- About 75 people of both sexes, lifting a load, are needed to see an effect this small. That is our estimate.
- The 46 clips in [`match/`](match/README.md) keep guarding the reference body. One camera cannot measure proportions well enough for this.
<!-- codex-section:end id="spec.form-figure-body-proportions#ac.acceptance.001" -->

<!-- codex-section:begin id="spec.form-figure-body-proportions#ctx.claims.001" -->
## What we say

Start from the reference lifts checked against [46 clips of skilled lifters](match/README.md). Fit the movement to the
person’s lengths with the usual equipment and no personal limits. It is one way to do the lift. It does not tell us that
everyone must bend that far or that the people in the clips had the greatest possible range.

- **What the lift asks.** For each standing lift, keep ankle and hip bend at the 13 positions the fitter already checks.
  Use the front leg for the lunge. Report the peak and its place from start (0) to the far end (1). A deadlift can ask
  most at the start. A squat can ask most of the ankle before the bottom. The other three lifts give no comparison.
- **How sure.** Estimate angular doubt from how uncertain the proportions are. Use the change in the angle
  `atan(thigh / shin)` for the ankle and `atan(thigh / trunk)` for the hip, allowing the two lengths to vary together.
  This is a rough scale in degrees. It has not been calibrated against people. Peaks between the 13 samples may be higher.
  Show the lean as a band and say when the ankles have not been measured.
- **What they showed.** A bend below the reference is “not seen yet”. Neither that bend nor the bend just before the
  heels rose sets a limit. Both can raise an earlier estimate. If a person has already shown more bend with flat feet,
  keep both observations and withhold the ankle explanation.
- **Which came first.** Compare the bend at heel rise with the reference peak. A separate hip limit can also be
  supplied for comparison. Never get one from a filmed hip bend. Find the first crossing on the reference rep by
  interpolating between samples. Combine reading and length errors in quadrature. Say “cannot tell” if the gap
  falls within that doubt, the crossing ranges overlap or two gaps differ by less than their combined doubt.
  Withhold the answer too if a wider squat changes which joint comes first or removes the gap.
- **How far to go with a claim.** A clear gap at heel rise gives “maybe”. Only a squat that also went clearly deeper
  with the heels raised gives “likely”. No gain on that comparison gives “cannot tell”. Going deeper while holding on
  can reflect balance, confidence or load. It adds no evidence for the ankle. These rules are tentative.
- **Now.** Show a trial with the heels down at the observed bend on that lift alone, within the fitter’s range.
  Try the setups solved on this person, including a wider stance if that changes the answer. A spoken answer alone
  can suggest a trial without assigning a bend. Only the Romanian deadlift can change depth for a supplied hip limit.
  Other lifts say when the figure cannot make that adjustment.
- **Meanwhile.** After a heel rise, try keeping the foot flat and notice when the heel starts to lift. With a separate
  ankle limit, the earlier suggestion draws on [calf stretching trials](https://pmc.ncbi.nlm.nih.gov/articles/PMC2465055)
  that found 2 to 3° more bend. Above a 4° gap the words suggest keeping the help. The hinge suggests practising the fold.
- **Later.** Check again or film a side view. The bend at which help can go can be below the peak. A squat can still reach
  depth within 5° of the reference lean by leaning a little more. Keep that threshold separate from the peak.
- **Never say:** ideal, optimal, correct, safe, injury, long, short, "your thigh bone is X cm", or that a photo measured bone.
<!-- codex-section:end id="spec.form-figure-body-proportions#ctx.claims.001" -->

<!-- codex-section:begin id="spec.form-figure-body-proportions#ctx.change-surface.001" -->
## Exact Change Surface And Ownership

Where the app keeps body details today:

| Detail | Where | Note |
|---|---|---|
| Height, weight, age | `Profile` in `apps/form/src/api/domain.ts` | No field for sex |
| Waist, hips, chest, thigh and arm girths | `apps/form/src/body/manualMeasurements.ts` | Saved only after consent. Open PR #154 is a gallery version of the same five |
| Body Scan ratios | `apps/form/src/body/scan/`, `src/api/bodyScans.ts` | Already used by recorded review and by live camera analysis |

Existing faults this work must fix:

- Two different squat rules are live. `pose/liftReview.ts` works lean out one way; `LiveKinematicsEngine.swift` adds 8° or 7° or takes away 5° from a
  fixed 45°. Review expects 37.5 to 39.4° where the figure leans 31°.
- `structuralNotes()` tells people "Your legs are long relative to your torso". `body/copy.ts` promises never to say that.

Ownership: this work owns `Body` and how an exercise file adapts. The muscle timing work reads `Body` and a solved rep and gives back effort; it
keeps no curves per body. It must be told before `load.share` changes meaning. The Body Scan work owns `body/scan/`, so it removes `structuralNotes()`. PR #194 changes other lifts and the audit; land it first.
<!-- codex-section:end id="spec.form-figure-body-proportions#ctx.change-surface.001" -->

<!-- codex-section:begin id="spec.form-figure-body-proportions#iface.body.001" -->
## Interface Contracts

```ts
/** fit/person.ts. A reading with one standard deviation, and what the same method usually reads at this height. `widen` makes only the doubt larger. */
type Reading = { cm: number; error: number; usual?: number; widen?: number };
type Person = { heightCm: number; group?: 'men' | 'women' | 'everyone'; readings?: Partial<Record<'armSpan' | 'insideLeg' | 'hipToAnkle' | Part, Reading>> };
declare function buildOf(person: Person): Build;
/** What Body Scan saves as `lengths`, as a person. */
declare function personFrom(scan: { heightCm: number; hipToAnkle?: { cm: number; errorCm: number } }, group?: Group): Person;
/** body.ts. Optional AnatomyHeader.figure. Height and parts in cm, rest crown above the floor in metres. */
type Figure = { group: 'men' | 'women'; height: number; crown: number; parts: Record<Part, number> };
/** fit/shape.ts. The build carries the person's group. Changing models cannot choose it for them. */
declare function factorsOf(build: Build, group?: Group): Factors;
declare function shapeBody(header: AnatomyHeader, factors: Factors): { body: Body; stretch: number[][] };
/** fit/fit.ts. `gave` lists what had to give, in order. Never throws. With `failed` set, `exercise` is the file untouched and belongs on the scanned figure. */
declare function fitExercise(file: Exercise, was: Body, body: Body, limits?: { ankle?: number; hinge?: number }, setup?: { wedge?: number; stance?: number; toeOut?: number; blocks?: number }): { exercise: Exercise; gave: Gave[]; failed?: string };
/** fit/needs.ts. Angles in degrees. Supply comparable joint angles only. */
type Joint = 'ankle' | 'hip';
type Shown = { atLeast?: number; heelsRoseAt?: number; error: number };
type Have = { ankle?: Shown; hip?: Omit<Shown, 'heelsRoseAt'> };
type Ways = { deeper: 'yes' | 'no' | 'cannot tell'; by?: number };
type Comparisons = { raisedHeels?: Ways; holdingOn?: Ways };
type Stuck = { joint?: Joint; short?: number; sure: 'likely' | 'maybe' | 'cannot tell' };
type Bends = Record<Joint, { degrees: number; at: number; error: number; course: readonly number[] }>;
type Needs = Partial<Bends> & { lift?: string; wider?: Bends };
type Evidence = { have?: Have; limits?: Limits; ankleError?: number; hingeError?: number };
type Lifter = Evidence & Comparisons & { person: Person; heelsLift?: boolean; observedLift?: string };
declare function needsOf(file: Exercise, header: AnatomyHeader, lifter: Lifter): Needs;
declare function haveFrom(have: Have, prior?: Omit<Evidence, 'have'>): Evidence;
declare function sticksAt(needs: Needs, have: Have, context?: Comparisons & Pick<Evidence, 'limits' | 'hingeError'>): Stuck;
/** fit/guide.ts. `body` says which body to draw the lift on. A step marked `maybe` is offered in case, and starts with "If". */
declare function ankleFrom(reading: { shin?: number; seen?: number }): { limits?: Limits; ankleError?: number };
declare function guideFor(file: Exercise, header: AnatomyHeader, lifter: Lifter): Guide;
declare function planFor(files: Exercise[], header: AnatomyHeader, lifter: Lifter): { guides: Guide[]; helped: string[]; free?: number };
```

Pass `{person, have}` to `guideFor`. On a standing lift, `guide.reach` holds the needs, the readings used, the comparison
and its wording. `stuck.short` is the gap to the peak in degrees. `tryWider` marks a change of answer with a wider
stance. A failed fit gives no comparison. Pass each depth comparison separately, with any change in hip height as a
share of leg length. For several lifts, give `planFor` the
`observedLift` id so the heel rise, comparisons and spoken answer apply only to that lift. If omitted, only the
demonstrated bends and separate fit estimates carry over.

Exercise files gained two optional numbers: `feet.wedge`, metres under the heels, and `hands.stands`, metres the plates stand on.

Measure thigh, shin, upper arm and forearm joint to joint. Use vertical hip to shoulder for trunk, base of neck to crown
for head, wrist to fingertip for hand and heel to toe tip for foot. Shoulder and hip widths are surface measures.
The original file omits `figure` and uses the measurements in [shape.ts](../../apps/form/src/features/shared/figure3d/fit/shape.ts).
The rest crown in that file's pose is below the height with both legs together. A model's group applies to its unfitted
body only. The renderer swaps body, skin and track together, so no frame can mix two bodies.
<!-- codex-section:end id="spec.form-figure-body-proportions#iface.body.001" -->

<!-- codex-section:begin id="spec.form-figure-body-proportions#ctx.test-plan.001" -->
## Test Plan

- `tests/fit-needs.test.cjs` checks the peaks against a denser rep, crossing order, doubt, conflicting readings, spoken
  answers, hip limits and how the same ankle or heel lift changes two squats. It also checks a heel rise alone,
  the two depth comparisons, a change of stance and keeping the heel rise with the filmed lift.
- `tests/fit-bodies.test.cjs`: whole reps of every lift on nine bodies, and of squat, lunge and deadlift with stiff ankles.
- `tests/fit-uneven.test.cjs`: 12 extreme builds, full reps for contact and grip problems, a lunge with a lower swing and a 3° limit per centimetre of body change.
- `tests/fit.test.cjs`: the same person on two headers within 1 mm, group averages, spread, balance, how readings are weighed, what gives in what order, that size, thighs and ankles are weighed together, that suggested help works
  on the body it is suggested to, that an ordinary ankle reading changes nothing, that a lift which cannot be fitted leaves the others alone, and that no sentence judges a body. A guard counts arm solves for all 12 lifts with guidance. All run in hosted checks.
- Skin: rest error under 0.5 mm, no visible folds, and close-up pictures of hands, shoulders, hips and knees.
- Phone: time to fit a person, and frame time before and after, on a slow phone.
<!-- codex-section:end id="spec.form-figure-body-proportions#ctx.test-plan.001" -->

<!-- codex-section:begin id="spec.form-figure-body-proportions#ctx.task-plan.001" -->
## Parallelization And Task Plan

1. **Male body, all 12 lifts, guidance.** Done here.
2. **Read the scan.** Take the height and `hipToAnkle` from Body Scan's `lengths`, with its error; it can be missing. That work is in `build/lift`.
3. **Assessment and filmed lifts.** Supply what the person has shown. Questions, storage and screens are separate work.
4. **One squat rule.** Run the new lean beside the two old ones first, then remove both.
5. **Compare with real lifters,** at least 30% of them kept out of all tuning.
6. **Female body.** Baked for study. The owner will judge the male figure first. Selecting a skin in the app remains separate.
<!-- codex-section:end id="spec.form-figure-body-proportions#ctx.task-plan.001" -->

<!-- codex-section:begin id="spec.form-figure-body-proportions#dec.owner-choices.001" -->
## Owner Decisions

Answered on 25 December 2026:

1. **Build it so that everything combines:** size, femur length, ankles, and how they meet in one person, with guidance and a pathway.
2. **Female body: yes, after the male body is right.**
3. **No sliders, and no tape measure.** The body scan gives the numbers.
4. **Use the assessment and filmed lifts to learn ankle movement.** A camera is optional. Base expectations on people who move very well.
<!-- codex-section:end id="spec.form-figure-body-proportions#dec.owner-choices.001" -->

<!-- codex-section:begin id="spec.form-figure-body-proportions#ctx.research-decision-basis.001" -->
## Research And Decision Basis

Four independent model reviews read the same evidence without seeing each other's plans. A fifth pass combined them and settled ties. Objections that still stand:

- **Ankle first may come from one sample:** 50 young trained men at about half their best lift. In
  [one-rep-max squats](https://doi.org/10.3390/jfmk9020075) ankles bent only about 20° and trunks leaned 36 to 43°. Heavy lifting may lean more.
- **The lean effect of bones alone may be too small to matter.** Thighs far longer than average move it under 2° with free ankles. With stiff ankles they move it 5° or more, and cost depth.
- **Balance is not settled.** With the bar over mid-foot, body and bar together sit 3.8 cm behind it.
- **A misplaced elbow could hide inside a correct arm span.**
- **The interpretation of a heel rise still needs checking.** Include people who lift their heels by habit and
  people who chose to stop early.
- **The figures share skin weights.** Both pass the motion and muscle growth checks. New lifts or larger changes in shape need those checks again.

Other sources: [knee-to-wall repeatability](https://pmc.ncbi.nlm.nih.gov/articles/PMC3362988/) ·
[home against technician measurements](https://doi.org/10.1016/S0002-8223(02)90381-0) ·
[thigh bone length in 66,730 scans](https://doi.org/10.1093/bjrai/ubag014) ·
[ankle range and squat depth](https://doi.org/10.1515/hukin-2015-0007) ·
[ankle range and squat movement](https://doi.org/10.4085/1062-6050-49.3.29) ·
[proportions and squat angles](https://doi.org/10.70252/BWZE8275) ·
[arm span and bench press range](https://casopisi.junis.ni.ac.rs/index.php/FUPhysEdSport/article/download/4003/2610)
<!-- codex-section:end id="spec.form-figure-body-proportions#ctx.research-decision-basis.001" -->

<!-- codex-section:begin id="spec.form-figure-body-proportions#ctx.stop-recovery-delivery.001" -->
## Stop, Recovery, And Delivery Boundaries

- Do not merge or release before the owner has seen the figure on several bodies.
- If a fitted lift fails the audit or cannot be solved, show the reference body and say so. Never show a half-made one.
- Never commit videos, pictures of real people, health data or model weights.
<!-- codex-section:end id="spec.form-figure-body-proportions#ctx.stop-recovery-delivery.001" -->
