# What the live guidance should ask for

**No new instruction to the person earned its place.** More lamps, a plain wall, more distance and straighter arms all missed the
bar. What helps is the camera: **set the exposure for the person instead of the room.** On the darkest drawn skin that cut visits
with no result from 16 to 4 of 80. But it **did not pass** our rule. When the camera misjudged a light-skinned person by one stop,
it lost 2 readings of 45, and arm error rose for some groups.

Brightening **only after a photo fails** kept most of the gain (16 to 5) and lost no readings. We thought of it after seeing these
results, so it still has to be confirmed on new people before anything is built.

| Idea | Result | Verdict |
|---|---|---|
| Exposure set for the person, always | Darkest tone: 16 → 4 of 80 visits fail | Fails the harm check |
| The same, only after a weak photo | 16 → 5 of 80, no reading lost, overall error no worse | Promising, not confirmed |
| Every light on, lamp beside the phone | 45 → 30 failed photos, but 2 of 12 good ones lost | No |
| Plain, light wall | 45 → 31 failed photos, 1 of 12 good ones lost | No |
| 3.2 m instead of 2.6 m | Arm −0.26 cm, leg +0.23 cm for long legs | No. Keep asking for 3 m |
| Arms perfectly in line | At best −0.16 cm | No |
| More photos of the same pose | With noise added, 37 of 38 weak photos stayed weak | Unlikely to help. Movement between frames not tested |

Everything here is drawn people, apart from the arm angles measured in COMFI recordings. Nobody was photographed.

## Why a photo is refused

Counts are single front photos read the way the app reads them, with the shadow lift. "No nose" also covers photos
where other points went weak at the same time.

| People | Tone | Photos | No nose | Other weak point | Arms out of place | Phone not level |
|---|---|---:|---:|---:|---:|---:|
| Natural mix | 1–5 | 190 | 0 | 0 | 9 | 6 |
| Natural mix | 6–7 | 60 | 6 | 2 | 2 | 0 |
| Stress grid | 4 | 1,296 | 5 | 1 | 55 | 0 |
| Stress repeats | 1–3 | 648 | 0 | 0 | 27 | 0 |
| Stress repeats | 5 | 216 | 5 | 0 | 12 | 0 |
| Stress repeats | 6 | 216 | 26 | 0 | 10 | 0 |
| Stress repeats | 7 | 216 | 43 | 2 | 8 | 0 |

- **On dark skin the missing point is almost always the nose**, not a wrist. Without a nose the app can't find the person's
  height in the photo, so it can't crop to them, and wrists and elbows go weak too.
- **The app then says the wrong thing.** It treats a missing nose as "Show head to feet". "More light" only appears when
  every point was found but scored low. Someone standing correctly can't act on "Show head to feet".
- **Arms and level are already handled.** The live guide waits until both pass, so in the app these photos mostly become a
  longer wait. Only the timer and the manual shutter let them through.
- **Trying again doesn't fix a missing nose.** On tone 7, when one stand failed on weak points the other stand failed 67% of
  the time, against 21% by chance. Arm failures never repeated (0 of 8).

### The drawings overstate the gap

The bench picks hair colour without looking at skin colour, so three in five of the darkest-skinned people get light brown,
blond or grey hair. Their failure rate is much higher.

| Tone 7, two stands | No arm reading |
|---|---:|
| Black or dark brown hair | 4 of 45 (9%) |
| Light brown, blond or grey hair | 14 of 63 (22%) |
| Tone 4, any hair | 0 of 108 |

Redrawing 38 failed photos of light-haired people with black hair fixed 22 of them. So the real gap is probably nearer 9% than
17%, but it does not go away. Grey hair with dark skin is common in older people, so the light-hair result still matters.

## Light, wall and exposure

We took all 45 tone-7 photos that failed on weak points, plus 12 that worked, and changed one thing in each. These have no noise.

| Change | Still failing, of 45 | Good photos lost, of 12 |
|---|---:|---:|
| Exposure up 2 stops | **10** | 0 |
| Exposure up 1 stop | 17 | not tried |
| Only the person 4 × brighter | 17 | 0 |
| Every light on, lamp beside the phone | 30 | 2 |
| Plain light wall, nothing behind | 31 | 1 |

