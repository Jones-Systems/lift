# Body Scan results, 25 December 2026

**The scan now works and says something about a person that their height does not, but it misses the accuracy targets.**

- **Before:** no result for any of 240 made-up people. The score limit was higher than Apple's pose reader gave any of them.
- **Now:** a result for 79% after one round and 88% after two, on people kept out of tuning.
- **Arm span and hip-to-ankle length** each explain 46% of how people of one height differ. Against using the average for that
  height, the median arm miss falls from 3.2 to 2.5 cm and the median leg miss from 1.5 to 1.2 cm.
- **Real people (17):** the leg length holds up. The arm span has not been shown to beat the average.
- **Good enough for** drawing a figure closer to someone's build, with its range. **Not good enough for** form feedback or
  any claim of accuracy. No one has been scanned with an iPhone and measured with a tape.

`./run.sh <work folder> --real` prints these numbers and many more. See [README.md](README.md) for what the photos assume.

## Lengths, one round

Errors are root-mean-square misses in cm. *Explained* is the share of the difference between people of one height that the scan
accounts for; 0% would be no better than the average.

| People | Length | Scans | Scan error | Average for height | Average for height and sex | Explained | 80% range holds the truth |
|---|---|---:|---:|---:|---:|---:|---:|
| Development | Arm span | 478 | 3.25 | 4.58 | 4.53 | 50% | 81% |
| Development | Hip to ankle | 478 | 1.75 | 2.37 | 2.13 | 46% | 81% |
| **Held out** | **Arm span** | 253 | **3.42** | 4.64 | 4.68 | **46%** | **83%** |
| **Held out** | **Hip to ankle** | 253 | **1.69** | 2.31 | 2.08 | **46%** | **84%** |
| Real, standing still | Hip to ankle | 17 | 1.63 | 2.06 | | 38% (7 to 60%) | 82% |
| Real, arms out | Hip to ankle | 15 | 1.46 | 2.02 | | 47% (14 to 67%) | 80% |
| Real, arms out | Arm span | 15 | 4.62 | 4.92 | | 12% (−32 to 48%) | 73% |

In brackets: the middle 80% of what other groups that small could show. The real people were looked at during tuning, so they
are a second opinion and not a held-out test.

## Before and after

The old estimator refused every scan, so the middle column gives it checks as loose as the new ones. Held-out people.

| | Old | Old, looser checks | New |
|---|---:|---:|---:|
| No result, one round | 100% | 30% | 21% |
| Torso ÷ leg, explained | none | 24% | 46% |
| Arm span ÷ height, explained | none | 39% | 41% |
| Lengths in cm | none | none | yes |

Explained is on the 84 scans that both could read, after removing each one's constant offset.

## Against the targets in the [spec](../body-scan/SPEC.md)

Held-out people. The targets were set before these results and have not been moved.

| Target | Arm span | Hip to ankle |
|---|---|---|
| Error of one reading (SD): 2.5 and 1.5 cm | **Miss:** 4.9, or 3.4 with three rounds | **Miss:** 1.8, or 1.6 with three rounds |
| Right side of average: 85% and 80% | **Miss:** 75% | **Miss:** 70% |
| Two scans on one day (SD): 1.5 and 1.0 cm | **Miss:** 3.8 | Pass: 0.7 |
| Average offset: 1.0 and 0.5 cm | Pass: +0.52 | **Miss,** just: +0.55 |
| 80% range holds 70 to 90% | Pass: 83% | Pass: 84% |
| No result after one extra round: 15% at most | Pass: 12% | Pass: 12% |

## Withheld

| Output | Why |
|---|---|
| Thigh ÷ shin | Explains −4%, worse than the average. The estimator returns the average, 1.04, for everyone |
| Upper arm ÷ forearm | Explains −8%. Still sent, because the saved format needs it. Do not show or use it |
| Shoulder ÷ hip | Explains 24% of made-up people, but was worse than the average on real people. Do not show or use it |
| Inside leg | Not measured: no point marks the crotch. Left out |
| "High" confidence | Landmark scores do not predict the error above 0.40. Confidence is always "medium" |

## What Apple's points mean

How far each point sits above the joint centre, in cm, with the SD between people:

