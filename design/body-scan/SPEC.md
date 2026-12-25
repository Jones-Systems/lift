# Engineering Spec — A Body Scan that is worth using

<!-- codex-section:begin id="spec.body-scan-accuracy#ctx.artifact-header.001" -->
Artifact Type: `engineering-spec`

Artifact ID: `spec.body-scan-accuracy`

Purpose: Decide what an iPhone scan can measure well enough to help a lifter, how to measure it, and how to prove it.

Governing artifact: `none`

Specification owner: Body Scan research lane

Integration owner: Body Scan integration lane

Consumers: Body Scan bench, capture and integration lanes; figure body-fit plan

Authority effect: none
<!-- codex-section:end id="spec.body-scan-accuracy#ctx.artifact-header.001" -->

<!-- codex-section:begin id="spec.body-scan-accuracy#ctx.project-summary.001" -->
## Project Summary

**The answer.** A phone should be able to estimate two lengths better than a guess from height: **arm span** and **whole-leg length**.
Other studies and our first bench run agree on this, but it is not yet proved in this app. A phone cannot usefully tell a long thigh from a long shin. No phone
method we found can.

**Do this now:** typed height, plus two rounds of front and side photos, plus a correction for where Apple's software puts each
joint. Report lengths in centimetres with a range. If the photos are poor, use the average for that height and say so.

**On Pro iPhones:** also record depth, but only to correct tilt and distance. It does not replace typed height, and it is not used in a
result until the bench shows that it helps.

**Status:** a plan. The scan's error on real people holding a real iPhone has not been measured. Until it has, a scan may shape
the 3D figure but must not change form feedback or exercise advice.

How sure we are is marked like this:

- **Published**: read in the original source, unless the text says "abstract only" or "second-hand".
- **Calculated**: our arithmetic on public body-size data.
- **Early**: the bench lane's first run, 17 real people, not yet reviewed. It may change.
- **WAIT**: do not ship this number until the bench lane reports its final value.
- **Target**: what we ask for. It is not a result.

Not included: medical use, body fat, posture, left-right differences, and storing photos.
<!-- codex-section:end id="spec.body-scan-accuracy#ctx.project-summary.001" -->

<!-- codex-section:begin id="spec.body-scan-accuracy#dec.outputs.001" -->
## Decision 1: what the scan reports

"Spread" is how much people of the same height differ (one standard deviation). A scan helps only if its error is smaller than that.

| Output | Decision | Spread at one height | Why |
|---|---|---:|---|
| **Arm span**, cm | **Add** | 4.8 cm | Largest spread, and a person can check it with a tape |
| **Inside-leg length**, cm | **Add** if the bench shows it beats height alone | 2.4 cm | The leg length a tape can check |
| **Hip-to-ankle length**, cm | **Add**, for the figure only | about 2.1 cm (Early) | What the figure's skeleton needs. A tape cannot check it well |
| Trunk length | Do not measure. Work it out from height and leg | 2.8% (Early) | Camera error was 3.0%, no better than average |
| Torso ÷ leg | Keep saving the raw ratio. Stop showing it once lengths exist | 5–6% | It is not a true body ratio (see Decision 5) |
| Thigh ÷ shin | **Drop** from every use | 2.4% | The error is bigger than the spread |
| Shoulder ÷ hip, upper arm ÷ forearm | **Drop** from the screen | — | No advice in the app reads them. Upper arm ÷ forearm is passed to the form check but not used |
| Shoulder width | Do not add | 1.5–1.6 cm | Photos barely beat height and weight: 1.0 against 1.1 cm ([Ballester 2018][ballester]) |

Spreads are Calculated from [ANSUR II][ansur] (4,082 men, 1,986 women), except thigh ÷ shin, which comes from
[bone scans of 66,730 people][ukb], and the two marked Early.
<!-- codex-section:end id="spec.body-scan-accuracy#dec.outputs.001" -->