- **"More light" does little because the camera cancels it.** Automatic exposure darkens the photo again when the room gets
  brighter. The bench can't show one real benefit of a brighter room, which is less noise.
- **Why this differs from the +2 EV test we ruled out.** That test brightened the finished crop, so it skipped every photo where
  the person had not been framed. Those are the photos with no nose, which are most of the failures.
- **Local contrast was not tested.** The existing shadow lift is already a form of it.

## The recipe as a whole

Nothing else was worth combining, so the recipe is today's instructions plus exposure set for the person. It brightens by up to
2 stops until skin is mid-grey, and never darkens. We gave the meter a random error of half a stop. Both sides of every
comparison have noise, and brightening is charged twice: as gain that multiplies the noise, and as a longer shutter that
smears. Intervals are paired 95% ranges over people or scenes.

| No arm reading | Today | Always | Only after a weak photo |
|---|---:|---:|---:|
| Stress grid, tone 7, two stands (80 people) | 16 | 4, −15.0 points [−22.5, −7.5] | 5, −13.8 points [−21.3, −7.5] |
| Natural mix, tones 6–7, one stand (59) | 9 | 5, −6.8 points [−13.6, −1.7] | 5 |
| Natural mix, everyone, one stand (250) | 27 | 24, −1.2 points [−3.1, +0.4] | 23, −1.6 points [−3.3, −0.4] |
| Dim room, tone 7, one stand (24) | 9 | 7, −8.3 points [−25.0, +8.3] | 6, −12.5 points [−25.0, 0.0] |
| Meter one stop too bright, tones 1–3, bright walls (45) | 1 | **3** | 1 |

| Bias / RMS / 90th-percentile miss, cm | Today | Always | Only after a weak photo |
|---|---:|---:|---:|
| Natural mix, arm span | −0.24 / 3.09 / 5.38 | −0.23 / 3.08 / 5.38 | −0.21 / 3.11 / 5.38 |
| Natural mix, hip to ankle | +0.26 / 1.81 / 2.89 | +0.17 / 1.84 / 2.99 | +0.26 / 1.80 / 2.89 |
| Grid tone 7, arm span | +0.55 / 4.29 / 6.86 | +0.74 / 4.20 / 6.30 | +0.63 / 4.15 / 6.45 |
| Grid tone 7, hip to ankle | +0.43 / 2.59 / 3.94 | +0.24 / 2.58 / 3.56 | +0.49 / 2.47 / 3.67 |
| 80% range holds the truth, natural mix, arm / leg | 83% / 82% | 84% / 83% | 83% / 83% |

Against the rule written before these photos were read:

| Check | Always |
|---|---|
| A third fewer failures, on the grid and on natural tones 6–7 | Pass |
| No group clearly worse | **Fail**, narrowly: arm error for people up to 155 cm rose 0.10 cm [0.01, 0.42], on 11 people |
| Ranges hold 75–88% on the natural mix | Pass |
| Rescued readings as good as others | Pass on the grid: 12 rescued, arm RMS 3.53 cm against 4.32 |
| A wrong meter does no harm to lighter skin | **Fail**: 2 extra failures where 1 was allowed. Arm error rose 0.49 cm [0.07, 1.00] for BMI under 30 and 0.30 cm [0.04, 0.61] for long spans |

- **Only brightening after a failure** leaves anyone who already gets a good photo untouched, so nothing changed in the wrong-meter test.
  On the grid it rescued 11 people with an arm RMS of 3.57 cm, against 4.24 for the rest. In the natural mix it rescued only 4
  (4.10 cm), too few to judge. One warning: on the grid, arm error for people up to 155 cm rose 0.14 cm [0.00, 0.39].
- **The gap shrinks but stays.** With dark hair, tone-7 failures on weak points went from 6 of 72 photos to none. With light
  hair they went from 34 to 13 of 88.
- **The cost to the person** would be nothing when the first photo works. Otherwise it is one more burst of about a second, while
  they are still standing there. A second full stand asks more of them, and when one stand
  fails on weak points the other usually does too. Neither was timed.