| | Shoulder | Elbow | Wrist | Hip | Knee | Ankle |
|---|---|---|---|---|---|---|
| Front, held out | 0.0 ± 0.6 | +1.5 ± 0.3 | +1.0 ± 0.4 | +5.0 ± 1.4 | +3.5 ± 1.5 | +2.0 ± 1.1 |
| Side, held out | +0.2 ± 2.1 | | | +1.0 ± 3.1 | +3.5 ± 1.8 | +2.6 ± 1.0 |
| Front, real, arms out | −3.2 ± 1.3 | +3.1 ± 1.7 | −0.6 ± 2.2 | +1.9 ± 1.4 | +1.2 ± 1.3 | +1.0 ± 1.2 |

| Average ratio in Apple's own points | Held out, front | Held out, side | Front and side | Real, front |
|---|---|---|---|---|
| `m`, torso ÷ leg | 0.545 (0.50 to 0.60) | 0.59 (0.52 to 0.66) | 0.57 | 0.58 still, 0.61 arms out |
| `a`, wrist span ÷ nose to ankle | 0.92 (0.87 to 0.97) | | | 0.93 arms out |

**`m` is not settled.** Drawn and real shoulders and hips sit differently, and the two disagree by about 10%. Do not set a
torso ÷ leg cut or reference from it. The leg length is safer: one constant fits drawn people, and real ones to within 0.6 cm.

The estimator applies no offset for single points, because these come from one drawn body and do not match real people. It uses
one constant per length, and the usual depth of each point on a standing person.

## What was tried

| Idea | Result | Kept |
|---|---|---|
| Crop to the person before reading | Arm span 36% → 46%, no result 47% → 21% (held out) | Yes, already in capture |
| Undo phone tilt and distance | Arm span 45% → 49%, leg 42% → 48% (development) | Yes |
| Average two or three separate rounds | Arm error 4.6 → 3.6 → 3.4 cm; leg unchanged (held out) | Yes |
| Read a weak photo again with its shadows lifted | No result 21% → 15%, accuracy unchanged (held out). Weak readings of real photos 13 → 6 of 316 | Recommended for capture |
| Read the mirror image too | +1 point at most (held out); more on real arms, 12% → 29% | Optional |
| Stand against a wall | 48% → 64% in development, **46% → 47% held out** | No |
| Side view | Adds nothing to either length | Checked only |
| Combine arm, leg and torso; weigh by distance or score | +1 to 2 points (development) | No |
| Apple's 3D pose | Gives nearly the same skeleton to everyone | No |
| Body outline for fingertips | Wrong by 12% on real photos | No |
| True depth for each point, as LiDAR might give | At best arm span 49% → 73%, leg unchanged (development) | Not built |

The last two rounds of ideas, mirror and wall, gave no real gain on held-out people, so tuning stopped there. Rows marked
development, and the side view, 3D pose and outline rows, were one-off experiments that `run.sh` does not repeat. So were the
perfect-point figures below and the last column of the limits table.

## Where the remaining error comes from

- **Arm span:** arms are never exactly out to the sides, and one camera cannot see them swept forward or back. With perfect
  points the error would still be 4.0 cm of today's 4.5 (development). Standing further away helps: 4.2 cm beyond 2.8 m
  against 5.8 cm under 2 m.
- **Hip to ankle:** Apple's hip point moves with the person and the clothes, not from photo to photo, so more photos do not
  help. With perfect points the error would be 0.9 cm instead of 1.9 (development). A loose T-shirt alone shifts the leg by 1.3 to 1.8 cm.

## Limits that changed

| Limit | Old | New | Why |
|---|---:|---:|---|
| Lowest landmark score | 0.80 | 0.40 | Real people score 0.43 to 0.78. Scans between 0.30 and 0.40 had 1.6 times the arm error |
| Smallest body in the frame | 0.55 | 0.40 | Capture's crop makes it 0.58. Much smaller bodies read worse |
| Distance from the edge | 0.04 | 0.01 | No clear extra error in the 28 scans between the two |
| Hip from the lens centre | 0.10 | 0.20 | No clear extra error in the 30 scans between the two |

## What this does not show

- **Skin tone needs a test on real people.** Held-out people with the three darkest tones got no result 36% of the time, against
  9% for the lightest. Lifting shadows cuts that to 24%. The drawn faces are plain and may exaggerate it, but it is a real risk.
- The people are US Army adults drawn from one body model. Children, older adults, larger bodies and disabled people are missing.
- Made-up photos share their body model between development and held-out people. New people are a fair test; a new kind of body is not tested.
- The real people were filmed by fixed cameras, not phones. Their arms were out for a working task, not for a scan. Their arm
  span was never taped, so the average for their height stands in for its scale.
- The arm constant depends on how people hold their arms. Laying the same real arms exactly in line made the reading 6 cm long.
