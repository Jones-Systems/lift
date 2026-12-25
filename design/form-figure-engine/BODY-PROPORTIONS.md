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

Today every person sees the same 170 cm body, and every exercise file was tuned to that body's bones. This plan lets the figure
take a person's height and proportions, and lets each movement adjust so that it still reaches the floor, holds the bar and
keeps its balance.

**Status: a plan and one rough proof, waiting for the owner's view.** Nothing here is in the app. The proof is the back squat in
the study viewer: [`bodies/`](bodies/).

What we would promise: *your size, your reach and a suggested starting position.* We would not promise an ideal movement. The
evidence does not support one.

Not included: medical advice, injury claims, coaching from photos, and anything that guesses a person's sex.

How sure we are is marked like this. **A**: measured in a controlled study. **B**: measured, but only a link between two things.
**C**: geometry. **D**: coaching opinion. **X**: no good evidence, so it must not change by itself.
<!-- codex-section:end id="spec.form-figure-body-proportions#ctx.project-summary.001" -->

<!-- codex-section:begin id="spec.form-figure-body-proportions#req.requirements.001" -->
## Requirements

1. With nothing entered, the figure is the 169.8 cm reference body. Every input is optional.
2. A fitted body keeps its skin, hands, muscle map and speed. Nothing is stretched while it moves: the shape is made once.
3. Things a body touches come first: feet flat, plates on the floor, bar in the hands, bar over the middle of the foot. Technique
   that is only suggested comes second and is labelled as suggested.
4. Real objects never change size: bar, plates, bench and dumbbells.
5. One rule owns squat lean. The figure, recorded review and live camera analysis all read it.
6. The app never says a proportion is long, short, unusual, good or bad, and never gives a rank.
7. Ankle movement is stored apart from proportions, and for the session only unless the person chooses otherwise.
<!-- codex-section:end id="spec.form-figure-body-proportions#req.requirements.001" -->

<!-- codex-section:begin id="spec.form-figure-body-proportions#ctx.averages.001" -->
## What is average, and is our figure average?