<!-- codex-section:begin id="spec.body-scan-accuracy#dec.method.001" -->
## Decision 2: how to measure

1. **Start from typed height.** It is already in the profile. Ask for it without shoes. It sets the size of everything else.
2. **Take two rounds:** front, side, step away, step back, front, side. Each photo is a burst of about 10 frames.
3. **Undo tilt and distance** using gravity and the camera's own lens data, before comparing views.
4. **Find the points** with Apple's 2D body pose. Use the person outline for the crown, floor, fingertips and, in fitted clothes, the crotch.
5. **Correct each point's known offset.** Apple's shoulder point is well below the joint centre (Early). The offset is fixed for each view and
   is measured on the bench. More frames do not remove it.
6. **Set the scale** so that crown to floor equals typed height. If hair or a hat hides the crown, use nose to ankle: that share of height varies by
   only 0.7% between people (Calculated, assuming the nose tip is 4.5 cm below the eye).
7. **Arm span** is fingertip to fingertip with arms straight out. If fingertips are unclear, use the true wrist-to-wrist distance:
   `span = 11.4 + 1.19 × wrist span` cm. That step alone adds 1.5 cm of error (Calculated).
8. **Save the corrected length and its error.** Do not blend it before saving.
9. **When using it, blend it with the average** for that height:

```text
weight = spread² / (spread² + error²)
used   = average + weight × (measured − average)
range  = used ± 1.28 × error × √weight          (holds the truth about 8 times in 10)
```

| Average, both sexes mixed equally (H = height, cm) | Spread |
|---|---:|
| Arm span = 1.117 × H − 15.3 | 4.85 cm |
| Inside leg = 0.544 × H − 10.6 | 2.41 cm |

Do not guess sex from height. The app has no field for it, and does not need one here.

**Methods we are not using, and why**

| Method | Evidence | Decision |
|---|---|---|
| Apple 3D body pose | Without depth, Apple's header says it assumes a 1.8 m person. No published test of its limb lengths found | Compare on the bench only |
| ARKit body tracking | One default 1.71 m skeleton with one scale number (SDK header). Joint angles off by 18.8° on average ([Reimer 2022][reimer]) | No |
| Turning-around video | Published tests cover body fat and girths, not limb lengths ([Tinsley 2024][tinsley]) | No |
| Fitting a 3D body model | Good leg and arm results, but [SMPL][smpl] and its [BodyM][bodym-data] test data are non-commercial. [MHR][mhr] and [Anny][anny] have open licences | Later, only if the simple method misses its targets |
| Commercial scan apps | Accuracy claims mostly cover girths. We found no independent limb-length test good enough to rely on | No |
| Two calibrated iPhones (OpenCap style) | Repeat error for one thigh measurement is 1.2–1.3 cm ([Ye 2026][ye]) | Too much set-up for home |
<!-- codex-section:end id="spec.body-scan-accuracy#dec.method.001" -->

<!-- codex-section:begin id="spec.body-scan-accuracy#dec.lidar.001" -->
## Decision 3: Pro iPhones with LiDAR

Record depth when the phone has it. Use it to place each joint at its true distance and to check typed height. Do not promise a better result.

- Apple gives a measured height only when the LiDAR camera supplied depth. Otherwise the height is a fixed reference. Never mix the two.
- At 2–3 m, iPhone depth was typically off by 1.6 to 4.8 cm in [scans of ten rooms][depth]. People were not tested. That is too coarse to replace a typed height.
- In a LiDAR app test of 41 people, the app read arm length 0.7 cm long (SD 1.5) and height 0.6 cm tall (SD 2.1)
  against hand measurement ([Ondřejová 2026][ondrejova]). In a pilot of 22 people, only 16 thighs could be used, with a spread of about 1.4 cm ([study][polycam]).
