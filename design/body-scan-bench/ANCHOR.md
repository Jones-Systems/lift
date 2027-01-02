# What one check by the person buys

**Typed height is the largest error we could remove.** People overstate it, and the app multiplies every length by it.
With heights as wrong as US adults report them, arm span is off by 4.3 cm instead of 3.0, and hip to ankle by 2.4 cm
instead of 1.8 (RMS). The 80% range then holds 70% of people, so it misses about 3 in 10.

- **Best check: mark the arm span on a wall.** It cuts the arm error from 4.3 to 2.0 cm if marked well and to about
  3.5 cm if marked badly. It does little for legs. It **failed** the full rule, because no single range fits both good and bad marks.
- **A wall-and-book height** helps both lengths, by 1.1 cm for arms and 0.5 cm for legs if done well. It **failed** too:
  done badly it gains little, and it slightly hurts people who already typed the right height.
- **Sitting height adds nothing on its own.** It **failed**. It only says something about legs once height has been measured too, and then
  only if both are done well. See [Sitting height](#sitting-height).
- **Nothing tested repairs short legs.** Even a hip-bone tape held by a trained measurer leaves a third of ordinary short-legged people outside the range.
- **Widening the range for typed height passed on these noise-free drawings only.** It changes no estimate. It needs about ±6 cm for
  arms and ±3 cm for legs, almost as wide as knowing height alone. With 1.5 times the scan error its 95% leg range falls short,
  and we had said beforehand that a pass must survive that. So it is not settled until real image noise has been measured.

The app is unchanged. Everything here is simulated from drawn people and published measuring errors, except 17 recorded people
whose typed heights and checks are still simulated.

> **The drawings have no image noise.** A fault in the bench meant none was ever added. Every scan error and range result
> below may therefore look slightly too good. [Larger scan error](#if-real-photos-read-worse) repeats the main results.

## How wrong is a typed height?

We compared reported and measured height for 14,799 adults in
[NHANES](https://wwwn.cdc.gov/nchs/nhanes/), 2017 to March 2020 and August 2021 to August 2023. The question was "How tall are
you without shoes?". Figures use the survey weights. Plus means overstated.

| Adults | n | Bias, cm | SD, cm | Off by over 3 cm |
|---|---:|---:|---:|---:|
| All | 14,799 | +1.5 | 3.1 | 28% |
| 18–59 | 9,091 | +1.1 | 2.8 | 23% |
| 60 and over | 5,708 | +2.5 | 3.4 | 39% |
| Men 18–39 / 40–59 / 60+ | 6,988 | +1.3 / +1.5 / +2.9 | 2.6 / 2.9 / 3.3 | 25 / 26 / 47% |
| Women 18–39 / 40–59 / 60+ | 7,811 | +0.6 / +1.1 / +2.2 | 2.8 / 2.9 / 3.4 | 18 / 23 / 33% |
| BMI under 25 / 25–30 / 30–40 / 40+ | 14,759 | +1.1 / +1.6 / +1.7 / +1.6 | 2.9 / 3.1 / 3.2 / 2.8 | 21 / 28 / 31 / 31% |
| Measured under 155 cm | 1,743 | +2.1 | 4.2 | 36% |
| Measured 185 cm and over | 582 | +1.7 | 2.4 | 23% |

The soldiers in [ANSUR II](https://www.openlab.psu.edu/ansur2/) overstated by more on average but varied less: men +2.2 (SD 2.0), women +1.2 (SD 2.0).

## What that does to today's answer

**Ordinary people** are 400 development people from ANSUR II, two stands each. 378 returned both lengths, so 5.5% had no
result. **The stress grid** is the 648 unusual builds of [Body types](BODY-TYPES.md); 644 returned both. **Recorded
people** are COMFI: 15 with arms out, 17 standing still. Each person got 200 height errors from NHANES adults of the same
sex and within 4 cm of their height. Typed height only scales the reading, so no new photos were needed.

| People | Typed height | Arm: bias / RMS / 90th percentile | Arm: in 80% range | Leg: bias / RMS / 90th percentile | Leg: in 80% range |
|---|---|---:|---:|---:|---:|
| Ordinary | exact | +0.1 / 3.0 / 4.8 | 83% | +0.3 / 1.8 / 3.1 | 81% |
| Ordinary | as adults 18–59 | +1.3 / 4.3 / 6.8 | 70% | +0.8 / 2.4 / 3.8 | 70% |
| Ordinary | their own report | +1.8 / 4.0 / 6.4 | 71% | +1.1 / 2.3 / 3.6 | 71% |
| Ordinary | as adults 60+ | +2.7 / 5.2 / 7.9 | 62% | +1.5 / 2.8 / 4.3 | 63% |
| Stress grid | exact | +1.0 / 3.8 / 6.3 | 72% | +0.6 / 2.7 / 4.2 | 46% |
| Stress grid | as adults 18–59 | +2.6 / 5.9 / 9.3 | 55% | +1.3 / 3.4 / 5.4 | 47% |
| Recorded | exact | +0.3 / 4.6 / 8.2 | 73% | −0.6 / 1.6 / 3.1 | 82% |
| Recorded | as adults 18–59 | +1.6 / 5.5 / 9.0 | 64% | −0.1 / 1.9 / 3.1 | 81% |

For ordinary people, height error makes up about half of the squared arm error and 40% of the squared leg error.
More stands cannot remove it: unlimited stands would only take arms from 4.3 to 4.1 cm and leave legs at 2.3.
Subtracting the usual overstatement gains 0.2 cm for arms and 0.1 for legs, and makes long spans and long legs worse. It failed.

## What each check buys

The check joins the scan; it does not replace it. Each source is weighted by a stated error fixed beforehand. A
check more than three combined SDs from the scan is set aside and today's answer stands.

| Check | Time, steps (our guess) | Error done well | Error done badly | Error stated to the app |
|---|---|---|---|---|
| Height, book against a wall | 1–1.5 min: stand, mark, measure; a helper is best | +0.1, SD 1.1 | +1.4, SD 2.0 | SD 2.0 |
| Arm span on a wall | 1–1.5 min: fingertip mark, second mark, measure | 0, SD 1.5 | −2 or +2, SD 3, 5% slips of SD 10 | SD 2.5 |
| Floor to hip bone | 0.75 min: find the bone, measure | 0, SD 3 | +2, SD 4, 5% slips | SD 3.5 plus body variation |
| Inseam | 0.75 min | +2.8, SD 4 | +4.8, SD 6, 5% slips | SD 5 plus body variation |
| Sheet of paper in the photo | 0.3 min: hold it level with the body | 2% scale | 4% scale | 2% scale |

Changes in RMS, cm, against today with heights as adults 18–59 report them. Minus is better. Each pair is **done well / done badly**.
A badly done span mark is shown in whichever direction, 2 cm short or 2 cm long, did worse.

| Check | Arm, ordinary | Arm, grid | Leg, ordinary | Leg, grid | Verdict |
|---|---:|---:|---:|---:|---|
| Height on a wall | −1.07 / −0.28 | −1.87 / −0.96 | −0.45 / −0.10 | −0.64 / −0.33 | Fail |
| Arm span on a wall | −2.28 / −0.71 | −2.90 / −1.62 | −0.27 / −0.08 | −0.21 / −0.21 | Fail on range only (arm); fail (leg) |
| Both of those | −2.90 / −1.07 | −4.35 / −2.41 | −0.52 / −0.17 | −0.63 / −0.45 | Fail |
| Floor to hip bone | −0.27 / +0.04 | −0.43 / −0.07 | −0.33 / −0.04 | −0.56 / −0.28 | Fail |
| Inseam | −0.01 / +0.19 | −0.07 / +0.15 | −0.06 / +0.15 | −0.19 / +0.02 | Fail |
| Sheet of paper | −0.45 / +0.26 | −1.04 / −0.49 | −0.13 / +0.12 | −0.22 / −0.05 | Fail |

- **Arm span** gains the most per minute. All ordinary and grid intervals exclude zero and no group gets worse for arms. Its 80% range
  holds 94% if marked well but only 66% if marked 2 cm short, and the rule asked for 75–88%. On recorded people arms improve by 3.2 cm done well
  and 1.5 done badly, though the few with short legs got worse when it was done badly. It makes long legs on the grid worse.
- **When span stops helping:** for ordinary people, once the mark's SD reaches about 5 cm.
- **Wall height** adds 0.2 cm of arm error and 0.1 of leg error when the typed height was already exact. Done badly, both ordinary gains
  miss the 0.3 cm the rule asked for.
- **Inseam** is what people do worst, and half of those in one study needed help.

### Unusual builds

Short and long mean more than one SD from the average for that height (4.8 cm for span, 2.3 cm for leg). Cells are
RMS in cm and the share inside the 80% range.

| People | Build | Today | Wall height, well / badly | Best check for that length, well / badly |
|---|---|---:|---:|---:|
| Ordinary | Short span (58) | 5.9, 43% | 4.4, 70% / 5.9, 48% | Span: 2.4, 90% / 3.5, 71% |
| Ordinary | Long span (51) | 4.2, 74% | 3.9, 82% / 3.4, 86% | Span: 2.2, 94% / 3.8, 59% |
| Ordinary | Short leg (58) | 3.6, 31% | 2.9, 52% / 3.5, 35% | Hip bone: 3.0, 61% / 3.4, 47% |
| Ordinary | Long leg (65) | 2.4, 67% | 2.5, 67% / 2.2, 77% | Hip bone: 2.1, 83% / 2.0, 85% |
| Grid | Short span (214) | 7.6, 26% | 5.3, 56% / 6.8, 36% | Span: 3.4, 83% / 4.5, 68% |
| Grid | Long span (214) | 4.6, 73% | 3.7, 83% / 3.4, 86% | Span: 2.7, 93% / 4.0, 61% |
| Grid | Short leg (213) | 4.8, 7% | 3.8, 12% / 4.5, 8% | Hip bone: 3.9, 30% / 4.4, 21% |
| Grid | Long leg (216) | 2.5, 65% | 2.6, 61% / 2.2, 76% | Hip bone: 2.2, 83% / 2.1, 85% |

Long builds can improve when a check is done badly because its overstatement offsets the scan's pull toward average. That is luck, not skill.
A hip-bone tape with a trained measurer's 0.5 cm error still leaves short legs covered only 66% of the time (43% on the grid).

## Sitting height

Height minus sitting height gives a leg measure without finding a bone. We tested it alone, with a wall height, and with both
a wall height and a span mark. The settings and rule were written down before scoring.

**Keeping the test fair.** The bench sets each person's hip from five body marks, and one of them is height minus sitting height. A check
against that leg would partly agree with itself. So the verdict leaves that mark out, in two ways: sitting height simulated from
body measurements, and each ordinary person's real surveyed sitting height against a leg rebuilt from the other four marks.

| | Error in sitting height | Why |
|---|---|---|
| Done well | −0.5 cm, SD 1.5 | Hard level seat, back to the wall, sitting tall, a book on the head (our assumption) |
| Done badly | −3 cm, SD 3.2, 5% slips of SD 10 | Slumped, or a seat that sinks. Relaxed sitting measured 3.8 cm lower than tall sitting in men and 2.8 in women. The spread is the lower reading of a 0.56 correlation between women's own and a technician's figures |
| Stated to the app | SD 2.5 plus 1.4 for body variation | Fixed beforehand |

Changes in leg RMS, cm, against today with typed heights. Each pair is **done well / done badly**, and every check in a row is done equally well or badly.

| Checks | Ordinary, mark left out | Ordinary, real sitting height, mark left out | Grid, mark left out | Ordinary, mark left in (circular) | Verdict |
|---|---:|---:|---:|---:|---|
| Sitting height | −0.01 / −0.02 | 0.00 / −0.02 | +0.01 / −0.01 | −0.01 / −0.02 | Fail |
| Height on a wall | −0.46 / −0.10 | −0.45 / −0.10 | −0.64 / −0.34 | −0.46 / −0.10 | Fail |
| Sitting height and wall height | −0.54 / −0.01 | −0.54 / −0.01 | −0.78 / −0.30 | −0.56 / +0.01 | Fail |
| All three | −0.62 / −0.04 | −0.61 / −0.04 | −0.80 / −0.31 | −0.64 / not run | Fail |

- **Why it adds nothing alone.** If sitting height comes out lower than expected, either the legs are long or the typed height is too tall. The
  first says lengthen the leg and the second says shorten it. At these errors the two cancel. A separate straight-line fit, tested on people left
  out of it, agrees: adding a sitting height with 0.5 cm of error improves the leg by only 0.02 to 0.03 cm.
- **With a wall height, sitting height itself adds 0.08 cm done well and costs 0.09 cm done badly** on ordinary people. On the grid it adds 0.15 and costs 0.03.
- **Circular truth made little difference.** It flattered the combined result by about 0.02 cm.
- **On recorded people** it changed nothing alone. With a wall height the leg gained 0.3 to 0.4 cm done well and nothing clear done badly.
- **With 1.5 times the scan error** the changes on ordinary people are 0.00 / −0.02 alone and −0.51 / −0.04 with a wall height. The verdicts stand.

### Does it repair short legs?

**No.** Cells are leg RMS in cm and the share inside the 80% range, done well / done badly.
A bad span mark here is 2 cm short, the kinder direction for short legs.

| Short legs | Today | Sitting height | Wall height | Sitting and wall height | All three |
|---|---:|---:|---:|---:|---:|
| Ordinary (58) | 3.6, 31% | 3.6, 54% / 3.6, 55% | 2.9, 52% / 3.5, 35% | 2.8, 59% / 3.7, 34% | 2.7, 57% / 3.3, 39% |
| Grid (213) | 4.8, 7% | 4.8, 19% / 4.8, 20% | 3.8, 12% / 4.5, 8% | 3.7, 19% / 4.6, 9% | 3.6, 20% / 4.3, 13% |

- Sitting height alone covers more of them only because the range gets wider (±3.3 cm instead of ±2.4). The error is unchanged.
- We asked for 75% of short-legged people inside the range. Even sitting height measured to 0.5 cm plus a good wall height reaches 60 to 65% of ordinary ones and 30% on the grid.

### All three checks together

Wall height, span mark and sitting height would take about 3.5 to 5 minutes by our untimed guess. Sitting height is 1.5 to 2 of those. RMS and arm range use the
worse direction of a bad span mark, 2 cm long. The leg range is for 2 cm short, so it may flatter the bad case slightly.

| People | Arm RMS: today → well / badly | Arm in 80% range: well / badly | Leg RMS: today → well / badly | Leg in 80% range: well / badly |
|---|---:|---:|---:|---:|
| Ordinary | 4.3 → 1.4 / 3.2 | 94 / 61% | 2.35 → 1.7 / 2.3 | 87 / 78% |
| Grid | 5.9 → 1.6 / 3.4 | 92 / 57% | 3.4 → 2.6 / 3.1 | 59 / 56% |

The arm gain comes from the span mark and wall height. Leaving sitting height out costs 0.1 cm on ordinary legs done well, and **helps** by 0.08 cm done badly.
Its best leg range is ±2.2 cm at 80%, against ±2.4 with a wall height alone, so what the app could say about legs does not change.
None of these sets passed the rule. Of the pairs, height and arm span gain the most.

## Ranges that hold without a check

These fixed half-widths were set on one part of the ordinary people and tested on the rest. Typed heights are as adults 18–59 report them.

| Length | With | Holds 80% | Holds 95% | What those hold on ordinary short / long builds | On grid short / long builds |
|---|---|---:|---:|---:|---:|
| Arm span | No check | ±5.2 cm | ±8.3 cm | 56 and 87% / 83 and 96% | 37 and 73% / 82 and 94% |
| Arm span | Wall height, done well | ±4.2 | ±6.2 | 57 and 86% / 69 and 93% | 42 and 75% / 75 and 92% |
| Arm span | Span mark, done well | ±1.9 | ±3.0 | 72 and 92% / 81 and 95% | 64 and 86% / 79 and 94% |
| Arm span | Span mark, done badly | ±3.8 | ±6.2 | 83 and 95% / 75 and 93% | 81 and 92% / 75 and 93% |
| Hip to ankle | No check | ±2.9 | ±4.5 | 46 and 82% / 78 and 95% | 14 and 55% / 78 and 96% |
| Hip to ankle | Wall height, done well | ±2.4 | ±3.8 | 44 and 84% / 62 and 89% | 7 and 55% / 52 and 93% |
| Hip to ankle | Hip bone, done well | ±2.5 | ±3.9 | 51 and 84% / 76 and 94% | 22 and 60% / 76 and 95% |

So "about 1 in 5 fall outside" is true today only at about ±5 cm for arms and ±3 cm for legs, and only across everyone together.
It fails people with short arms or legs: about half of ordinary short-legged people fall outside.

The widening formula adds a 3.1 cm height error to the app's own range, giving ±6.0 and ±3.0 cm. It holds 86% and 82% at the
80% level, and 97% and 95% at the 95% level. For adults over 60 it holds 79% and 75%. It is not built into the app; that would change what people see.

## Where the range says nothing beyond "average for your height"

Height alone gives about ±6.2 cm for arms and ±3.0 cm for legs at 80%.

| Length | With | Half-width | Estimate on the right side of average | Range leaves the average out |
|---|---|---:|---:|---:|
| Arm span | Today | ±4.2 | 79% | 19% of people |
| Arm span | Today, widened | ±6.0 | 79% | 7% |
| Arm span | Span mark, done well | ±2.8 | 83% | 57% |
| Hip to ankle | Today | ±2.4 | 72% | 10% |
| Hip to ankle | Today, widened | ±3.0 | 72% | 2% |

An honest range is **too wide** for:

- telling someone their legs are long or short for their height;
- telling someone their arms are long or short, without a span mark;
- squat, deadlift or equipment advice based on a person's own lengths.

The estimate itself still beats average, so it is good enough to **draw a figure**. With a good span mark, the range can also
support a statement about arm span for just over half of people. Nothing tested supports a statement about legs for most people.

## If real photos read worse

We added independent error so that total scan error grew by a quarter and by a half, without telling the app. Typed heights
are as adults 18–59 report them. We set this test before seeing its results.

| Ordinary people | As drawn | × 1.25 | × 1.5 |
|---|---:|---:|---:|
| Arm RMS, in today's 80% range | 4.3, 70% | 4.6, 66% | 5.0, 63% |
| Leg RMS, in today's 80% range | 2.4, 70% | 2.5, 67% | 2.7, 64% |
| Widened arm range, 80% / 95% | 86 / 97% | 82 / 96% | 79 / 94% |
| Widened leg range, 80% / 95% | 82 / 95% | 79 / 94% | 76 / 92% |
| Span mark, arm change, well / badly (−2 cm) | −2.28 / −0.90 | −2.52 / −1.12 | −2.77 / −1.35 |
| Wall height, arm change, well / badly | −1.07 / −0.28 | −0.97 / −0.26 | −0.89 / −0.23 |
| Hip bone, leg change, well / badly | −0.33 / −0.04 | −0.36 / −0.08 | −0.39 / −0.13 |

No verdict on a check changes. The widened range keeps its 80% promise throughout. At × 1.5 its 95% range slips just below
the 93% floor for legs (92%). This test was added, before its results were seen, as something a pass must survive, so the widened
range does not fully pass.

## The rule

Written before any check was scored. A check passed for a length only if, done well **and** done badly:

1. RMS fell on both ordinary people and the grid, with the 95% interval below zero. The gain had to reach 0.3 cm overall or 0.5 cm in the worst group, and beat unlimited extra stands.
2. No sex, height, span, leg or BMI group was clearly worse, including when typed height was already exact.
3. The 80% range held 75–88% of ordinary people, and no group's coverage clearly fell.
4. Recorded people were not clearly worse.

A change to ranges alone had to meet point 3 and hold 93–97% at the 95% level. Intervals are 2,000 paired resamples of people, or of scenes on the grid.
No held or fresh person was used.

## What is known and what is assumed

- **Sitting height's error is mostly assumed.** The one study found gives only a correlation in the part we could read.
- **No study of people marking their own arm span was found.** Its error is our assumption. This is the number that decides the best check.
- **Effort was not timed.** The minutes are guesses.
- **Hip-bone and inseam errors** were partly read off published charts and rounded.
- NHANES measures a different population from soldiers. We assume height error does not depend on arm or leg proportion.
- Only real people with a tape can settle three things: how well they mark their own span at home, how wrong the height they type
  into this app is, and whether real photos read as well as drawn ones. About 30 people who mark their own span and are then measured by
  someone trained would settle the first. Hip to ankle also needs a joint-centre reference, which a tape cannot give.

## Sources

| Source | Used for | Licence |
|---|---|---|
| [NHANES](https://wwwn.cdc.gov/nchs/nhanes/) `P_DEMO`, `P_WHQ`, `P_BMX`, `DEMO_L`, `WHQ_L`, `BMX_L` | Typed-height error | US government public-use files, [statistical use only](https://www.cdc.gov/nchs/policy/data-user-agreement.html) |
| [ANSUR II](https://www.openlab.psu.edu/ansur2/) | Ordinary people, their own reported heights, tape against leg | US government public release |
| [COMFI](https://zenodo.org/records/18163808) | Recorded people | CC BY 4.0 |
| [MHR](https://github.com/facebookresearch/MHR) | Drawn bodies | Apache 2.0 |
| [Adults measured at home with a tape, a helper and a video coach](https://doi.org/10.1038/s41598-023-50790-1) | Wall height: limits −2.9 to +3.9 cm | CC BY 4.0 |
| [Ghosh-Dastidar et al.](https://pmc.ncbi.nlm.nih.gov/articles/PMC7264073/), 50 people guided by video | Wall height: +0.3 cm, SD 0.5 | CC BY-NC-ND 4.0, facts only |
| [Parents using a stadiometer at home](https://doi.org/10.3389/fdgth.2025.1548607) | Wall height: mean miss 0.7 cm | CC BY 4.0 |
| [Caregivers measuring a child with a tape](https://doi.org/10.1186/s12874-022-01669-8) | Wall height, done badly: SD 2.0 cm | CC BY 4.0 |
| [Yoon and Radwin 1994](https://www.ergo.wisc.edu/wp-content/uploads/sites/673/2020/05/Yoon-and-Radwin-1994.pdf), 103 women | Inseam about +2.8, SD 6; waist height about −0.3, SD 3 (read off charts) | © HFES, facts only |
| [US Health Examination Survey 1960–62](https://stacks.cdc.gov/view/cdc/12594), Series 11 no. 8 | Tall against relaxed sitting height: 1.5 in in men, 1.1 in in women | US government report |
| [Tehard et al. 2002](https://doi.org/10.1016/S0002-8223(02)90381-0), 152 women ([author copy](https://inserm.hal.science/inserm-00174519)) | Own against technician's sitting height: correlation 0.56. Abstract only; the full paper could not be opened | © publisher, facts only |
| [Ballester et al. 2018](https://proc.3dbody.tech/papers/2018/18132ballester.pdf), 32 people at home | Inseam +4.8 cm; 46% needed help | Copyright, facts only |

## Reproduce

Needs the bench work folder (`data`, and `types-dev` with its saved baseline from [Body types](BODY-TYPES.md)), the drawn ordinary people and the six NHANES files in one folder. It also needs Python with numpy, scipy and pandas.

```sh
python3 anchor_natural.py "$work" "$natural" 0 400   # draw them, then read with vision.swift
python3 anchor.py "$work" "$natural" "$nhanes" --real "$recorded"
python3 anchor_sitting.py "$work" "$natural" "$nhanes" --real "$recorded"
```

`anchor.py` first replays the app's saved answers and stops if they differ. It then prints every table, including all groups and intervals.
