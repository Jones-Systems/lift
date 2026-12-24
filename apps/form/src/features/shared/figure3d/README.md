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
| `audit.ts` | Slipping feet or hands, stretched joints, floor contact, balance, elbows and wrists out of line with a held bar, a press locked out away from the shoulders, sudden turns, target angles |

## Rules that keep it stable

- Views never own time. They read `player.frame`, so front and side cannot drift apart.
- Call `advance` once per display frame, then draw every view from that frame.
- A frame longer than 100 ms is treated as a stall: the rep pauses rather than jumps.
- Changing exercise fades out, swaps while nothing is visible, and fades in. Draw with `frame.opacity`. Poses of two exercises are never blended.
- Call `suspend` when the screen is hidden.
- A bad exercise file is refused and the current one keeps playing.
- The engine has no imports outside this folder. A test enforces that.

## Joint rules

These come from photos of real lifters at each stage of a lift.
`design/form-figure-engine/REFERENCES.md` has the links. A test holds each one.

- A hanging body stays under the bar: its centre of mass is solved to sit below the hands.
- Forearms stay within 18 degrees of upright under a bar, and a wrist holding a bar never bends more than 6 degrees sideways.
- Arms hang close to straight down before a row. `hands.behind` sets how far a hanging bar may be drawn back.
- A deadlift starts with the hips well above the knees and the shoulders just in front of the bar.
- A press locks out over both the shoulders and the middle of the foot.
- Dumbbells start beside the legs, and a lateral raise ends with level handles at shoulder height.
- A calf raise carries the weight over the balls of the feet.
- In a reverse lunge the back foot is planted before the drop.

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