- It is worth recording because a person is not flat to the camera. In the side view the near shoulder is closer than the hip, which
  inflates torso ÷ leg by about 4% at 3 m (Calculated, with assumed body offsets).
<!-- codex-section:end id="spec.body-scan-accuracy#dec.lidar.001" -->

<!-- codex-section:begin id="spec.body-scan-accuracy#dec.targets.001" -->
## Decision 4: how accurate it must be

All Targets. "Right side" means how often the scan correctly says above or below average for that height.

| Output | Error to pass (SD) | Right side | Share of the reading kept | Error that is no better than a guess |
|---|---:|---:|---:|---:|
| Arm span | 2.5 cm | 85% | 79% | 4.8 cm (75%) |
| Inside leg | 1.5 cm | 82% | 72% | 2.4 cm (75%) |
| Hip to ankle | 1.5 cm | 80% | 66% | 2.1 cm (75%) |

Also: average offset at most 1.0 cm for arm span and 0.5 cm for leg. Two scans on one day differ by an SD of at most 1.0 cm (leg) and 1.5 cm (arm span).
The 80% range holds the tape value for 70–90% of people. At most 15% of people get no result after one extra round.

**These look reachable, but are not proved.**

- Two phone photos plus age, height and weight: typical miss 1.1 cm for inside leg and 1.3 cm for arm length, against 1.7 and 1.6 cm without photos. 77 people
  with photos, 32 of them for the comparison, tight clothes, one Android phone, checked against a body scanner ([Ballester 2018][ballester]).
- Photo outlines plus height and weight: 1.5 cm leg, 1.0 cm arm ([BodyM 2022][bodym]).
- Early, Apple's 2D points: hip-to-ankle error 1.4 cm, whole arm chain 1.7 cm. This is a **best case**: calibrated cameras,
  each joint placed at its true distance, and the average offset removed using the same people.

**Thigh and shin fail, even in the best case.** Thigh bones differ by 1.0–1.1 cm at one height ([bone scans][ukb]). The Early thigh error is
3.0% against a spread of 3.1%, so it only ties with a guess. The figure thread's claim that a thigh cannot be measured usefully at home **holds**.
It does not extend to the whole leg or the arms.
<!-- codex-section:end id="spec.body-scan-accuracy#dec.targets.001" -->

<!-- codex-section:begin id="spec.body-scan-accuracy#dec.integration.001" -->
## Decision 5: changes for the integration lane

### A. Change now. No number to wait for

| Where | Today | Replace with | Reason |
|---|---|---|---|
| `body/scan/proportions.ts` `STRUCTURAL_CUTS`: long and short arms, 1.05 and 0.95 | Two arm notes | **Delete both cuts and notes** | The value is wrist span ÷ nose to ankle, which averages 0.93, not 1.0 (Calculated). "Short" starts above the average person. "Long" is about 4 spreads away |
| Same: long thigh 1.15, long shin 0.95 | Two thigh and shin notes | **Delete both** | Cannot be measured. By tape landmarks, 0.95 calls 31% of men and 58% of women long-shinned, and 1.15 finds almost nobody |
| Same: short torso 0.58, long torso 0.68 | Two torso notes | **Delete both** | Apple's shoulder point makes most people look short in the body. Early, front view: 16 of 17 fell below 0.58, and 5 of 17 would be told their legs are long |
| `structuralNotes()` and its card | Says "Your legs are long…" | **Remove.** Save and return an empty list while the type needs one | `body/copy.ts` promises never to call a proportion long, short or unusual |
| `ScanResult.tsx` empty state | "Your proportions sit in the middle ranges, so no build-specific form adjustments are expected" | **Delete the line** | We cannot know this |
| `ScanResult.tsx` rows | Shoulder ÷ hip, upper arm ÷ forearm | **Stop showing** | No use, and no evidence of accuracy |
| `ScanResult.tsx`, `BodyFlow.tsx` | "Medium" or "High" confidence | **Stop showing** | It scores how clearly a joint was seen, not how right the length is |

