# ASQ: health and safety questions, and "see someone first"

Ten takes on one feature, for the web gallery: `?gallery=1&page=set-asq&chrome=0&v=1` to `v=10`. This is a web set. The 3D
person in version 10 needs WebGL; without it the same questions stand on their own.

**Drafts only.** This is not a validated screening form. The questions are Form's own words and copy no published
questionnaire. A qualified clinician must approve the questions, the wording, which answers hold workouts, and what someone
may do while they wait, before any of this is used.

## The ten ideas

| | Style | Idea | Where it lives |
| --- | --- | --- | --- |
| 1 | Standard | Check off what is true on one page; the button says what will happen before you press it | Last step before the plan |
| 2 | Standard | Say it in one sentence; Form reads back what it understood and asks only about the rest | Coach |
| 3 | Standard | The plan comes first and asks, beside the movement each answer would change | Plan |
| 4 | Standard | A note for the doctor writes itself; filling in its blanks opens the plan | Today, as a note |
| 5 | Refined | A page of sentences about you: fill in the words, sign it, add to it later | A page of your own |
| 6 | Refined | Who looks after you, not what is wrong; then ask, talk, tell Form | Today |
| 7 | Refined | A line in time: now, this year, before; later only what is new | Today |
| 8 | Clinical | No illnesses to check off: six moments from an ordinary day, and the doctor's words use the same moments | Today |
| 9 | Clinical | One question with four honest answers, asked again in one line before every workout | Workout |
| 10 | Clinical | Head to toe on the 3D person, one tap for each place with nothing to say | Body |

Patterns learned from elsewhere: the running total in a checkout (1), typed sentences in calendars (2), marked places in
online contracts (3), pre-visit papers (4), signed statements with amendments (5), delivery tracking (6), policy renewal (7),
how a good first visit to a doctor starts (8), "nothing to declare" at customs (9), a physical therapist's body chart (10).

Useful things nobody asked for: the phone can be handed over with only the note showing (4); a way on when there is no
appointment soon (6); how often Form asks again is yours to choose (7); half
a year later each moment is set beside what you said last time (8);
a stopped workout keeps the time and the set for whoever sees you (4, 9).

## Rules every version shares (`state.ts`)

- Emergency signs come first and alone. The page after one uses `localStop` from `features/adaptive/safety.ts` word for word
  and looks the same in all ten.
- "Not sure" waits like a yes, and is written down as a question to ask.
- A yes that was sent cannot be edited away. Trying is noted, and nothing opens.
- Only what someone told the person opens workouts. Form repeats it and never says it itself.
- Deleting the answers keeps one fact without its reason: someone should see them first. Answers can always be deleted.
- A joint that has been like that for a while leaves its movements out. If it is new or worse, those movements wait and the
  rest stays open, as onboarding already says.
- While someone waits, the plan, their days, the articles and Coach stay open. No activity is suggested.

## For a clinician to decide

Which conditions hold every workout and which only some; whether "I already talked to them" is enough, and for how long; the
follow-up for a regular medicine; how often to ask again; the wording of the note; and whether the list of signs in a workout is
complete.

Getting out of breath is not one of the first questions today. It is only on the list of signs that stop a workout. Should it be
a first question, and should it hold workouts? Until that is decided, a sentence that mentions it in version 2 is never taken as
"none of these".

`fonts/` holds Newsreader (SIL Open Font License, see `newsreader-OFL.txt`).
