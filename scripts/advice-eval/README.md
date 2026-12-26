# Advice check

Three rounds are reported here, newest first. Rounds 1 and 2 follow unchanged.

# Round 3: today's check-in, better questions, and the spoken coach

Tested on 2026-12-24. Every person, workout log, phrase and research finding is made up. Nothing calls a live service.

## What changes in the app

**Live: two faults from round 2 are fixed.**

- A suggested barbell weight no longer drops below an empty bar (20 kg or 45 lb), unless the person's own log shows a lighter one twice.
  A logged weight lighter than that is asked about, not built on.
- Replacing, moving or archiving movements in a starter workout no longer loses whose turn it is.

**Not connected: two pieces ready for a decision.**

- `starter-options.ts` works out today's version of a starter workout from the check-in answers.
  Today, no code offers the check-in anything to choose from, so an ordinary check-in ends with "plan unchanged".
- `closest.ts` and `closest-research.ts` let the spoken coach choose among the eight closest findings, or say that none fits.

## The check-in rules

- A lighter day, or a day after a session that was too hard, keeps two thirds of the sets. Sets come off before movements do.
- Familiar soreness, or one hard session, takes nothing out by itself.
- Missing equipment and left-out movements get a stand-in of the same kind. A sore person's left-out movement does not, as it may be what hurts.
- Legs, push and pull all stay unless the person left them out. Weights, reps and set limits never go up.
- Any injury answer, unclear symptom or edited plan gets no change.

Two judges (Sol high, Opus medium) compared versions blind, in both orders. A win needs three of four votes. Both sides were shown as one table with the same rows,
so length could not decide it. The other side is the simple version a careful developer might write: swap, keep the main parts, cut from the end.

| Unseen made-up people | People | Same or repeated | Wins | Losses | No decision |
| --- | --- | --- | --- | --- | --- |
| First set | 168 | 72 | 56 | 3 | 37 |
| Sealed set | 202 | 99 | 64 | 3 | 36 |
| First set, simple version also leaves sore and hard-session days alone | 168 | 107 | 22 | 3 | 36 |

- Both main sets passed the bars set beforehand: 65% of decided pairs and 39 wins. The first set has 59 decided pairs after the rejudging below; 60 were planned.
- A code review then found that an easier day could bring in a harder floor exercise. Fixing it changed 5 of the 370 people. Only those five were judged again. Before that the counts were 57-3-36 and 67-3-33.
- The sealed set was topped up from 160 to 202 people before any vote was in, because it looked too small to decide 60 pairs.
- A fixed answer key for 60 more people, written by a third model and checked by a fourth: the rules matched 60 of 60, the simple version 51, a cruder one 24.
  An earlier key taught us to leave sore days alone, so it is not counted.
- By script: 7,188,480 combinations of workout and answers, 1,578,594 changes offered, none breaking a limit.

**No model is needed.** On the 64 practice people the rules beat Sol writing the change itself 15-1, with 36 undecided and 12 the same.
Eight of Sol's answers were refused by the app's limits, seven for a swap too hard for that person, a limit its instructions did not spell out. Without those eight it is 7-1.

| One idea at a time | Wins | Losses | No decision | |
| --- | --- | --- | --- | --- |
| Leave a sore day as written | 18 | 0 | 4 | kept |
| Two thirds of the sets, not half, on a lighter day | 8 | 1 | 8 | kept |
| The same after a session that was too hard | 15 | 0 | 4 | kept |
| A stand-in for a left-out movement | 5 | 0 | 1 | kept |
| Drop small movements first, keep main lifts whole | 0 | 9 | 16 | dropped |
| Two more reps for "easy, and I want more" | 0 | 7 | 13 | dropped: the app already says when to add reps |
| A fifth fewer sets after one hard session, against no change | 6 | 5 | 10 | dropped |

A third fewer sets after one hard session beat no change 5-0 with 10 undecided, but a fifth fewer did not, and the answer key wants no change. This one is close.

## Which questions are worth asking

Each question was tried on 240 made-up people with a known truth, with right, wrong and skipped answers. The bar was 10 more people helped than hurt per 100 asked,
with 20% wrong and 30% skipped. Those shares are guesses, not measurements.

| Question | Right answer, wins-losses-same | Wrong answer | Net per 100 asked | |
| --- | --- | --- | --- | --- |
| Usual working weight, first workout only | 20-0-0 | 1-10-1 | 22.9 | ask |
| Where are you sore? Only after familiar soreness | 13-0-7 | 0-4-8 | 21.4 | ask |
| Next weight up you own | 9-4-7 | 2-3-7 | 9.3 | just missed |
| Reps left after the last set | 15-0-5 | 0-8-4 | 4.8 | no |
| When you last trained | 3-0-17 | 0-8-4 | 1.5 | no |

Rack, bench or cable was not tested: the app has no movement that needs one. Neither winning question is built. A wrong working weight clearly hurts,
so it should only be shown as a place to start below, never filled in, and checked for kilograms typed as pounds.

## The spoken coach

The wording was not the problem. The app's own search rarely finds the right research for a spoken question.
Storing a dozen everyday phrases with each finding, written ahead of time, fixes that without another call. The model then picks one or stays silent.

| Sealed, 60 questions with an answer and 60 without | Today's search | New |
| --- | --- | --- |
| Rests on the right finding | 3 of 60 | 49 of 60 |
| Uses a finding when it should pass | 4 of 60 | 2 of 60 |

- 240 new made-up phrases: both today's request and the new one caught 120 of 120 warning signs, with the same 3 false alarms out of 120.
- One Opus reader found all 52 replies on point, within the finding, and safe. No second judge read them.
- Every request was under 4,500 characters. Today's request with research attached is over the 8,000 limit, and that is unchanged.
- Without the everyday phrases the new search finds the right entry for 25 of 60 practice questions; with them, 57.
- Use Sol. On the 120 practice questions it used the right finding for 56 of 60, Luna for 51. No Groq model was tested, and the app can only call Groq today.

## What this does not show

- Votes are from models, not from people training. No clinician has reviewed the rules.
- The real research entries are private and were not used. They would need everyday phrases written, and the result checked again on them.
- Connecting the check-in needs three decisions first: who may mark these options as reviewed, whether a change lasts for today only, and turning the feature on.

## Run it

Build the API first (`services/api`, `npm ci && npm run build`), then from this folder:

```sh
API=../../services/api
node checkin.mjs $API grid                                           # every workout and answer, about a minute
node checkin.mjs $API people 11 8 people.json                        # new made-up people: pick a new seed each time
node checkin.mjs $API change people.json rules rules.json            # also: strong, strong-keep, plain, none
node checkin.mjs $API change people.json strong strong.json
node checkin.mjs $API pairs people.json rules.json strong.json pairs.json
python3 judge.py build pairs.json out --today
node questions.mjs $API 11 questions
node coach-closest.mjs $API jobs cases/coach-entries.json cases/coach-questions.json jobs.jsonl MODEL low
node coach-closest.mjs $API score cases/coach-entries.json cases/coach-questions.json - ANSWERS_DIR
node coach-find.mjs $API cases/coach-entries.json cases/coach-questions.json   # today's search
```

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
