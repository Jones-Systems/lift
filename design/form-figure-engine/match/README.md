# Does the figure lift like real athletes?

This folder scores the 3D figure against fit, competent lifters tracked in
46 openly licensed videos, in degrees. Use it to tune a lift, and to see
which limb is wrong, when, and which way it should move.

```sh
# from the repository root; plain Node 24, no install, about two seconds for all twelve lifts
node design/form-figure-engine/match/score.mjs                      # every lift: table, then what to change
node design/form-figure-engine/match/score.mjs back-squat --json    # everything, for a program
node design/form-figure-engine/match/score.mjs --file my-squat.json # a changed copy of an exercise file
node design/form-figure-engine/match/wreck.mjs                      # is the score itself still honest?
node --test design/form-figure-engine/match/match.test.mjs          # the short version of that
```

`lib.mjs` exports `score(exercise)` for a search that runs inside one process;
after the first call each one takes a fraction of the time.

## Read the table

- **error** is how far our limbs point from the athletes' limbs, over the whole
  rep, out and back. **spread** is the same measure between the athletes
  themselves: good lifters differ, so nothing can score 0.
- **over** is the error left once the spread is taken out, limb by limb. This is
  the number to bring down. Under 2 the score says "within the spread": stop,
  more tuning only copies one athlete's habits.
- **best** is what the average athlete scores itself. No figure can do much
  better.
- **held out** is one athlete per lift who is never tuned to. If the error falls
  and this rises, the change fits the clips and not the lift.
- Below the table: the error at each tenth of the rep, and the three limbs that
  matter most with the direction to move them. "Move the wrist 11° out" means
  the forearm should point 11° further out from the elbow.

Do not tune to the total alone. Look at the side-by-side picture as well.

## Beside real frames

```sh
# macOS with Google Chrome and ffmpeg. The scratch folder holds clips/<clip>.mp4, named as in build/clips.json.
ESBUILD=<esbuild package folder> node design/form-figure-engine/match/side.mjs <scratch> [lift ...]
```

Writes `<scratch>/side/<lift>.jpg`: six matched moments from two camera angles,
real frames above and our figure below through the same camera. Green is the
athlete, orange is where our limbs would point. **These pictures show real
people. Never commit them, the clips, or the frames.**

## How it works

1. Two pose models mark the joints ten times a second. A joint counts only
   where both agree. For two bench press clips the picture is turned first,
   because these models know people who stand far better than people who lie
   down. For be-b the second model still failed, so there the two looks are the
   same model with the picture straight and turned.
2. One camera is solved per clip and kept for the whole rep: angle, height,
   distance and lens. It is found from facts about people, not from our figure:
   left matches right, bones keep their length, hands keep their place on a bar,
   standing feet stay put, the body balances. Starting the solver from a badly
   bent figure moves the result by less than half a degree.
3. The rep is cut into even steps by how far the bar or body has travelled, with
   both ends pinned. A rep that is too shallow stays wrong.
   Lifters linger at the ends of a rep, so frames crowd there. The fit at each
   step allows for that: the 10% step used to show the body at 4%, and now shows
   it at 8 to 10%.
4. Our joints go through the same camera. Each limb is compared as a direction,
   with the athlete's own limb length, so build does not matter. A limb may be
   6% longer or shorter than solved, once per athlete and not per moment.
5. The tracker's steady habits, such as marking a knuckle a few millimetres off,
   were measured on pictures of our own figure and are allowed for.

## Can it be trusted?

- **A known pose comes back.** Our own figure, "filmed" by the same cameras with
  the same hidden joints and some noise, scores 2.3° to 4.6° against itself.
  That is the error of the measuring alone (`build/check.py`).
- **Damage is caught.** `wreck.mjs` flares or tucks the elbows, narrows the grip,
  tips the trunk, leans the forearms, and swings the elbows only in mid-rep, in
  all twelve lifts. Every change that turns a limb by 15° or more raises the
  score and is blamed on the right limb. It also spoils exercise files: a narrow
  grip, a trunk 15° too upright, half a squat, and a figure that stands still.
- **Clips had to earn their place.** Every one was looked at with the joints drawn
  on it. An athlete through whom a known pose came back more than about 7° wrong
  was dropped, as were cropped, seated, leaning or swinging lifters. So were four
  deadlifts with a rounded back, stiff legs, or a view from the front only, which
  hides whether the back is flat.

