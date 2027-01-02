# Several readings of one person

**Coming back on other days is the only extra reading here that clearly helped, and only if people change clothes and do not
always stand the same way.** In the ordinary case, five visits cut the arm span miss from 2.99 to 2.35 cm and the
hip-to-ankle miss from 1.77 to 1.53 cm (RMS). If people wear the same clothes in the same room and stand mostly the same way each
time, the arm gains only 0.27 cm and the leg nothing. That was the pessimistic test, set before scoring, so the idea **does not pass**.

Moving the arms, holding several arm positions and fitting one skeleton to all of today's photos did not pass either. **Keep the app
unchanged.** All of this is drawn people, apart from one check on recordings of 17 real people. Nobody has been scanned twice with an
iPhone and measured with a tape.

| Idea | Extra effort | Result | Verdict |
|---|---|---|---|
| Average up to five visits | 4 more scans on other days | Arm −0.71, leg −0.24 cm on ordinary bodies. Pessimistic: −0.27 and −0.04 | **Fail** |
| Longest apparent arm while raising the arms | about 10 s | No better than a third still stand, usually 0.1 cm worse | **Fail** |
| Model fitted to the arms as they rise | about 10 s | Gains about 0.2 cm if people move exactly as the model expects. Otherwise 0.5 to 1.6 cm worse | **Fail** |
| Level arms brought slowly forward | about 10 s | +0.11 [−0.13, +0.35] cm against a third stand on 221 bodies | **Fail** |
| Four held arm positions | about 20 s | Within about 0.15 cm of a third stand, either way | **Fail** |
| One skeleton fitted to today's two stands | none | Grid −0.55 cm, but its middle spans +0.17. Ordinary bodies −0.15 [−0.27, −0.03] | **Fail** |

Negative is better. Brackets are paired 95% intervals over people, or over whole scenes on the stress grid. Times are estimates.

## What changes between readings, and what comes back every time

80 people with ordinary measurements and 48 from the [stress grid](BODY-TYPES.md) each came back for separate visits with two stands.
Every visit had new clothes, room, light, phone position and pose. Skin and hair stayed the same. The parts below are for the
**raw** length, before it is pulled toward the average for the person's height.

| People | Length | Changes between stands | Changes between visits | Always the same | Average error | No result |
|---|---|---|---|---|---|---|
| 80 ordinary | Arm span | 3.98 [3.60, 4.33] | 1.78 [0.81, 2.39] | 1.96 [1.40, 2.36] | +0.23 | 6.0% |
| 80 ordinary | Hip to ankle | 0.81 [0.74, 0.88] | 1.28 [1.15, 1.38] | 1.36 [1.08, 1.58] | +0.19 | 6.0% |
| 48 on the grid | Arm span | 4.17 [3.37, 5.16] | 1.11 [0.00, 2.51] | 2.27 [1.01, 2.98] | +0.59 | 15.1% |
| 48 on the grid | Hip to ankle | 0.83 [0.72, 0.92] | 1.27 [1.05, 1.48] | 1.92 [1.49, 2.21] | +1.30 | 15.1% |

Spread in cm, with 95% intervals. "No result" is the share of two-stand visits that gave no length.

- **Arm span** is mostly luck on the day. The largest part changes from stand to stand, because people never hold their arms the same way twice.
- **Hip to ankle** hardly changes between two stands of one visit, which is why more stands never helped it. It does change between
  visits. All of that comes from Vision, since perfect points do not change. Clothes explain most of what could be traced, which is 45% of
  the change: a T-shirt makes the leg read 1.6 cm shorter (±0.25) than a fitted or bare top on the same person, and leggings or
  loose trousers 0.8 cm shorter (±0.3) than shorts. The grid gives the same sizes.
- Spreading stands over visits is better than taking them all at once. From these parts, ten stands in one visit would leave a raw arm
  error of 2.9 cm and a leg error of 1.9 cm. Two stands on each of five visits would leave 2.5 and 1.5 cm.