- **The phone has the control.** iOS can [raise the exposure target](https://developer.apple.com/documentation/avfoundation/avcapturedevice/setexposuretargetbias(_:completionhandler:)).
  It also [adjusts exposure for faces by default](https://developer.apple.com/documentation/avfoundation/avcapturedevice/automaticallyadjustsfacedrivenautoexposureenabled),
  which the bench does not imitate. If it finds dark faces at 3 m, real phones may already have part of this gain.

## Distance

| Two stands, 108 people | Arm RMS | Change from 2.6 m | Leg RMS | Change from 2.6 m | No result |
|---|---:|---:|---:|---:|---:|
| 2.05 m | 4.05 | +0.18 [−0.08, +0.41] | 2.63 | +0.11 [0.00, +0.21] | 3 |
| 2.6 m | 3.96 | | 2.51 | | 0 |
| 3.2 m | 3.70 | −0.26 [−0.46, −0.06] | 2.53 | +0.02 [−0.05, +0.09] | 0 |

- **It is not a winner by our rule.** The arm gain is under 0.3 cm overall and 0.43 cm for tall people, where the bar was 0.5.
  The leg reading also got worse for long-legged people, by 0.23 cm [0.09, 0.39].
- **Keep the 3 m that the app already asks for.** Nothing here supports asking for more, or for refusing someone at 2.5 m.
- **It isn't about pixels.** Further away means fewer pixels, and the reading got better. Moving the camera around the same
  measured points, from 2.05 to 3.2 m, gives −0.15 cm [−0.25, −0.03] of the −0.35 total. That part is perspective. The rest is
  Vision placing the arms better.
- **Room around the hands explains most of that.** Up close, the square crop is wider than the photo. Error in the arm points
  varied by 0.9% when the crop fitted, and by 1.5% when it was more than a fifth too wide.
- **A target for a small room: one and a half times your height** (1.39 × for a 24 mm lens, 1.50 × for 26 mm). That is 2.4 m
  for someone 160 cm tall and 2.9 m for someone 190 cm. People whose crop already fitted at 2.6 m gained nothing in arm
  placement by going further back.
- **4 m adds almost nothing.** Perspective alone gives −0.04 cm at 4 m against 2.6 m on the grid. Vision was not tested there.

## Phone height and tilt

These move the phone around measured points, so Vision's own reaction to the view is not included. 643 people, two stands.

| Change from 2.6 m, hip height, level | Arm RMS | Leg RMS | Arm readings lost |
|---|---:|---:|---:|
| 20 cm above or below hip height | −0.01 to +0.03 | −0.01 to +0.01 | 4 or fewer |
| 40 cm below | +0.10 [0.04, 0.16] | +0.01 | 77 |
| 40 cm above | +0.03 [−0.02, 0.09] | −0.01 | 0 |
| Tilted 2.9° and measured correctly | −0.01 to +0.01 | 0.00 | 1 or fewer |
| Level sensor wrong by 1° | −0.10 or +0.20 | +0.04 or −0.03 | 3 or fewer |

Today's limits are fine. Hip height within about 20 cm is close enough, and a phone on the floor is not. Tilt is already undone
as long as the level sensor is right.

## Arms

- **Perfect arms would not be enough.** Laying every arm exactly in line with the camera's view cuts arm RMS by 0.16 cm [0.07, 0.26].
  Getting halfway there cuts it by 0.08 cm [0.01, 0.15]. Both miss the 0.3 cm bar, so no photos were spent on it.
- **Sloppy arms do cost.** Twice the bench's forward or backward sweep adds 0.65 cm [0.40, 0.90]. The present instruction
  (arms straight out, palms forward) is worth keeping.
- **The bench's assumption looks fair.** In COMFI's arms-out moments, 15 people's whole arms were swept by 8.1° (one standard
  deviation), against 7.6° in the drawings. Their elbows sat 13° behind and their forearms 15° in front, which the drawings do not
  copy. Those frames were picked for straight arms, and people were working, not being scanned.
- **The app can only half tell.** The left-right difference in arm length tracks which arm is further forward (correlation 0.86),
  but finds a 10° sweep with an AUC of only 0.77. Arms both swept forward look the same as short arms.
- **A wall was not tried again.** The most it could add is the 0.16 cm above, and it failed on new people before.

## The bench's noise did nothing

`vision.swift` was meant to add camera noise. Four times the noise gave the same reading in 54 of 57 photos, and a new noise
seed gave the same reading in 44 of 45. So **every drawn photo in the earlier reports is free of noise**. The old key is unchanged
so those numbers can still be reproduced. A new one, `grain`, adds noise that reaches the picture.

**The published errors were not too good because of it.** We re-read 168 natural-mix people with ordinary noise and blur:

| Same people, one stand | No noise | Ordinary noise | Change |
|---|---:|---:|---:|
| Arm RMS, cm | 3.06 | 3.00 | −0.01 [−0.06, +0.04] |
| Leg RMS, cm | 1.74 | 1.77 | −0.02 [−0.05, +0.01] |
| No result | 19 of 168 | 19 of 168 | 0 [−1.8, +1.8] points |

The change uses people measured both times, so it is not the difference between the two columns. This sample has extra
dark-skinned people. Weighted back to the natural mix, 27 of 250 get no result with noise, against 25 without.

**A dim room is worse.** For 24 tone-7 people, one stand each, failures rose from 4 to 9 (+20.8 points [+4.2, +37.5]). Arm RMS went
from 3.96 to 4.85 cm, which 15 people measured both times can't settle.

**Where the levels come from.** [Brooks et al., CVPR 2019](https://arxiv.org/abs/1811.11127) fitted real raw photos: the variance is
read + shot × brightness, with shot between 0.0001 and 0.012. We use 0.0011 for an ordinary room, the middle on a log scale,
and 0.012 for a dim one. By our own light sums, for a small phone pixel at 1/30 s, those are about 40 and 4 lux. Evening living
rooms in [30 US homes](https://www.energy.gov/sites/prod/files/2018/07/f53/Home%20Nighttime%20Light%20Exposures.pdf) had a median of 23 lux, measured at the eye. Each photo gets one noise level, set for
the brightness of the skin. Phones also remove noise, which is left out. Blur assumes hands drifting 10 cm a second, about the
most the live guide accepts as still.

## What should change in the app

Nothing yet. In order:

1. **Confirm "brighten only after a weak photo"** on new drawn people, then build it as its own draft.
2. **Say the right thing when only the nose is missing.** "Show head to feet" is wrong there. This needs no more research.
3. **Keep** 3 m, hip height, level phone, arms straight out and palms forward. In a small room, 1.5 × your height is enough.

## What this does not show

- Faces here are plain and hair is unrelated to skin colour, so how often real dark-skinned people fail is unknown.
- The bench estimates skin brightness from paint colours. A phone would have to find the skin first, on people it can't yet frame.
- Shutter, gain and face detection on a real iPhone were not tested. Only real people of every skin tone, scanned in their own
  rooms and measured with a tape, can show whether the gap closes and whether rescued readings are right.
- Groups were not corrected for the number of comparisons, and some have about 10 people.

## Reproduce

`draw_capture.py` takes a plan of people and asks, and writes photos for `vision.swift`. All sets use `types-dev` and the first 250
of `dev-more`. Put its `scans-0.jsonl` and Vision's output, as `seen-0.jsonl`, in one folder.

```sh
python3 -B draw_capture.py "$work" "$photos" plan.json          # then run vision from inside $photos on jobs.jsonl
python3 -B score_capture.py "$photos" --types "$work/types-dev" --why
python3 -B score_capture.py "$photos" --ask noisy+metered --base noisy             # always
python3 -B score_capture.py "$photos" --ask noisy+metered --base noisy --if-weak   # only after a weak photo
python3 -B score_capture.py "$photos" --ask noisy+up1 --base noisy                 # the meter wrong by one stop
python3 -B capture_geometry.py "$work/types-dev/primary"        # distance, height, tilt and arms
```

- **Grid:** scenes 0–79, tone 7, both stands. **Dim:** scenes 80–103, tone 7, stand 1 + scene mod 2.
- **Wrong meter:** the 45 scenes with the lightest walls in scene order, tones 1, 2, 3 in turn, stands 1, 2 in turn.
- **Natural mix:** the 108 people whose exposure changes by more than 0.05 stops, drawn both ways, and 60 of the other 142
  (`default_rng(849202)`), each with weight 142/60 and marked `unchanged`.
- Vision can differ slightly between runs on the same photo. In a repeat of 102, 8 readings moved and no point was gained or lost.
