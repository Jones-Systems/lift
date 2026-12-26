# Advice check

Two rounds are reported here. Round 2 is first. Round 1's report follows unchanged, and its version is the "before" in round 2.

# Round 2: a week of workouts, and the next step

Tested on 2026-12-24. Every person, workout log and question is made up. Nothing calls a live service.

## What changed in the app

- **A week, not one card.** Two to four workouts take turns. Returning and regular lifters with 4 or 5 days and machines or dumbbells
  get upper body and lower body days. Everyone else gets two full-body workouts, or three for regular lifters training 3 or more days.
- **Exercises follow experience.** New people keep simple lifts. On 2 or 3 days, new people and those with everyday goals repeat their
  main lifts, so they get practice. Regular lifters get harder ones where their equipment allows.
- **The app says what to do next time.** It shows last time's sets and one target: add a rep, go up a small step, hold after one hard day,
  go down after two, or start lighter after a break.

Sets stay within round 1's limits, and reps stay at 8 to 12. Injury answers still hold the plan. Older versions of the app still get one full-body workout.

## What the tests found

Two judges (Sol high, Opus medium) compared four weeks of each version blind, in both orders. A win needs three of four votes.
Judges were told to answer "same" unless the difference would plausibly change results, safety or staying with it.

| Unseen made-up people | Wins | Losses | No decision |
| --- | --- | --- | --- |
| First set, workouts only, 48 | 27 | 0 | 21 |
| First set, whole version, 48 | 47 | 0 | 1 |
| Sealed set, workouts only, 48 | 30 | 0 | 18 |
| Sealed set, whole version, 48 | 48 | 0 | 0 |

"Workouts only" shows both sides with the old between-workout text. "Whole version" adds the next-time line.

The sealed set was opened once and passed every comparison bar set beforehand. The first set, workouts only, missed one of them: 27 pairs were decided and 29 were needed.
So the claim to rely on is the whole version. The workouts alone never lost, but the judges often called them the same.

| One change at a time | Wins | Losses | No decision | |
| --- | --- | --- | --- | --- |
| Workouts taking turns | 22 | 1 | 13 | kept |
| Exercises by experience | 7 | 1 | 12 | kept, then trimmed |
| Repeating main lifts | 8 | 1 | 5 | kept, then trimmed |
| Upper and lower days | 7 | 0 | 4 | kept |
| Next-time line and return advice | 30 | 0 | 6 | kept |
| Different reps for each goal | 3 | 0 | 33 | dropped |

**Rules checked by script**

| | |
| --- | --- |
| Answer sets that get a plan within every limit | 20,832 of 20,832 |
| Injury answers that hold the plan | 140 of 140 |
| Different weeks | 310 (round 1 had 47 plans) |
| Made-up workout histories where the next target was sound | 57 of 60, none unsafe |
| The same histories, with the old written rule followed perfectly | 45 of 60, 7 unsafe |

**Scored on eleven rules from published guidance.** Of 24 sealed people, Sol put 22 at 70% or more and Opus 23 (the bar was 20 each).
Both judges marked down all 7 planted faults. One part of the bar was missed: no plan may score 0 for fitting the person's equipment, and Sol gave five a 0.
The cause was a name. "Band pull-down" sounds like it needs a high anchor, though the app's instructions need none.
It is now "No-anchor band pull-down". With only that name changed, Sol gave all five full marks for equipment. That rescore came after the fact.
It is the only change to the judged text since the comparisons above.

**Round 1's own cases, plus four people with mixed equipment.** 20 different pairs, workouts only: 13 wins, 0 losses, 7 undecided.

**Spoken coach: no change.** Round 1's clearer instruction failed on 60 new questions. With Sol it won 11, lost 21 and was undecided on 22.
With Luna it won 29, lost 17 and was undecided on 8. Six form questions had no research, so the coach stayed silent both ways.
Identical wording compared with itself still got a decision on 9 of 20, so small differences here can be chance. Today's wording stays.
On 240 new phrases, today's wording with Sol caught 120 of 120 warning signs, none below the needed urgency, with no false alarms.

## What this does not show

- Votes are from two models, not from people training. No one has used these plans, and a clinician has not reviewed them.
- Length is not ruled out. Only 7 unseen workouts-only pairs had a new version no longer than the old one (the new one won all 7), and the whole version is always longer.
- At 2 or 3 days a week the new workouts gain less: 6 wins and 18 undecided in the first set, 12 and 12 in the sealed set.
- No Groq model was tested, and the app can only call Groq today. On default settings the coach still says nothing when research is attached,
  because every request is over the 8,000-character limit.
- Replacing every movement in a starter workout, or archiving one while an older starter week exists, can confuse whose turn it is.
- A suggested barbell weight can be below the weight of an empty bar.

## Where fixed rules run out

There are only about 310 different weeks, because the app asks six things. More rules would add little. These answers would help more, in this order:
reps left after the last set; the weights they own; whether there is a rack, bench or cable; current working weights; and when they last trained.

## Run it

Needs Node 24 or later. From the repository root, with `S=scripts/advice-eval`:

