# 3D figure engine

One body, many exercises. The app loads one anatomical model
(`assets/figure/`, 2 MB) and each exercise is a JSON file of about 1–3 KB with
movement patterns, contacts and timing. No video or images are generated.

```text
exercises/*.json -> parseExercise -> compileTrack -> MotionPlayer -> any number of views
                     refuses bad     solves the       one clock,      each draws the
                     files           whole rep once   one pose        same pose
```

| File | Owns |
| --- | --- |
| `body.ts` | Joint centres and skin outline measured from the model |
| `exercise.ts` | The file format, its limits and its validation |
| `motion.ts`, `solve.ts` | Turning a file into poses. Feet, hands and bar are fixed contacts; joint angles follow from them |
| `track.ts` | The solved rep, about 30 poses a second, blended between |
| `player.ts` | The only clock: play, pause, seek, speed, change of exercise, suspend |
| `audit.ts` | Slipping feet or hands, stretched joints, floor contact, balance, weights that go into the body, arms that a lifter would not hold a weight with, jolts of the body, sudden turns, target angles |

## Rules that keep it stable

- Views never own time. They read `player.frame`, so front and side cannot drift apart.
- Call `advance` once per display frame, then draw every view from that frame.
- A frame longer than 100 ms is treated as a stall: the rep pauses rather than jumps.
- Changing exercise fades out, swaps while nothing is visible, and fades in. Draw with `frame.opacity`. Poses of two exercises are never blended.
- Call `suspend` when the screen is hidden.
- A bad exercise file is refused and the current one keeps playing.
- The engine has no imports outside this folder. A test enforces that.

## How an arm carries a weight

A file fixes the hands and the bar. These rules in `solve.ts` and `motion.ts` place the rest of the arm, so a new lift gets
them without tuning.

- **The forearm stands in the upright plane through the bar.** A bar can be squeezed from side to side but not held forward or
  back, so a lifter's elbow stays straight above or below the hand. This holds for a bar in the hands and a fixed bar. The
  floor grips a hand, so there the elbow stays about 12 degrees behind the wrist, as in the filmed push-ups. `elbows` only
  says which side the elbow goes to, and where it points while the arm is straight. It decides alone for a bar on the back
  and for dumbbells at the sides.
- **In a pull the elbow may trail the bar.** The biceps can hold the weight there, and tracked lifters keep the elbow a few
  centimetres behind the bar in rows and pull-ups. `hands.trail` sets how far, in metres. Without it, a bar that ends at the
  belly forces the elbows out sideways. The audit still limits how far the forearm tips.
- **A bar is held in one of two places.** One pushed to `lockout` rests on the palm with the wrist bent back 32 degrees,
  which puts it over the forearm bones, 6 to 13 mm behind their middle. It slants across the palm, from the web of the
  thumb to the heel, so the knuckles point about ten degrees inward, as pressing athletes hold it. Any other bar lies in
  the crease where the fingers meet the palm, 78 mm from the wrist, with a straight wrist. Two centimetres further out it
  is past the knuckles, and the fingers can only hook it. `pose.wrist` replaces either angle, and bends a free hand that
  holds a dumbbell. Both deadlifts use 15 degrees, where the bar hangs in line with the forearm, as in tracked lifters.
- **A hand closes until it touches.** Every finger turns at its knuckle until some of its flesh meets the bar, then what
  is left turns at the next joint, and the last. So fingers of different length each fit, and a thicker handle opens the
  hand by itself. The thumb goes round the other way. Its first bone lies as close to the palm as the bar lets it, and
  turns with the slant of the bar; the other two curl together until they lie across the index finger. `closeHand`
  solves this from the thickness of the flesh, which `body.ts` lists as `PAD`, `BACK` and `THUMB_PAD`, and `solve.ts` as
  `BALL`. `createGrasp` does it once per clip, for nine slants of the bar across the palm, and each pose only blends
  between the two nearest. After a change to the hand of the skin mesh, or to where a bar sits, run the tests. In every
  lift they measure the skin of the hand against the bar: how deep it goes in, how far round each finger gets, and how
  much daylight is left between hand and bar from twelve sides.
- **A hanging bar stays against the legs**, up to 16 cm behind the shoulders of a lifter who leans over it. It touches the
  skin of the shins, kneecaps and thighs (`LEG_OUTLINE` in `motion.ts`) and does not go in. In a row it passes in front of
  the thighs the same way.
- **Between two hangs the bar goes nearly straight, and the knees make way.** `straightPath` first finds where the bar would
  lie at each height if it followed the legs over the kneecap, then stretches one line tight in front of that. The hips
  balance the bar and move three times as far as it does, so a bar that slid off the kneecap once threw the whole body of
  the deadlift. The bar stays within 1.5 cm of the skin. If it hangs further off, change the knees in the file.