## What it cannot see

- Twist: whether a forearm or upper arm is rolled about its own length.
- Rounding of the back, the shape of the shoulder blades, skin, fingers and grip.
- Where the feet point, how fast the lift goes, and whether the figure balances.
- Lean toward or away from the camera is weak in lifts filmed mostly from the
  front (bench press).
- The hip of a body that is bent far over. On pictures of our own figure in the
  bottom of a row or a deadlift the pose models mark it 2 to 5 cm too far forward,
  so a back reads 3° to 6° too upright and a thigh as much too steep. The size
  differs by lift, so the score does not allow for it. In those lifts, run the
  models on pictures of our figure too and compare marks with marks before moving
  the trunk by a few degrees.
- The hand line is short and the neck is loose, so both are the noisiest numbers
  and count half.
- The shin in the overhead press and the legs in the push-up are seen from too few
  angles to say how much athletes differ there. The table shows `-`, and the
  measuring error of 4° stands in for the spread.

## Does it move as smoothly?

The score compares poses, not speed, so a body that lurches between two good poses still scores well. The audit checks
that: `body-jolt` in `figure3d/audit.ts`. Its limit comes from `build/jolt.py <scratch>`, which marks every frame of 19
clips and measures how sharply hips and heads change speed for how far and fast they go. Of 38 readings five are left out:
two from a clip whose camera is jerked, three of parts that hardly move. The other 33, from 16 athletes, run from 1.9 to
9.1. An even swing is 2, and the limit is 10.

## Clips

The clips are not in this repository, only numbers derived from them. "CC BY" is
YouTube's Creative Commons Attribution licence, as shown on the page of each
video in December 2026.

