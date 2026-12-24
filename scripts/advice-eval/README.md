# Advice check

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