Keep sending the old fields when saving. The server requires them.

When the new estimator is on, show arm span and inside leg in place of the last two ratios. If it is not ready, keep those two rows and call them
"camera ratios, not tape measurements".

### B. Leave alone until the owner has seen the figure plan

[PR #357](https://github.com/Jones-Systems/lift/pull/357) proposes one squat-lean rule for the figure, recorded review and live analysis. Until that is decided:

| Number | Do now | When the single rule is approved |
|---|---|---|
| Reference torso ÷ leg, **0.56** | **Keep. Do not change it to 0.60** | Replace with lengths in cm from the body plan. **WAIT** |
| Reference thigh ÷ shin, 1.04 | Keep | Use the average split for everyone |
| Allowed extra lean, 10° | Keep | Set with the new rule |
| Live squat steps, +8°, +7°, −5° | Keep | Delete all three |
| `coreProportions()`, `nativeProportions()` | Keep | Return `null`, so that old scans stop changing feedback |
| "Your saved body proportions" lines in `pose/copy.ts` | Keep while true | Remove at the same time |

**Why 0.56 stays.** Textbook joint centres give 0.60 for men and 0.62 for women (de Leva), and marker data for the bench's 17 people gives 0.62. But Apple's points
give **0.55 from the front** for those same people (Early, 95% range 0.53–0.56). So 0.56 is about right for the points the app uses, by luck. Putting in 0.60 while scans still
read 0.55 would make ordinary people look long-legged. The reference and the scan must use the same points.

**Why the +8° step is wrong.** It starts below 0.58, so by the Early front-view numbers it goes to nearly everyone who scans. It reflects Apple's shoulder point,
not the person's build. Do not remove it alone: that would make the live limit 8° stricter overnight for the same people.

### C. If a cut is ever needed

Prefer no cut: let the effect grow smoothly with the measured length. If one is unavoidable, act only when the **whole 80% range** is past it.

| For | Low cut | High cut | Status |
|---|---|---|---|
| Arm span, cm | average for height − 2.4 | average for height + 2.4 | Ready once the scan reports corrected cm |
| Wrist span ÷ nose to ankle, Apple's points | 0.985 × a | 1.015 × a | **WAIT** for `a`. Early about 0.91, from a different arm pose |
| Torso ÷ leg, Apple's points | 0.97 × m | 1.03 × m | **WAIT** for `m`. Early 0.55 front. Side view not measured |
| Thigh ÷ shin | none | none | Final |

Each cut is half a spread from average. With arm-span error at 2.5 cm, about 11% of people would pass each one, and nearly all of them would truly be on that side
(Calculated).

**The bench lane must report**, for front, side and their average: the mean of `m` and `a` with ranges, the offset of each point, and the error left after
correction on people not used to set it.
<!-- codex-section:end id="spec.body-scan-accuracy#dec.integration.001" -->

<!-- codex-section:begin id="spec.body-scan-accuracy#dec.capture.001" -->
## Decision 6: how to take the photos

| Rule | Value | What it is worth |
|---|---|---|
| Distance | 3 m or more, 1× rear camera | A part 10 cm nearer looks 5% bigger at 2 m, 3.3% at 3 m, 2.5% at 4 m |
| Phone height and tilt | Hip height, level within 3°, and correct what is left | Each degree changes torso ÷ leg by 0.8% at 3 m |
| Frames | Burst of about 10 | Removes shake only |
| Rounds | 2, with a step away between. A third if the two differ by more than 3% | Total error 3.2% → 2.9% → 2.8% for 1, 2 and 3 rounds |
| Front pose | Arms straight out, palms forward, feet hip-width | Needed for arm span |
| Both poses | Upright, knees straight | A 5° lean toward the camera changes torso ÷ leg by about 1% |
| Clothing | Fitted, no shoes, hair flat or tied | Loose clothes hide the hip and crotch. In one study clothing changed agreement from good to poor–moderate ([Horsak 2024][horsak], abstract only) |
| No result | Any failed check, or rounds still over 4% apart after the third | Use the average for that height |

The first four effects are Calculated from geometry and assumed error sizes, not measured. More rounds help only a little because the fixed offset of each point
is the largest part. **Correcting the offset matters more than taking more photos.**

**Should we ask for tape measurements?** Height, yes. Arm span, as an optional check against a wall with a helper. Do not ask for inside leg or sitting height: home
inside-leg readings were off by 5.0 cm on average, and using them gave a 4.6 cm miss, against 1.1 with photos instead ([Ballester 2018][ballester]). We found no study of arm
span measured at home.
<!-- codex-section:end id="spec.body-scan-accuracy#dec.capture.001" -->

<!-- codex-section:begin id="spec.body-scan-accuracy#req.requirements.001" -->
## Requirements

1. Photos stay on the phone and in memory only. Consent, camera lease, release on background and account isolation do not get weaker.
2. Every length has an error and a source. A length without both is not used.
3. Error comes from the bench or from tests on people. It never comes from Apple's landmark score.
4. With no usable scan, every consumer gets the average for that height.
5. Old saved scans are never turned into lengths. They stay readable and can be deleted.
6. The app never calls a proportion long, short, unusual, good or bad.
7. The consent text names the new saved values, arm span, leg lengths and the height used, before the first one is saved.
<!-- codex-section:end id="spec.body-scan-accuracy#req.requirements.001" -->

<!-- codex-section:begin id="spec.body-scan-accuracy#ctx.consumers.001" -->
## Who uses the result

| Consumer | Now | After the test on people |
|---|---|---|
| **3D figure** | Arm span and hip-to-ankle as `{ cm, sd, source: 'measured' }`. The figure does the blending, once. Thigh and shin share the leg in the average split | Same, with tested errors |
| **Form check** | Nothing new | May feed the single squat rule. It may explain or loosen a limit, never tighten one |
| **Exercise advice** | Nothing | Explanation only, such as hip height in a deadlift. Never choose a style, stance or grip |

**How much it matters, honestly: a little.**

- **Squat.** A 1% change in torso ÷ leg moves expected lean by about 0.4°. Real differences in build are worth about 2–3° (Calculated). Lifters differ by about 8° at the bottom
  of a heavy squat (second-hand, read from a figure in [this study][gundersen]). Ankle movement tracked trunk angle, and limb ratios did not, in [11 men][fuglsang] (abstract only).
- **Deadlift.** Arms 1 cm longer raise the starting hips by about 1 cm (Calculated). In [47 new lifters][cholewa], proportions were at best weakly linked to which style was
  stronger (largest correlation 0.30).
- **Bench press.** Shoulder-width differences move each hand about 1 cm. No scan is needed.
- **Overhead press.** Arm length changes how high the bar finishes, not how to press.

The clearest value is a figure that looks like the person, and an explanation of why their lift looks as it does.
<!-- codex-section:end id="spec.body-scan-accuracy#ctx.consumers.001" -->

<!-- codex-section:begin id="spec.body-scan-accuracy#iface.saved-result.001" -->
## Interface Contracts

Add one optional block to `form.body-scan/v1`. Everything already there keeps its meaning.

```ts
lengths?: {
  method: 'height_scaled_pose_v1';
  heightCm: number;                       // the typed height used for scale
  armSpan?: Length; insideLeg?: Length; hipToAnkle?: Length;
  rounds: number; shotsPerView: number;   // the server refuses any name containing "frame" as a possible photo
  depth: 'none' | 'lidar';
  correction: { version: string; testedOn: 'public_data' | 'people_with_iphones' };
};
type Length = { cm: number; errorCm: number };   // corrected, not blended; errorCm is one standard deviation
```

- **Keep `method: 'projected_2d_v1'`.** Apps already installed refuse a saved scan with any other value, but ignore an optional field they do not know.
- **Server first.** The save schema is strict, so an app that sends `lengths` to an older server is refused. The app must be able to save without it.
- `ranges` stay raw camera ratios. Never write corrected values into them.
- Limits: arm span 100–260 cm, inside leg 40–130, hip to ankle 40–130, `errorCm` above 0 and up to 10, rounds 1–3.
- If height is edited later, the saved lengths no longer match. Ask for a new scan. Do not rescale silently.
<!-- codex-section:end id="spec.body-scan-accuracy#iface.saved-result.001" -->

<!-- codex-section:begin id="spec.body-scan-accuracy#ctx.claims.001" -->
## What we say

- **Say:** "Arm span: about 178 cm (175–181). Estimated from your photos and your height." "Not a tape measurement." "We couldn't get a clear result, so the
  figure uses the average for your height."
- **Before the test on people, also say:** "We haven't yet checked this against tape measurements."
- **After it passes:** "In our test of N people, the tape measurement was inside this range about 8 times in 10." Use the real numbers.
- **Never say:** accurate, precise, measured, bone length, medical, posture, a percentile, or that the scan improves safety or results.
- Show the range as large as the number. Do not show ratios, decimals of a centimetre or a confidence word.
<!-- codex-section:end id="spec.body-scan-accuracy#ctx.claims.001" -->

<!-- codex-section:begin id="spec.body-scan-accuracy#ac.acceptance.001" -->
## Acceptance

**To turn on the figure's use of the scan,** on public data with people kept out of tuning: hip-to-ankle and arm-span error beat the average for that height, results are reported
beside that baseline, and every change in section A of Decision 5 is in.

**To let it touch form feedback or claim any accuracy,** all Targets in Decision 4 pass in the test on people below, and the owner approves. A miss means the scan stays
figure-only or that length is dropped. Do not move a target after seeing the results.
<!-- codex-section:end id="spec.body-scan-accuracy#ac.acceptance.001" -->

<!-- codex-section:begin id="spec.body-scan-accuracy#ctx.test-plan.001" -->
## Test Plan: the smallest honest test on people

**Pilot, 8 people.** Three scans each. Fix the capture steps. Set nothing else from it, and leave these people out of the main test.

**Main test, 30 people:** 15 women and 15 men, spread over height, weight, skin tone and age. Freeze the method and corrections first.

| Step | Detail |
|---|---|
| Tape reference | One trained person measures height, arm span and inside leg twice, without seeing scan results. A second person repeats 10 people |
| Tools | Fixed height gauge, wall-mounted scale for span, rigid ruler for inside leg. No soft tape held by the participant |
| Phones | One standard iPhone and one Pro iPhone, both physical |
| Scans | Standard phone twice in fitted clothes, leaving the spot between. Pro phone once. Standard phone once in everyday clothes |
| Kept | A participant code, typed height, lengths, errors, joint points, phone model. **No photo or video is saved** |
| Compared with | The average for that height, and the tape |
| Reported | Offset, error, share inside the range, share with no result, clothing effect, phone effect. Totals only in this public repository |

**Why 30.** If the leg error is 1.5 cm, 30 people show a gain over height alone 94% of the time, and 81% if it is 2.0 cm. For arm span at 2.5 cm it is 99% (Calculated). With 16 people the leg
figure falls to 75%. Thirty people fix the error size only to about ±26%, and cannot show whether it is fair to each group. Say so.

**What the tape cannot check.** Hip-to-ankle length runs between points inside the body. Even a perfect inside leg leaves 1.6–1.9 cm of doubt about it (Calculated). Check that length on
marker data instead, and call it an estimate.

Recruiting, consent wording and any payment need the owner's decision. Nobody has been contacted.
<!-- codex-section:end id="spec.body-scan-accuracy#ctx.test-plan.001" -->

<!-- codex-section:begin id="spec.body-scan-accuracy#ctx.research-decision-basis.001" -->
## Research And Decision Basis

### Published error by method

| Method | People | Result | Read |
|---|---:|---|---|
| Two phone photos + age, height, weight ([Ballester 2018][ballester]) | 77 | Average miss: inside leg 1.1 cm, arm 1.3, shoulder width 1.0. Repeat error: 0.6, 0.9, 0.5 | Full |
| Outlines + height and weight ([BodyM 2022][bodym]) | 2,505 in the set | Average miss: leg 1.5 cm, arm 1.0, shoulder width 0.8. One view with no height or weight: leg 2.6 | Full |
| 2D pose from several cameras, walking to jumping ([Needham 2021][needham]) | 15 | Average distance from marker centres: hip and knee 3–6 cm, shoulder 2–3, ankle 1–5. Mostly a fixed offset | Table 1 |
| Two calibrated iPhones, two visits ([Ye 2026][ye]) | 23 with knee arthritis | One-visit error: thigh 1.2–1.3 cm, shin 1.2–1.3 | Full |
| Same, clothing and visits ([Horsak 2024][horsak]) | 20 | Moderate to excellent between visits, poor to moderate between clothes | Abstract only |
| LiDAR scan app against hand measurement ([Ondřejová 2026][ondrejova]) | 41 | App read long: arm by 0.7 cm (SD 1.5), height 0.6 (2.1), shoulder width 0.9 (1.0) | Full |
| LiDAR on a tablet ([pilot][polycam]) | 22 | Thigh 95% limits −2.5 to +2.9 cm, from 16 usable | Full |
| ARKit body tracking ([Reimer 2022][reimer]) | 10 | 18.8° ± 12.1° joint-angle error. Lengths not tested | Full |
| Apple's 2D points against markers (bench, Early) | 17 | Hip to ankle 1.4 cm, thigh 3.0%, torso ÷ leg 4.0%, after removing the average offset | Our data |

The Early row uses [COMFI][comfi] (CC BY 4.0), standing trials, two near-front cameras 2.7 m away. Its faces are anonymised, which may affect the nose point. It has no side view, no iPhone and no loose clothing.

### What Apple's tools say

- [2D body pose][pose2d]: 19 named points. No accuracy figure is published.
- [3D body pose][pose3d]: 17 joints, or none. The iOS 27.3 header says height is measured only with LiDAR depth, and is otherwise a 1.8 m reference.
- [Person outline][seg]: iOS 15 or later. The "accurate" setting is meant for stills.
- Apple's December 2026 [movement paper][apple-move] describes a better on-device 3D pose model. We found no public way for an app to use it in the iOS 27.3 SDK. It also reports that forward lean
  is hard to judge from one view.

### Licences

- [SMPL][smpl]: non-commercial. Not allowed here. The related STAR and SUPR models carry the same bar.
- [BodyM data][bodym-data]: CC BY-NC 4.0. Do not train a shipped model on it.
- [MHR][mhr] and [Anny][anny]: Apache-2.0. Allowed. No limb-length accuracy published that we found.
- [COMFI][comfi]: CC BY 4.0. Allowed with credit. Keep its images out of this repository.

### Inference, not fact

- Tape-survey thigh and torso figures spread more than bone does, because the hip landmark is hard to feel. We estimate the true torso ÷ leg spread at 5–6%, against 7–8% in the raw survey.
- Photos should beat height alone for leg and arm span on an iPhone. Published phone results and the Early run agree, but neither tested this app.

### Not known

- The app's real error on any person holding or propping an iPhone.
- Apple's point offsets from the side, in loose clothes, on larger bodies and across skin tones.
- Whether an outline finds the crotch reliably in ordinary gym shorts.
- How well adults measure their own arm span at home.
- Whether using build in form feedback helps anyone lift better.

### Also corrected during this work

- An earlier note to the other lanes suggested a reference of 0.60 or more. **Withdrawn**, for the reason in Decision 5.
- `pose/proportions.ts` and `pose/suggestions.ts` are used only by tests. If they are ever used, hand length is 0.11 of height, not 0.08, and nose to ankle is about 0.87, not 0.90 (Calculated).

[ansur]: https://www.openlab.psu.edu/ansur2/
[ukb]: https://doi.org/10.1093/bjrai/ubag014
[ballester]: https://proc.3dbody.tech/papers/2018/18132ballester.pdf
[bodym]: https://arxiv.org/abs/2210.05667
[bodym-data]: https://registry.opendata.aws/bodym/
[needham]: https://doi.org/10.1038/s41598-021-00212-x
[ye]: https://doi.org/10.1111/os.70431
[horsak]: https://doi.org/10.1016/j.jbiomech.2024.112281
[ondrejova]: https://doi.org/10.14311/CTJ.2026.56.06
[polycam]: https://doi.org/10.3390/sports12040092
[depth]: https://arxiv.org/abs/2611.30166
[reimer]: https://doi.org/10.3390/app12104806
[tinsley]: https://doi.org/10.3389/fmed.2024.1485450
[comfi]: https://doi.org/10.5281/zenodo.18163808
[smpl]: https://smpl.is.tue.mpg.de/modellicense.html
[mhr]: https://github.com/facebookresearch/MHR
[anny]: https://github.com/naver/anny
[fuglsang]: https://doi.org/10.1519/JSC.0000000000001872
[gundersen]: https://doi.org/10.3390/jfmk9020075
[cholewa]: https://www.jssm.org/tablejssm-18-448.xml/table004.xml
[pose2d]: https://developer.apple.com/documentation/vision/vndetecthumanbodyposerequest
[pose3d]: https://developer.apple.com/documentation/vision/identifying-3d-human-body-poses-in-images
[seg]: https://developer.apple.com/documentation/vision/vngeneratepersonsegmentationrequest
[apple-move]: https://www.apple.com/health/pdf/Evaluating_Movement_Health_Using_On-Device_Apple_Intelligence_DEC_2026.pdf
<!-- codex-section:end id="spec.body-scan-accuracy#ctx.research-decision-basis.001" -->

<!-- codex-section:begin id="spec.body-scan-accuracy#ctx.change-surface.001" -->
## Exact Change Surface And Ownership

| Lane | Owns | Needs from this spec |
|---|---|---|
| Bench | Point offsets, errors, the estimator, the WAIT numbers | Decisions 2, 4 and 5C |
| Capture | Rounds, bursts, gravity, lens data, depth, height entry | Decisions 3 and 6 |
| Integration | `body/scan/`, `ScanResult.tsx`, `BodyFlow.tsx`, the save schema and its tests | Decision 5A, saved shape, what we say |
| Figure body-fit | Blending, bone lengths, the single squat rule | Arm span and hip to ankle with their errors |

Order: section A can land at once. The server change lands before any app sends `lengths`. The figure uses the scan after the bench result. Form feedback waits for the test on people and
for the owner's decision on the squat rule.
<!-- codex-section:end id="spec.body-scan-accuracy#ctx.change-surface.001" -->

<!-- codex-section:begin id="spec.body-scan-accuracy#ctx.stop-recovery-delivery.001" -->
## Stop, Recovery, And Delivery Boundaries

- If neither length beats the average for that height on held-out public data, stop. Keep typed height and an optional taped arm span, and retire the scan.
- If only arm span passes, ship only arm span.
- If the test on people fails, turn the lengths off in the app. Saved values stay readable and unused.
- Never commit photos, videos, datasets, model weights or one person's results to this public repository.
<!-- codex-section:end id="spec.body-scan-accuracy#ctx.stop-recovery-delivery.001" -->