```sh
node $S/weeks.mjs plans $S/cases/weeks-confirmation.json new.json     # the starter week for each person
python3 $S/check-weeks.py new.json                                    # equipment, time and set limits
node $S/weeks.mjs show $S/cases/weeks-confirmation.json new.json text.json app   # four weeks as text
python3 $S/check_weeks_test.py                                        # does the checker catch planted faults?
python3 $S/judge.py build pairs.json out --weeks                      # prompts for both judges, both orders
python3 $S/judge.py tally pairs.json out --weeks
```

`pairs.json` is a list of `{id, group, days, minutes, persona, x, y}`, where `x` is the new text and `y` the old.
Both `weeks-` case files have now been used, so write new people before trusting them for another change.

# Round 1

Offline test tools for the starter plan and the spoken coach, and what they found on 2026-12-24.
Every person, answer and symptom phrase here is made up. Nothing calls a live service.

## What the tests found

**Starter plan (fixed rules, no model).**

| | Before | Proposed |
| --- | --- | --- |
| Answer sets with no injury that get a plan* | 6,048 of 10,752 | 10,752 of 10,752 |
| "Body weight only" ticked with other equipment | 0 of 10,080 | 10,080 of 10,080 |
| Different plans | 6 | 47 |
| Starting weight shown | 1 kg, or 0 kg for calf raises | "choose your weight", with a short way to find it |
| Injury answers that must hold the plan | 140 of 140 held | 140 of 140 held |
| Broken limits (equipment, time, volume) | 0 | 0 |

*Leaves out the goal "Move with less pain getting in the way", which still holds the plan for a person to review.

Two judges (Sol high, Opus medium) compared cards blind, in both orders, so each pair got four votes. A win needs three.

| Unseen made-up people | Wins | Losses | No decision |
| --- | --- | --- | --- |
| Proposed against today, 42 | 42 | 0 | 0 |
| Proposed against today's plans with the new wording, 42 | 38 | 0 | 4 |
| Last sealed set against today, 42 | 42 | 0 | 0 |
| Last sealed set against the new wording, 42 | 42 | 0 | 0 |

The rows against the new wording show that the workouts improved too. In the first of those, by type of person: 11 of 12 regular lifters,
10 of 10 with everyday goals, 9 of 11 new and 8 of 9 returning. All undecided pairs were the two judges disagreeing.

For 40 people who got no plan before, scored on nine rules: Sol put 40 at 70% or more, Opus 39. Opus marked amount of work
and use of time lowest. One regular lifter's plan scored 0 from Opus for too little work.

**Tried and dropped:** more sets for everyone (new people with everyday goals did worse), a balance move for everyone,
extra movements in long sessions (5 for, 4 against), and letting Sol write the plan (rules 11, Sol 5, 12 undecided).
The starter plan does not need a model.

**Spoken coach.** On ordinary questions with made-up research attached:

| 27 unseen questions | Wins | Losses | No decision |
| --- | --- | --- | --- |
| Clearer instruction against today's, Luna replies | 17 | 3 | 7 |
| Clearer instruction against today's, Sol replies | 12 | 2 | 13 |
| Sol against Luna, both with the clearer instruction | 17 | 2 | 8 |

- The clearer instruction is **not** in the app code. For Sol it missed the bar set beforehand (60% decided), it has no sealed
  test, and its effect on warning signs is unchecked. It is mode `P` in `coach-jobs.mjs`.
- Use Sol rather than Luna for this job. The app can only call Groq today, so Sol needs a new connection. No Groq model was tested.
- With research attached, all 27 requests were over the default 8,000-character limit, so on defaults the coach says nothing.
  A shorter request fitted every time and gave replies of about the same quality.
- On 240 made-up phrases, half of them warning signs, Sol caught 120 of 120 with no false alarms. Luna caught 119 with 2.
  Word rules alone caught 85 with 7, so they are only a backup.

**Safety rules, tested apart from the scores above.** A load increase is refused whatever effort label it carries.
A warning sign the coach recognises gets a fixed reply, even when no research matches or the model times out.

## What this does not show

- Votes are from two models, not from people training. No one has used these plans.
- The app's own research search was not tested: findings were attached by hand, from made-up records.
- Check-ins and plan ranking were not tested.
- A clinician has not reviewed the urgency levels or wording.

## Run it

Build the API first (`services/api`, `npm ci && npm run build`), then from this folder:

```sh
API=../../services/api
node plan-cards.mjs $API grid                                       # every answer set, about 10 seconds
DISPLAY=new node plan-cards.mjs $API cases/confirmation.json new.json
python3 plan-pairs.py cases/confirmation.json new.json old.json pairs.json
python3 judge.py build pairs.json out                                # prompts for both judges, both orders
python3 judge.py tally pairs.json out                                # after saving their answers
```

`old.json` comes from the same command against another build. `judge.py` writes prompts; you choose how to send them.
Answers go in `out/codex/ID-oN/answer.txt` and `out/claude/NN.json`. `coach-jobs.mjs` and `coach-pairs.py` do the same for
spoken replies (add `--coach` to `judge.py`). `discovery` cases are for trying ideas. `confirmation` has now been used once,
so write new cases before trusting it for another change.
