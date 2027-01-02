# A brighter second try after a weak photo

**It passed.** When today's photo has a weak point, one more burst with a brighter exposure cut visits with no arm reading **from 20 to
7 of 200**. It still worked when the phone managed only half the brightening (20 to 9). Nobody lost a reading, and no group got
clearly worse.

**The brightness is what helps.** A second try at the same exposure only got from 20 to 17.

Next comes one test on the sealed held people. Nothing in the app has changed.

[CAPTURE.md](CAPTURE.md) found that exposing for the person rescues most failed scans of the darkest drawn skin, but harms some
lighter-skinned people when the phone misjudges them. Brightening only after a photo fails looked better, but that idea came
after seeing the results. This is the test on people nobody had drawn. Everyone here is drawn. No one was photographed.

## Results

697 photos decide the result. No arm reading, main group, 200 people with two stands:

| Second try | No arm reading | Change, points | Arm readings rescued | Lost |
|---|---:|---:|---:|---:|
| None (today) | 20 | | | |
| Full | **7** | −6.5 [−10.0, −3.5] | 13 | 0 |
| Half | **9** | −5.5 [−9.0, −2.5] | 11 | 0 |
| One stop too far | **4** | −8.0 [−12.0, −4.5] | 16 | 0 |
| Not brighter (extra photos) | 17 | −1.5 [−3.5, 0.0] | 3 | 0 |

Of the 20, 17 had a weak point. The other three failed for reasons a brighter photo can't fix, such as arms out of place.

| Bias / RMS / 90th-percentile miss, cm | Today | Full | Half | One stop too far |
|---|---:|---:|---:|---:|
| Arm span | +0.10 / 3.41 / 5.71 | −0.01 / 3.38 / 5.69 | +0.03 / 3.41 / 5.70 | −0.04 / 3.39 / 5.69 |
| Hip to ankle | +0.38 / 1.77 / 2.90 | +0.35 / 1.74 / 2.81 | +0.35 / 1.74 / 2.79 | +0.34 / 1.74 / 2.85 |
| Ranges hold, arm / leg | 79% / 81% | 81% / 81% | 80% / 81% | 80% / 81% |
| Rescued only, arm / leg RMS | | 3.04 / 1.36 | 3.68 / 1.32 | 3.21 / 1.39 |
| Rescued ÷ others, arm | | 0.89 [0.52, 1.28] | 1.08 [0.61, 1.64] | 0.94 [0.66, 1.23] |

| No arm reading | Today | Full | Half |
|---|---:|---:|---:|
| Tone 5 (20 people) | 0 | 0 | 0 |
| Tone 6 (60) | 4 | 3 | 3 |
| Tone 7 (120) | 16 | 4 | 6 |
| Black or dark brown hair (183) | 15 | 6 | 6 |
| Grey hair (17) | 5 | 1 | 3 |
| Up to 155 cm (9) | 3 | 0 | 2 |

**Every line of the rule passed**, including for people up to 155 cm. No one in that group who was measured both times changed.

### Brighter, or just again?

Both versions use the same later moment. How to read this was written down before the photos came back.

| Against a second try that was no brighter | No arm reading, of 200 | Weak photos still unreadable, of 49 |
|---|---:|---:|
| Full | 17 → 7, −5.0 points [−8.5, −2.0] | 37 → 17, −41 points [−57, −23] |
| Half | 17 → 9, −4.0 points [−7.0, −1.5] | 37 → 23, −29 points [−45, −12] |

### When light isn't the problem

- **Lighter skin:** all 40 people got a reading today. Three of their 80 photos had a weak point and were taken again. Nobody lost
  a reading, even one stop too far.
- **A hidden hand:** 19 of 20 photos had a weak point and were taken again. **None turned into a false arm reading**, even one
  stop too far.

### Light hair

A separate group of 18 people with tones 6–7 and light brown, blond or grey hair had only 3 weak photos in 36. No-result visits
went from 3 to 2. That is too few to say anything.

## How it works

1. Take today's photo and read it as the app does, with the shadow lift.
2. If any of the 13 points is missing or scores under 0.40, take one more burst of the same stand, brighter.
3. Use the second burst for that stand. Otherwise keep the first. A weak first photo gives no reading today, so nothing is replaced.

The app can't tell why a point is weak, so it also tries again when light is not the cause.

| Second try | Extra exposure |
|---|---|
| Full | Until skin is mid-grey, up to 2 stops. The meter is off by half a stop (one standard deviation). Never darker |
| Half | Half of that |
| One stop too far | Full plus 1 stop, with no limit |
| Not brighter | None. Shows what a plain second try does |

