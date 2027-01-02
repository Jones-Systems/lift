# What the live guidance should ask for

@@TOP@@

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

@@SCREEN@@

@@RECIPE@@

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
seed gave the same reading in 44 of 45. So **every photo in the earlier reports is free of noise**, and a second "frame" drawn
only with a new seed is the same photo. This probably makes dark photos look easier than they are. A new setting, `grain`, adds
noise that reaches the picture. The old key is unchanged so that earlier numbers can still be reproduced.

@@END@@