| Lift | Athlete | Clip | Licence | Seconds | Seen from |
| --- | --- | --- | --- | --- | --- |
| back-squat | sq-a | [Barbell back squat exercise demonstration](https://commons.wikimedia.org/wiki/File:Barbell_back_squat_exercise_demonstration.webm) | CC BY-SA 4.0 | 0.5 to 8.5 | front, to one side |
| back-squat | sq-b | [Tempo Back Squat](https://www.youtube.com/watch?v=KVN7_ENL3ko) | CC BY | 0 to 10 | front, to one side |
| back-squat | sq-c | [Squat - exercise demonstration video](https://commons.wikimedia.org/wiki/File:Squat_-_exercise_demonstration_video.webm) | CC BY 3.0 | 0 to 7 | back, to one side |
| back-squat | sq-d (held out) | [Back Squat](https://www.youtube.com/watch?v=w15R1ULoN7o) | CC BY | 5.3 to 14 | front, to one side |
| bench-press | be-a | [Barbell bench press exercise demonstration](https://commons.wikimedia.org/wiki/File:Barbell_bench_press_exercise_demonstration.webm) | CC BY-SA 4.0 | 0 to 8.5 | front |
| bench-press | be-b | [Bench press - exercise demonstration video](https://commons.wikimedia.org/wiki/File:Bench_press_-_exercise_demonstration_video.webm) | CC BY 3.0 | 0 to 7 | front, to one side |
| bench-press | be-c | [Chest Exercises -- Barbell Bench Press](https://www.youtube.com/watch?v=LGZgZtM9hWc) | CC BY | 2 to 7.7, 10.1 to 14.35 | front, to one side |
| bench-press | be-d (held out) | [Barbell Bench Press Tutorial & Tips To Improve Your Form! #benchpress #gym #tutorial](https://www.youtube.com/watch?v=xRGTlmi_Nbc) | CC BY | 29 to 40 | front, to one side |
| bent-over-row | ro-a | [Barbell Bent Over Rows - Anklam Athletics](https://www.youtube.com/watch?v=fv2PvU6Xzwk) | CC BY | 2.5 to 14 | front, to one side |
| bent-over-row | ro-b | [Barbell Bent Over Row](https://www.youtube.com/watch?v=dyLMJUOP3R4) | CC BY | 0 to 6.4 | side |
| bent-over-row | ro-c (held out) | [Bent-over row - exercise demonstration video](https://commons.wikimedia.org/wiki/File:Bent-over_row_-_exercise_demonstration_video.webm) | CC BY 3.0 | 0 to 5.1 | front, to one side |
| bent-over-row | ro-e | [Back Exercises - Overhand Barbell Row](https://www.youtube.com/watch?v=Jpzrbd1xdsw) | CC BY | 3 to 6.9 | front |
| biceps-curl | cu-a | [Bicep Curl Dumbbell](https://www.youtube.com/watch?v=P8MNX2ocp2U) | CC BY | 3 to 14 | front, to one side |
| biceps-curl | cu-b | [Dumbbell Supinating Biceps Curl](https://www.youtube.com/watch?v=TAKqmHpV01s) | CC BY | 0 to 8.5, 10.5 to 18 | front; side |
| biceps-curl | cu-c | [Supinating Dumbbell Curl](https://www.youtube.com/watch?v=DU7XCxi5yxY) | CC BY | 0 to 6 | front |
| biceps-curl | cu-d | [Dumbbell Curl](https://www.youtube.com/watch?v=cVw21BcUWEQ) | CC BY | 5.2 to 11, 13.5 to 18 | front; side |
| biceps-curl | cu-e (held out) | [bicep curl dumbells](https://www.youtube.com/watch?v=z9DX9248GtI) | CC BY | 1.5 to 11 | side |
| calf-raise | ca-a | [Calf Raise Standing](https://www.youtube.com/watch?v=oufRL_SB6Mk) | CC BY | 3 to 14 | back, to one side |
| calf-raise | ca-b | [Standing Dumbbell Calf Raise](https://www.youtube.com/watch?v=rh-_CfzNN-0) | CC BY | 5 to 9.3, 12.5 to 17, 18 to 23 | front; side; back |
| calf-raise | ca-c (held out) | [Standing Calf Raises](https://www.youtube.com/watch?v=y9zi1eIvn2E) | CC BY | 3 to 11 | side |
| deadlift | de-a | [Back Exercises - Barbell Deadlift](https://www.youtube.com/watch?v=GCcw_JvW6L8) | CC BY | 3.4 to 10.6, 10.8 to 14.1 | front; side |
| deadlift | de-g | [The Ultimate Checklist For Stronger Deadlifts](https://www.youtube.com/watch?v=kPpajwsCXA8); [Stop Deadlifting Like This Or Hurt Your Back](https://www.youtube.com/watch?v=g1GtjDbgsS8) (its correct reps only) | CC BY | 24 to 30.6; 12.6 to 17.9 | front, to one side |
| deadlift | de-h (held out) | [Barbell Conventional Deadlift](https://www.youtube.com/watch?v=AVKGsDXThBw) | CC BY | 0.2 to 21 | front, to one side |
| lateral-raise | la-a | [Shoulder Lateral Raise](https://www.youtube.com/watch?v=mkFGCWTYK4E) | CC BY | 3 to 14 | front, to one side |
| lateral-raise | la-f | [Dumbbell Lateral Raise for Strong Shoulders](https://www.youtube.com/watch?v=bGcrurcvkpk) | CC BY | 3.5 to 12.6, 14 to 24 | front, to one side; front |
| lateral-raise | la-e (held out) | [Dumbbell Lateral Raise](https://www.youtube.com/watch?v=np1436bHzPY) | CC BY | 5.2 to 10, 13.45 to 17.5 | front; side |
| overhead-press | oh-b | [Standing Barbell Shoulder Press](https://www.youtube.com/watch?v=klpIrnyRd3Y) | CC BY | 0 to 10 | front, to one side |
| overhead-press | oh-c | [Shoulder press - exercise demonstration video](https://commons.wikimedia.org/wiki/File:Shoulder_press_-_exercise_demonstration_video.webm) | CC BY 3.0 | 0 to 6.9 | back, to one side |
| overhead-press | oh-e (held out) | [70 kg/ 155lbs Shoulder Press (WITHOUT CREATINE) / Beltless Military Press(Bodyweight)](https://www.youtube.com/watch?v=eli_SB1QuPA) | CC BY | 5 to 18.5 | back, to one side |
| overhead-press | oh-f | [Barbell Standing Overhead Press](https://www.youtube.com/watch?v=YYTEVdzARVw) | CC BY | 1.5 to 25 | front, to one side |
| pull-up | pu-a | [Esercizio - Strict Pull-Up](https://www.youtube.com/watch?v=Pxcpt6Q4xq8) | CC BY | 0 to 9.1 | front |
| pull-up | pu-b | [Pull-ups - exercise demonstration video](https://commons.wikimedia.org/wiki/File:Pull-ups_-_exercise_demonstration_video.webm) | CC BY 3.0 | 0.1 to 6 | back, to one side |
| pull-up | pu-c (held out) | [Wide Grip Pull ups](https://www.youtube.com/watch?v=r5k1vrqzhNc) | CC BY | 12 to 17.5, 18 to 30 | front; back |
| pull-up | pu-d | [Team of Warriors - Strict Pull-ups](https://www.youtube.com/watch?v=UBFCv9lsESw) | CC BY | 0 to 11 | back, to one side |
| pull-up | pu-e | [Strict Pull Up](https://www.youtube.com/watch?v=IOFhrI-DZ00) | CC BY | 0 to 10.6 | front, to one side |
| push-up | ps-a | [The Perfect Push Up](https://www.youtube.com/watch?v=R1q-_wqz4sA) | CC BY | 0 to 13, 16.2 to 25.4 | side; front |
| push-up | ps-b (held out) | [How to Do Push-ups](https://www.youtube.com/watch?v=98J9aiV69p8) | CC BY | 9 to 16.6 | side |
| push-up | ps-d | [Push Up Correct Form: Gym Shorts](https://www.youtube.com/watch?v=3nnzOvAAbP8) | CC BY | 10.5 to 17.8, 18.15 to 22.9 | front; side |
| reverse-lunge | lu-c (held out) | [Dumbbell Reverse Lunge](https://www.youtube.com/watch?v=vM1TR-J6xQs) | CC BY | 3.9 to 6.8, 6.6 to 9.3 | front, to one side |
| reverse-lunge | lu-d | [Reverse Dumbbell Lunge](https://www.youtube.com/watch?v=7KqJLusQSvQ) | CC BY | 5 to 9.6, 12 to 17.5, 19.4 to 25 | front; side; back |
| reverse-lunge | lu-e | [Dumbbell Reverse Lunge](https://www.youtube.com/watch?v=Xd0jXnqLDEQ) | CC BY | 42 to 46.5, 25.5 to 30 | side |
| romanian-deadlift | rd-a | [Barbell Romanian Deadlift (RDL)](https://www.youtube.com/watch?v=cVTsBHjo4io) | CC BY | 0 to 11 | side |
| romanian-deadlift | rd-b | [Barbell Romanian Deadlifts - Anklam Athletics](https://www.youtube.com/watch?v=iwNp_EwUxdg) | CC BY | 0 to 13 | side |
| romanian-deadlift | rd-d (held out) | [Barbell RDL / Execution Series / PhysiqueDevelopment.com](https://www.youtube.com/watch?v=2IDgXIPxB2o) | CC BY | 18 to 33 | side |
| romanian-deadlift | rd-e | [Barbell Romanian Deadlift](https://www.youtube.com/watch?v=jy9_Awbzwtg) | CC BY | 0 to 12 | front, to one side |

## Add or replace a clip

```sh
python3.12 -m venv <scratch>/venv && <scratch>/venv/bin/pip install -r design/form-figure-engine/match/build/requirements.txt
<scratch>/venv/bin/python design/form-figure-engine/match/build/track.py <scratch>                    # mark joints
<scratch>/venv/bin/python design/form-figure-engine/match/build/reference.py <scratch> [lift ...]     # write reference/
<scratch>/venv/bin/python design/form-figure-engine/match/build/check.py <scratch> <folder> [lift ...] # known pose
node design/form-figure-engine/match/score.mjs --against <folder>
```

List the clip in `build/clips.json` first: the part to use, and roughly where its
camera stood (`yaw` 0 faces the lifter, 90 sees their left side). `<scratch>/models`
needs `rtmw-l-384.onnx` ([RTMW-ONNX](https://huggingface.co/bukuroo/RTMW-ONNX)), and
`dw-ll_ucoco_384.onnx` and `yolox_l.onnx`
([DWPose](https://huggingface.co/yzd-v/DWPose)). Code and weights are published
under Apache-2.0. Some of the pictures they were trained on are for research use
only, so check that before shipping a model; this folder ships none.

Run `build/guess.mjs` if the joints in `lib.mjs` change, and `build/marks.py` if
the pose models do. Use only openly licensed clips, and look at the joints drawn
on the frames before trusting any of them.