The second try is a later moment: the body sways a little and the noise is new. Brightening is charged twice, as noise × 2^stops
and as a longer shutter's blur. Every photo has an ordinary room's noise. CAPTURE.md gives the sources.

## People

- **New people.** 258 from the development half of ANSUR II. None is in a set in `scans.py`, the 140 in NO-RESULT.md or the 648
  in `types-dev`. The sealed half of the stress split was left out whole.
- **Main group: 200 people, two stands each.** 20 have tone 5, 60 tone 6 and 120 tone 7, because that is where photos fail. So its
  no-result rate is **not** the rate for the public.
- **A third are women.** Only 107 unused women were left. All nine unused people up to 155 cm are in the main group.
- **Lighter skin: 40 people, tones 1–4, two stands.** Twenty of them were also drawn once with a screen in front of one hand.
- **Hair now goes with skin.** Before, colours were drawn evenly.

| Tone | Black | Dark brown | Light brown | Blond | Grey |
|---|---:|---:|---:|---:|---:|
| 1–2 | 5% | 25% | 35% | 20% | 15% |
| 3–4 | 20% | 45% | 20% | 5% | 10% |
| 5 | 65% | 25% | 0 | 0 | 10% |
| 6–7 | 80% | 10% | 0 | 0 | 10% |

This mix is our judgement, apart from grey. At 50, 6–23% of people are at least half grey, and people of African and Asian descent
have less grey hair than white people of the same age ([Panhard et al., 2012](https://pubmed.ncbi.nlm.nih.gov/22716034/)).

## The rule, written before drawing

1. Full and half: visits with no arm reading fall by at least a third, with the interval below zero.
2. Full, half and one stop too far: nobody loses a reading.
3. Full, half and one stop too far: no group of eight or more has an interval wholly above zero. People up to 155 cm were named in advance.
4. Full and half: rescued readings have at most 1.25 × the RMS of the others, or the interval on that ratio includes 1.
5. Full and half: 80% ranges hold 75–88%.
6. Lighter skin and hidden hands, full and one stop too far: nobody loses a reading, and at most one hidden-hand photo gains one.

Fewer than four rescues can't pass, because three in 200 can't clear zero.

## How much this sample can show

- **Failures: enough.** Eleven or more rescues, where four was the least that could pass.
- **Accuracy of rescued readings: only roughly.** With about 12 rescues, we would reliably notice only an error about twice as
  large as everyone else's. Here it was about the same.
- **Small groups: weak.** Nine people are up to 155 cm and 17 have grey hair.

## Cost to the person

No extra steps. About one second more, while they are still standing there, for about one stand in eight in this mostly
dark-skinned group and one in 27 with lighter skin. The second isn't measured: it is the length of today's burst, and the phone
also needs a moment to change its exposure.

## What this does not show

- **No real person or phone was tested.** Drawn faces are plain, and the light meter and noise are models. The app would have to
  find the skin to meter it, on people it has just failed to read.
- In most weak photos the meter asked for its full 2 stops, so a fixed step might do as well. That wasn't tested.
- iPhones already adjust exposure for faces they find. If that works on dark skin at 3 m, the real gain is smaller.
- The other photos in a real burst were not drawn. Each burst is one photo here.
- The darkest-skinned people still fail more often than others: 4 of 120 against none of 60 with tones 1–5.

## The held test

The rule, its numbers and the code are frozen. These steps draw the sealed stress bodies, so only the coordinator should run them,
once. Use new folders outside the checkout.

```sh
python3 -B retake.py first "$work" "$out/first" main,pale --set types-held --open-held   # 480 photos
(cd "$out/first" && "$work/vision" jobs.jsonl seen-0.jsonl)
python3 -B retake.py again "$work" "$out/first" "$out/again"                              # four per weak photo
(cd "$out/again" && "$work/vision" jobs.jsonl seen-0.jsonl)
python3 -B retake.py score "$out/first" "$out/again"                                      # prints PASS, FAIL or TOO SMALL
```

`score` takes any folders that hold photos' truths (`scans-*.jsonl`) and readings (`seen-*.jsonl`).

- **One line differs, as written beforehand.** The ranges have never held 80% on stress bodies. There they must fall by no more than 5 points.
- **Hidden hands are not drawn** for stress bodies.
- If `score` says a plain second try does about as well, treat that as a reason not to build it, even after a pass.

## Reproduce this page

The same commands, with `first` for `main`, `pale,hidden` and `lighthair --people 18`, and without `--set`. The `again` step for the
main group was run as `--tries full,half,over` and then `--tries again`. Vision can differ slightly between runs.