- **A hand on the floor lies flat.** The heel of the hand is thicker than the fingers, so the wrist stands higher than the
  knuckles. With straight arms the wrists are within 3 cm of straight below the shoulders.
- **A hanging body hangs straight below its hands**, by its centre of mass.
- **Dumbbells at the sides hang plumb**, in line with the forearm. The wrist is bent back 15 degrees and the elbow 5 unless
  `pose.wrist` and `pose.elbow` say otherwise.
- **A body up on its toes balances over the balls of the feet.** With `"over": "balance"` the hips move forward as the heels rise.
  The shift is spread over the first 30 degrees, so the body goes forward and up in one push.
- **A body on one leg stands over that leg.** `feet.rear.shift` moves the hips over the front foot of a lunge. With
  `"over": "balance"` it also leans forward to stay over that foot until the rear foot lands. From there `feet.rear.weight`
  says how much of the way the weight has gone to the rear foot. A step takes time while the load hardly moves, so the path
  of the stepping foot counts toward the pace of the rep (`STEP_PACE` in `motion.ts`), and its toes hang while it is in the
  air. A test keeps the weight within 2.5 cm of whatever carries it, all the way down and up.
- **The point of the elbow is a corner.** The helper bone `elbH` moves outward as the elbow bends.
- **The deltoid swings half-way with the arm but hardly twists with it.** The helper bone `shoH` takes half the swing of the
  upper arm and a fifth of its twist, and hinges on the shoulder blade. An arm under a bar on the back twists by about 100
  degrees, and a deltoid that took half of that bulged like a cap.
- **Skin may not stretch more than three times.** A test poses the skin of the neck, shoulders, chest and upper back through
  every lift. Only the hollow of the armpit, which is folded shut at rest, may open further.
- **An upper arm has no corner in it.** A test follows 32 lines down the arms through every lift. None may turn more than
  22 degrees within two centimetres beyond what it does at rest.

The audit checks these through the whole rep, not only at the end:

| Code | Fails when |
| --- | --- |
| `load-line` | A forearm bent more than 50 degrees tips over 10 degrees forward or back of the load, or of its 12 degree lean on the floor |
| `press-wrist` | The wrist bends back less than 20 or more than 50 degrees under a pressed bar |
| `hang` | The centre of mass is over 4 cm from under the bar |
| `one-leg` | The centre of mass is over 6 cm to the side of the front foot while the rear foot is in the air (a warning) |
| `rotation` | The upper arm is turned out or in past 1.5 standard deviations above the passive mean of [Vairo and others, 2012](https://doi.org/10.1186/1758-2555-4-33) |
| `twist` | The forearm is turned past its full range, from [Soucie and others, 2011](https://archive.cdc.gov/www_cdc_gov/ncbddd/jointrom/index.html), plus ten degrees |
| `elbow-jolt` | The elbow changes speed by more than 12 m/s² against the trunk |
| `body-jolt` | The hips, head or bar change speed too sharply for how far and fast they go: over 10 on a scale where an even swing is 2. Tracked athletes score 2 to 9 |
| `wrist-side` | The wrist bends over 10 degrees sideways of its place on the bar: straight, or 8 degrees toward the thumb under a pressed bar |
| `head` | A bar touches the skin of the head or neck, seen from the side |
| `skin` | A bar or dumbbell goes more than 5 mm into a thigh, or 10 mm into the front of the trunk. A bar on the back is not checked |
| `head-rest` | On a bench, the back of the head is more than 12 mm off the pad or into it |

The limits for `load-line`, `press-wrist`, `hang`, `one-leg` and `elbow-jolt` are Form's own estimates.

## Head and neck

`neck` tilts the whole neck and the face with it. `chin` draws the head straight back with the face level, by up to 25
degrees, which is how a lifter lets a bar pass the face.

## Add an exercise

Add `exercises/<id>.json`, list it in `exercises/index.ts`, and run
`node --test src/features/shared/figure3d/tests/engine.test.cjs` from
`apps/form`. The tests audit every file in the catalog.

A target with basis `estimate` is Form's own estimate, not a published range.
Bench press, pull-up, biceps curl, lateral raise, calf raise and deadlift use
estimates today. A passing audit shows that a movement is geometrically
possible and matches its stated targets. It is not a clinical or coaching review.

## Status

No app screen uses this yet. The only renderer is the WebGL2 study in
`design/form-figure-engine/`. The native renderer is still to be built.