**Real people agree where they can be compared.** For 15 people in [COMFI](https://zenodo.org/records/18163808) (CC BY 4.0), the leg error
that came back in a second recording of the same session was 1.44 cm (0.76 to 1.89), and the part that changed was 0.65 cm (0.29 to
0.96). The drawn people gave 1.87 and 0.81. COMFI has one session per person, so it cannot show what another day brings.

## What one, two, three, five and ten visits give

The pooled value is the mean of the raw saved lengths, pulled toward the height average **once**. Averaging the values the app
*uses* would pull every visit and keep all of that pull. A visit without a result is skipped.

The bench redraws the pose every time, so it assumes that nobody has a habit, such as always sweeping the arms forward. That would
flatter repeat visits. I kept a share of each pose angle's variance for the person instead.

- **Ordinary:** 30% habit.
- **Pessimistic:** 60% habit, and everything Vision got wrong on the first visit happens again, as if the clothes, room and phone never changed.

80 people with ordinary measurements, **ordinary** following:

| Visits | Arm RMS | Change | 9 in 10 within | Bias | Range holds | Leg RMS | Change | 9 in 10 within | Bias | Range holds | No result |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 2.99 | – | 4.77 | +0.34 | 85% | 1.77 | – | 2.86 | +0.04 | 81% | 10.5% |
| 2 | 2.77 | −0.29 [−0.39, −0.20] | 4.37 | +0.34 | 84% | 1.65 | −0.11 [−0.14, −0.08] | 2.73 | +0.02 | 81% | 1.5% |
| 3 | 2.57 | −0.49 [−0.62, −0.37] | 4.10 | +0.38 | 84% | 1.59 | −0.17 [−0.21, −0.13] | 2.63 | +0.03 | 80% | 0.0% |
| 5 | 2.35 | −0.71 [−0.89, −0.54] | 3.57 | +0.39 | 87% | 1.53 | −0.24 [−0.29, −0.19] | 2.50 | +0.05 | 80% | 0.0% |
| 10 | 2.21 | −0.85 [−1.05, −0.65] | 3.49 | +0.39 | 88% | 1.50 | −0.26 [−0.32, −0.20] | 2.35 | +0.06 | 78% | 0.0% |

The same people, **pessimistic**:

| Visits | Arm RMS | Change | 9 in 10 within | Bias | Range holds | Leg RMS | Change | 9 in 10 within | Bias | Range holds | No result |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 3.01 | – | 4.87 | +0.44 | 86% | 1.82 | – | 2.75 | +0.06 | 83% | 12.0% |
| 2 | 2.91 | −0.14 [−0.24, −0.04] | 4.77 | +0.45 | 85% | 1.79 | −0.02 [−0.06, +0.01] | 2.86 | +0.08 | 79% | 7.8% |
| 3 | 2.83 | −0.22 [−0.39, −0.06] | 4.46 | +0.51 | 83% | 1.78 | −0.03 [−0.08, +0.02] | 2.83 | +0.09 | 77% | 7.5% |
| 5 | 2.78 | −0.27 [−0.48, −0.06] | 4.30 | +0.52 | 82% | 1.78 | −0.04 [−0.10, +0.03] | 2.88 | +0.11 | 77% | 7.5% |
| 10 | 2.74 | −0.30 [−0.55, −0.05] | 4.08 | +0.51 | 80% | 1.77 | −0.04 [−0.12, +0.04] | 2.94 | +0.12 | 76% | 7.5% |

Stress grid, 48 people, **ordinary**:

| Visits | Arm RMS | Change | 9 in 10 within | Bias | Range holds | Leg RMS | Change | 9 in 10 within | Bias | Range holds | No result |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 3.75 | – | 6.09 | +0.43 | 74% | 2.98 | – | 4.41 | +0.90 | 43% | 18.1% |
| 2 | 3.25 | −0.49 [−0.58, −0.42] | 5.34 | +0.48 | 79% | 2.82 | −0.14 [−0.16, −0.11] | 4.26 | +0.90 | 43% | 7.4% |
| 3 | 2.91 | −0.83 [−0.95, −0.70] | 4.71 | +0.51 | 82% | 2.72 | −0.22 [−0.26, −0.18] | 4.24 | +0.91 | 44% | 3.7% |
| 5 | 2.56 | −1.16 [−1.33, −0.96] | 4.28 | +0.55 | 83% | 2.63 | −0.30 [−0.35, −0.26] | 4.20 | +0.94 | 44% | 2.1% |
| 10 | 2.40 | −1.33 [−1.58, −1.04] | 4.31 | +0.56 | 82% | 2.57 | −0.35 [−0.41, −0.30] | 4.16 | +0.97 | 44% | 2.1% |

Stress grid, **pessimistic**:

| Visits | Arm RMS | Change | 9 in 10 within | Bias | Range holds | Leg RMS | Change | 9 in 10 within | Bias | Range holds | No result |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 3.66 | – | 6.04 | +0.42 | 77% | 3.01 | – | 4.43 | +0.71 | 43% | 20.1% |
| 3 | 3.09 | −0.60 [−0.95, −0.27] | 5.23 | +0.45 | 72% | 2.86 | −0.15 [−0.20, −0.09] | 4.23 | +0.80 | 44% | 16.7% |
| 5 | 2.97 | −0.71 [−1.16, −0.28] | 5.10 | +0.47 | 71% | 2.83 | −0.18 [−0.26, −0.11] | 4.23 | +0.82 | 45% | 16.7% |

RMS, change and bias are in cm, for the value the app would use. The ten-visit rows reuse what Vision added on the five drawn visits
(four on the grid), so they are less certain.

- **Who gains:** people far from the average for their height. With ordinary following no group got worse, on either mix.
- **Who loses:** with pessimistic following, people with near-average legs got 0.19 cm worse [+0.09, +0.28].
- **The verdict came first from 40 people**, who gained nothing at the pessimistic setting (arm −0.07 [−0.36, +0.22]). The next 40
  gained 0.46 cm [−0.77, −0.18]. Together that is 0.27 cm, still under the 0.3 cm the rule asked for. It is close, and more people could move it.

Changing one thing at a time shows what matters. With 60% habit but different clothes, five visits still gained 0.58 cm on the arm
and 0.23 cm on the leg. With no habit but the same clothes and room, the arm gained 0.49 cm and the leg nothing. These two rows were
added after the first verdict and do not change it. So the leg gains only if the clothes, room or phone
spot change.

### The range to save after each visit

```text
error(n)² = P² + (today² − P²) / n        P = 1.6% of height for arm span, 0.8% for hip to ankle
                                           today = 2.6% and 1.2%, as the app saves after two stands
```

P is the part that never averages out. It was set from raw errors on the first 40 ordinary people, rounded up, before any pooled
result was scored. For someone 170 cm tall the half-width of the 80% range goes from 4.2 to 3.4 cm for the arm after five visits, and
from 2.4 to 2.0 cm for the leg. With more visits it can never go below about 3.0 and 1.8 cm.

An 80% range should hold the truth about 80% of the time. On ordinary bodies these hold 77 to 87% after five visits. On the grid's leg
lengths they hold it only 44% of the time, as today: legs far from average are pulled too hard and read 1.3 cm
too long before the pull, and pooling fixes neither.

The saved format would need changes too: it allows at most three rounds and has no place for a visit count.

## Why moving the arms does not work

The idea was that an arm pointing partly toward the camera only ever looks shorter, so the longest view is the true one. **At home
distances that is wrong.** A hand that comes closer also looks farther out. At 2.4 m, bringing a level arm 6° forward makes that
arm look about 1.5 cm *longer*. The longest view comes at about 18° and is about 3 cm too long per arm. Picking the longest of ten
noisy frames adds more: 0.8 cm for each of the four arm segments if single frames are off by 0.5 cm. An average correction can
remove that bias, but not how much it differs between people.

I simulated 200 people per run with known joints and the error Vision showed on 635 drawn bodies. The table is the change in used arm
span RMS, in cm, of two still stands plus the movement against three still stands, which take about as long. Ranges are over runs:

| Movement | Following | Longest view | Fit, as expected | Fit, uneven |
|---|---|---|---|---|
| Raise from the sides to overhead, 10 frames | good | −0.04 to +0.05 | −0.22 to −0.18 | +0.68 to +1.58 |
| Raise from the sides to overhead, 10 frames | ordinary | +0.07 to +0.11 | −0.26 to −0.23 | +0.72 to +1.37 |
| Raise from the sides to overhead, 10 frames | pessimistic | +0.13 to +0.15 | −0.21 to −0.15 | +0.56 to +1.12 |
| Level arms brought forward, 10 frames | good | +0.08 to +0.11 | −0.22 | −0.21 to −0.19 |
| Level arms brought forward, 10 frames | ordinary | +0.09 to +0.12 | −0.19 to −0.18 | −0.18 to −0.13 |
| Level arms brought forward, 10 frames | pessimistic | +0.12 to +0.15 | −0.10 to −0.08 | −0.12 to +0.01 |
| Four held positions | good | +0.01 to +0.05 | −0.05 to −0.04 | −0.08 to 0.00 |
| Four held positions | ordinary | +0.09 to +0.12 | 0.00 to +0.01 | −0.14 to +0.01 |
| Four held positions | pessimistic | +0.13 to +0.16 | −0.09 to −0.06 | +0.03 to +0.14 |

"As expected" gives the fit the true spreads and the true path, which no app could know. "Uneven" has people move at an uneven pace
and range while the fit still assumes ordinary people. "Ordinary" people hold their arms about 8° forward and let them wander by 8°.
"Pessimistic" people hold them 20° forward, bend their elbows by about 17°, use 60% of the range and lose one frame in five.

Bringing level arms forward was my addition, because it passes the 18° peak. It looked promising until I posed the real body model
with shoulders that slide forward: on 221 bodies the fit with two stands plus the pass missed by 2.88 cm, and with three still stands by
2.77 cm. I withdrew its photos before they were read. COMFI has no straight-arm version of this movement.

Real shoulders make this harder still. In COMFI the upper arm, measured from the shoulder marker, is 7% shorter with the arm level
than hanging, and about 22% shorter with it raised (five people). That was a one-off look, not repeated by the scripts.

## One skeleton fitted to today's photos

The same fit can be run on ordinary still stands. It uses the left and right arm separately, and how high each point sits. It takes
no extra time. With one offset learnt from ordinary people only, leaving each person out of their own:

| People | App | Fit | Fit against app | Range holds, app then fit |
|---|---|---|---|---|
| **80 ordinary** | 3.29 | 3.15 | −0.15 [−0.27, −0.03] | 82% then 83% |
| ordinary: short span | 4.09 | 3.76 | −0.33 [−0.54, −0.14] | 66% then 73% |
| ordinary: middle span | 2.00 | 2.05 | +0.05 [−0.14, +0.23] | 96% then 95% |
| ordinary: long span | 3.84 | 3.72 | −0.12 [−0.34, +0.14] | 79% then 77% |
| **Stress grid** | 3.83 | 3.28 | −0.55 [−0.68, −0.42] | 71% then 79% |
| grid: short span | 5.05 | 4.24 | −0.81 [−0.97, −0.66] | 43% then 61% |
| grid: middle span | 2.50 | 2.67 | +0.17 [+0.01, +0.34] | 93% then 88% |
| grid: long span | 3.53 | 2.70 | −0.83 [−1.10, −0.55] | 78% then 88% |

This is the trade that earlier corrections made: extreme spans gain and middle ones lose. With the first 40 people alone it gave −0.08
on ordinary bodies, and +0.35 on the grid's middle spans. Fitted over five visits it added only 0.16 cm for ordinary bodies. It is the
closest thing here to a free gain, but ordinary bodies get half of what the rule asks.

## What this does not show

- **How people repeat themselves.** The habit shares are guesses. Only real people scanned on several days can settle them.
- **Image noise.** The noise setting in every earlier bench drawing never reached the picture. Here each stand and visit had a
  new pose and scene, so the split does not rest on copies of one photo. The second 40 people were drawn with real image noise,
  1 to 7% of full brightness. That is about two thirds of what the capture study expects in an ordinary room. They gave the same
  split within its error, and no result on 9% of visits against 3%. They are other people, so that is not a clean test of noise.
  Dim rooms are untested, and the grid was drawn without noise.
- Each stand here is one photo. The app takes about ten, and nothing here measures frame-to-frame error within one stand.
- Body size was kept the same across visits. Real visits may be months apart.
- Everyone is drawn from one body model and US Army measurements.

**The smallest real test:** scan 15 people on three days in their own clothes, and measure their arm span once with a tape. If the
average of three days is not clearly closer than one day, drop the idea.

## Reproduce

Use a work folder outside the repository, prepared as in the [README](README.md). `$D` is its `data` folder.

```sh
python3 several_draw.py natural $D $S/visits 0-39 0 5          # then read jobs-*.jsonl with vision into $S/visits/seen-0.jsonl
python3 several_draw.py natural $D $S/noisy 40-79 0 5 grain    # other people, with image noise
python3 several_draw.py grid $D $S/grid 0,7,10,15,17,20,25,34 1 5
for h in 0 0.3 0.6; do python3 several_habit.py natural $D $S/habit-natural-$h 0-39 0 10 $h; done   # and noisy 40-79, grid
python3 several_visits.py $S/visits $S/noisy                   # the split; also $S/grid
python3 several_pool.py $S natural                             # the curve, groups and ranges; also noisy, grid, and ordinary for both
python3 several_moves.py 0.8 1 200 1                           # known joints: turn error, uneven movement, people, seed
python3 several_sweep.py natural $D $S/dry-natural 40-159 full # and grid; then: several_sweep_score.py $S joints
python3 several_fit.py <types-dev>/primary $S/visits $S/noisy  # one skeleton on today's stands
python3 several_real.py <work folder with --real>              # COMFI
```

`grain` needs a `vision.swift` that reads `light.grain`. The pass rule was written before any result: a gain of at least 0.3 cm
overall or 0.5 cm in the worst group on both mixes, more than a third still stand gives, no group clearly worse, ranges that hold 75
to 88%, and all of it again at the pessimistic setting.