**Average.** Use [ANSUR II](https://www.openlab.psu.edu/ansur2/), a free public survey that measured 4,082 men and 1,986 women by
hand. For each sex it gives the usual length of each part at a given height, and how much people of that height differ. Check it
against [NHANES 2021–2023](https://wwwn.cdc.gov/Nchs/Data/Nhanes/Public/2021/DataFiles/BMX_L.htm) for the wider public. Body-part
weights come from [de Leva](https://doi.org/10.1016/0021-9290(95)00178-6), which has separate numbers for men and women.

**No sex given.** Use men and women in equal parts at the person's height. Do not guess sex from height: at 160 cm that would
quietly call nine in ten people women.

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
- **Women:** narrower shoulders and wider hips on this body still look like a man. Add a real female body from
  [Human Base Meshes 1.4.1](https://download.blender.org/demo/asset-bundles/human-base-meshes/human-base-meshes-bundle-v1.4.1.zip) (CC0).
  Its coarse cage has the same 10,582 points as the one our figure was made from, so the muscle map and skin weights should
  carry over. That is checked for the coarse cage only, not yet for the full 64,142 points.
<!-- codex-section:end id="spec.form-figure-body-proportions#ctx.averages.001" -->

<!-- codex-section:begin id="spec.form-figure-body-proportions#ctx.inputs.001" -->
## What to ask a person for

| Order | Ask | Why | How much of the reading we keep |
|---|---|---|---:|
| 1 | Height (already in the profile) | Sets size, and fit to bar, plates and bench | 84–96% |
| 2 | Outline: neutral, broader shoulders or broader hips | One tap. No question about sex | — |
| 3 | Arm span, against a wall | Reach, in seven lifts | 85% with a helper, 59% alone |
| 4 | Knee-to-wall, only before squats and lunges | How far the ankle bends | 81% |
| Any time | Sliders: "Explore a build" | To see longer thighs or a longer trunk | Marked as chosen, not measured |

A reading is blended with the average for that height, by how noisy it is. The noisier the reading, the closer the figure stays to
average. The percentages are our estimates; home error for arm span has not been measured in adults.

- **Do not ask for** sitting height, inseam, foot length or thigh length. At home these are noisier than the differences between
  people. **No home measurement can find long thighs.** That is why the sliders exist.
- **Body Scan** ratios get no weight for now. The scan compares wrist span with nose-to-ankle height, not fingertip span with
  height, and its error is unknown. Saved scans stay readable. Making the scan accurate is separate work; if it succeeds, its
  whole-leg and arm lengths would join this table with their own measured doubt.
- **Storage.** Height stays in the profile. Outline, span and sliders stay on the phone, with one tap to clear.
<!-- codex-section:end id="spec.form-figure-body-proportions#ctx.inputs.001" -->

<!-- codex-section:begin id="spec.form-figure-body-proportions#ctx.shape.001" -->
## How the figure changes shape

Each bone gets one stretch. It moves the joints below that bone and the skin the bone holds, so the two cannot come apart. Do this
once per person, on the resting body, then animate as now. A stretch made once and a stretch applied live gave the same picture
to two decimals in four lifts and seven bodies.

- **Limits:** height 150–200 cm, and 10% either way for each part. Outside that, use the nearest allowed body and say so.
- **Move with the body:** the shader finds the shorts, eyes and shoulder swell by fixed coordinates. These become inputs.
- **Keep:** the triangles, the four bones per point, the muscle map and the forearm twist.
- **Phone target:** under 250 ms to make a body on a slow phone, and no added cost per frame.
<!-- codex-section:end id="spec.form-figure-body-proportions#ctx.shape.001" -->

<!-- codex-section:begin id="spec.form-figure-body-proportions#dec.squat-rule.001" -->
## The squat rule

Keep the feet flat, the bar over the middle of the foot, and the thighs level at the bottom. If a body's bones need more reach:

1. **The ankle takes 60% of the change and the trunk takes 40%,** until the ankle reaches 35°, or the person's own limit.
2. **Then the trunk leans further,** up to 45° from hip to shoulder.
3. **Then the squat stops higher,** and the app says why.

Stance width and heel lift are offered as choices. They never change by themselves.

Why not let only the trunk lean? [A study of 50 trained lifters](https://doi.org/10.3390/app15179448) found that the knee goes
0.73 cm further forward for each extra centimetre of thigh (95% range 0.40 to 1.07). A trunk-only rule gives 0.04. **Grade B.** The
60/40 split is our own choice inside that range.

**Always measure lean from hip to shoulder.** The engine's `trunk` angle is the tilt of the rib cage: 45° where hip to shoulder is
31°. Studies and pose trackers measure hip to shoulder.
<!-- codex-section:end id="spec.form-figure-body-proportions#dec.squat-rule.001" -->

<!-- codex-section:begin id="spec.form-figure-body-proportions#ctx.lifts.001" -->
## How each lift changes

| Lift | Always holds | Worked out for each body | Offered as a choice |
|---|---|---|---|
| Back squat | Flat feet, bar over mid-foot, level thighs | Ankle, knee and trunk (B) | Stance, heel lift (X, D) |
| Deadlift | Plates on the floor, bar at the shins, straight arms | Starting hip and knee angles (C) | Conventional or sumo, blocks (X, D) |
| Romanian deadlift | Balance, bar against the legs | How low the bar goes (C) | Stop earlier (D) |
| Reverse lunge | Front foot flat, back toes land | Step length and drop (C) | Longer step, less depth (D) |
| Bench press | Head and hips on the pad, bar to chest | Touch point, grip for upright forearms (C) | Grip and arch (D) |
| Bent-over row | Balance, bar clears the knees | Hang and pull height (C) | Trunk angle (D) |
| Overhead press | Bar clears the face, ends over mid-foot | Rack height, grip (C) | Less range overhead (D) |
| Push-up | Hands and toes fixed, straight body | Body angle, hand position (C) | Hands raised, less depth (D) |
| Pull-up | Fixed bar, chin over it | Travel and swing (C) | Grip width, less range (D) |
| Biceps curl | Dumbbells clear the thighs | Hand path (C) | Grip type (D) |
| Lateral raise | Dumbbells clear the thighs | Hand path (C) | Elbow bend (D) |
| Calf raise | Front of the foot planted | Heel height (C) | Less range (D) |

**Must not change with body shape (X):** any angle by sex, bar position on the back, toe-out, sumo or conventional, elbow tuck, tempo.
In 47 new lifters, proportions [did not reliably predict](https://www.jssm.org/tablejssm-18-448.xml/table004.xml) which deadlift style was stronger.

**Fixed numbers that must become rules.** These are in metres for one body: the bar's seat behind the neck (9.2 cm), the shin, head,
thigh and trunk outlines, `PULLED_IN`, `BENCH_LOCKOUT`, `FLOOR_LEAN`, `hands.trail`, `hands.chest`, the dumbbell gap, the lunge
shifts, the place of the bench pad, and the finger thickness used to close the hand. The angle ranges in each exercise file judge only the
reference body.
<!-- codex-section:end id="spec.form-figure-body-proportions#ctx.lifts.001" -->

<!-- codex-section:begin id="spec.form-figure-body-proportions#ctx.proof.001" -->
## The proof, and what it showed

Four bodies do one back squat in step. All have the longer feet. Build the viewer (see the [README](README.md)) and open `bodies.html`.

| Lowest point | Lean | Ankle | Knee ahead of ankle | Trunk-only rule: lean | Ankle stops at 20°: lean |
|---|---:|---:|---:|---:|---:|
| Average, 170 cm | 32° | 30° | 19 cm | 32° | 39° |
| Thighs +3 cm, trunk −3 cm | 34° | 35° | 22 cm | 38° | 45°, and stops 14° high |
| Thighs −3 cm, trunk +3 cm | 29° | 25° | 16 cm | 26° | 33° |
| Average shape, 190 cm | 31° | 29° | 21 cm | 31° | 39° |

- **A rule is needed.** If each body copies the average angles, long thighs stop 8° too high and a long trunk goes 9° too low.
- **It balances.** The bar stays over mid-foot for the whole rep, and the audit finds no fault in any of these cases.
- **It agrees with two studies.** Knee travel rises 0.63 cm per centimetre of thigh (studied: 0.40 to 1.07). Lean rises 0.79° for each degree
  of ankle lost ([studied](https://doi.org/10.1519/JSC.0000000000001872): 0.64°, standard error 0.24).
- **The skin holds.** 0.77 to 0.93% of edges stretch past double, against 0.88% for today's figure in this lift. At rest 6 or 7 of
  128,272 triangles fold over, each under half a square millimetre, nearly all in the groin and armpit.
- **The hands stay closed** at 190 cm.

What it showed that the plan had wrong or did not know:

- **The effect is small.** Moving 3 cm from trunk to thigh changes the lean by 2.4°. People differ from each other by 5 to 8°.
- **The tall body missed its mark.** Its ankle is 0.6° from the average body's, where the mark was 0.5°. The cause is the bar's fixed seat behind the neck: when the seat grows with the body, the same angles give the same squat.
- **Very long thighs (+4 cm) with stiff ankles start with a flick.** The hips jump 3.4 mm between samples; the audit allows 3. The test marks it as to do.
- **The deadlift needs a new check.** Plates start 4.1 cm above the floor at 190 cm and 3.1 cm inside it at 150 cm, and today's audit passes both.
- Longer feet move the balance point 0.5 cm forward of where it was over the ankle, not 1.1 cm as first estimated.

Left out to keep it small: the stretch is applied live instead of made once, there is no band to show doubt, and lift review is not connected.
<!-- codex-section:end id="spec.form-figure-body-proportions#ctx.proof.001" -->

<!-- codex-section:begin id="spec.form-figure-body-proportions#ac.acceptance.001" -->
## Acceptance

New audit checks, run on 12 test bodies from 150 to 200 cm with parts up to 12% longer or shorter:

- Deadlift plates within 5 mm of the floor at the start and end.
- Squat depth within 3° of its target, or a stated reason.
- Ankle and hip inside their limits. Head on the bench pad. Bar and dumbbells outside the reshaped skin.
- One centimetre of body change moves no joint by more than 3°.
- The figure and lift review agree on squat lean within 0.5°.

**Against real people.** Keep at least 30% of people out of all tuning. For each, compare a figure with their own bones, one with average
bones and one with somebody else's bones. Technique may follow bones by itself only if their own bones win, above all for
people far from average.

- Start with [21 people doing squats and lunges](https://zenodo.org/records/18377667) (CC BY 4.0). All are men and none is known to hold a bar, so this
  cannot settle the rule. Balance the body alone for these: without a bar, the figure's weight is 6.9 cm behind mid-foot in this squat.
- About 75 people of both sexes, lifting a load, are needed to see an effect this small. That is our estimate.
- The 46 clips in [`match/`](match/README.md) keep guarding the reference body. One camera cannot measure proportions well enough for this.
<!-- codex-section:end id="spec.form-figure-body-proportions#ac.acceptance.001" -->

<!-- codex-section:begin id="spec.form-figure-body-proportions#ctx.claims.001" -->
## What we say

- **Say:** "Suggested for your build." "From your height; leg lengths are estimated." "Adjusted for your ankle; stance and heel height also change this."
- **Show doubt:** say whether a length is estimated, measured or chosen, and draw the lean as a soft band, not a line.
- **Never say:** ideal, optimal, correct, safe, injury, "your thigh bone is X cm", or that a photo measured bone.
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
type BodyInputs = { heightCm?: number; outline?: 'neutral' | 'broader_shoulders' | 'broader_hips'; spanCm?: number;
  chosen?: { legs?: number; thighs?: number; arms?: number }; from: Record<string, 'helper' | 'alone' | 'recalled' | 'chosen'> };
/** Kept apart from proportions: it can change in weeks, and it is closer to health data. */
type Mobility = { kneeToWallCm?: { left?: number; right?: number } };
/** Seven lengths, each with its doubt and its source. */
type Proportions = { version: 2; heightCm: number; parts: Record<string, { cm: number; sd: number; source: 'average' | 'measured' | 'chosen' }> };
/** Today's `Body`, plus what is now a constant for one body. */
type FittedBody = Body & { version: string; segmentMass: typeof SEGMENT_MASS; outlines: { head: number[][]; trunk: number[][]; leg: number[][] } };
/** What moved, why, and how sure we are. The app's explanation comes from this. */
type Fit = { exercise: Exercise; changed: { what: string; from: number; to: number; why: string; grade: 'A' | 'B' | 'C' | 'D' }[]; stoppedBy?: string };
/** The one owner of squat lean, hip to shoulder, as a band. */
declare function squatLean(body: FittedBody, legs: { thigh: number; shin: number }, setup: { width: number; toeOut: number }): [number, number];
```

The renderer swaps body, skin and track together, so no frame can mix two bodies.
<!-- codex-section:end id="spec.form-figure-body-proportions#iface.body.001" -->

<!-- codex-section:begin id="spec.form-figure-body-proportions#ctx.test-plan.001" -->
## Test Plan

- The proof: `node --test design/form-figure-engine/bodies/bodies.test.mjs`. Hosted checks do not run it.
- Engine: the audit runs every lift on the 12 test bodies.
- Skin: rest error under 0.5 mm, no visible folds, and close-up pictures of hands, shoulders, hips and knees.
- Phone: time to make a body, and frame time before and after, on a slow phone.
<!-- codex-section:end id="spec.form-figure-body-proportions#ctx.test-plan.001" -->

<!-- codex-section:begin id="spec.form-figure-body-proportions#ctx.task-plan.001" -->
## Parallelization And Task Plan

1. **Test bodies and new audit checks.** Shows every lift that breaks. Needs nothing first.
2. **Rough squat proof.** Done here. **The owner decides whether to go on.**
3. **Sizes and longer feet in the engine,** the shape made once, and outlines that belong to the body.
4. **All 12 lifts keep their contacts; one squat rule.** Run the new lean rule beside the two old ones first, then remove both.
5. **Female body.** Can run beside step 4.
6. **Questions and sliders in the app.** Needs steps 4 and 5 and the native renderer.
7. **Check against held-out people.** Only this can let technique follow bones by itself.
<!-- codex-section:end id="spec.form-figure-body-proportions#ctx.task-plan.001" -->

<!-- codex-section:begin id="spec.form-figure-body-proportions#dec.owner-choices.001" -->
## Owner Decisions

Open. Each has a recommendation.

1. **Promise "your size, your reach and a suggested start", not "your ideal movement"?** Yes.
2. **Wait for the female body before releasing to everyone?** Yes. It matters more than two or three degrees of lean.
3. **Offer sliders to explore builds, instead of asking people to measure their thighs?** Yes.
4. **Remove the "your legs are long" notes now?** Yes. They break the app's own promise.
5. **Keep technique changes from bone length as a suggestion until about 75 people have been tested?** Yes. Size, reach and ankle limits do not have to wait.
<!-- codex-section:end id="spec.form-figure-body-proportions#dec.owner-choices.001" -->

<!-- codex-section:begin id="spec.form-figure-body-proportions#ctx.research-decision-basis.001" -->
## Research And Decision Basis

Four independent model reviews read the same evidence without seeing each other's plans. A fifth pass combined them and settled ties. Objections that still stand:

- **Ankle first may come from one sample:** 50 young trained men at about half their best lift. In
  [one-rep-max squats](https://doi.org/10.3390/jfmk9020075) ankles bent only about 20° and trunks leaned 36 to 43°. Heavy lifting may lean more.
- **The lean effect may be too small to matter.** Thighs far longer than average move it under 2°.
- **Balance is not settled.** With the bar over mid-foot, body and bar together sit 3.8 cm behind it.
- **A misplaced elbow could hide inside a correct arm span.**
- **Home measurements may be twice as noisy as we assume.** Test 10 to 15 people before setting the weights.
- **Skin weights were made for 170 cm.** The female body may need its own.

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

- Stop after step 2 until the owner has seen the proof.
- If the owner finds the lean change too small to care about, drop it. Ship size, reach, ankle limits, the female body and the sliders.
- If a fitted body cannot be made, show the reference body and say so. Never show a half-made one.
- Never commit videos, pictures of real people, health data or model weights.
<!-- codex-section:end id="spec.form-figure-body-proportions#ctx.stop-recovery-delivery.001" -->
