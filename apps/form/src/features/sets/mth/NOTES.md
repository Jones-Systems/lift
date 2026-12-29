# Help from a real trainer: ten takes

Someone coming back to exercise meets a movement they don't know (here the Romanian deadlift) and wants a person to teach
it. Open `?gallery=1&page=set-mth&chrome=0&v=1` to `v=10`. Add `&state=<name>` for a moment (names are the `states` list at
the top of each `V*.tsx`), `&text=ax2` for large text, `&motion=reduced` for no motion.

Trainers A to D, what they say, prices, times and checks are samples. Nothing is sent, booked or stored. Dashed "Preview:"
buttons stand in for time passing.

| | Idea | Starts | Who chooses | One or ongoing | From the app's coach to a person, and back |
| --- | --- | --- | --- | --- | --- |
| 1 | Ask in the middle of a set; the first free trainer answers while the workout goes on around the wait | During | First one free | One question | The cue line changes and says who it is from |
| 2 | Film one set, mark the unsure moment, get notes on those moments | After | You, from three | One set | Trainer's cues stand above the app's, both labelled |
| 3 | A trainer joins a workout you already planned; the call happens on the set screen, with what they say also written | Before, then during | You, from who is free then | One call, again if you like | Their cue and weight land in the set as you accept them |
| 4 | The app's coach says what it can't do, writes an editable handover note and steps out | Any time | Coach suggests, you can swap | One conversation | The screen changes tone; the coach returns with a list of changes |
| 5 | Finish one sentence, get one person, who writes every Sunday | Between | Matched | Ongoing | Coach uses accepted cues and never writes in their name |
| 6 | Read three explanations without names, keep the one that makes sense, then see who wrote it | Before | You choose the answer | One, then as you like | The trainer's words replace the app's cue |
| 7 | A trainer is at your gym for one hour a week; hold ten minutes of it or walk up | Between | Whoever is there | Ten minutes, any week | The app reorders the workout round it, goes quiet, then shows notes to accept |
| 8 | Flag sets with one touch, send them together, accept proposed changes one by one | After | You, fastest or best fit | One review | Changed numbers carry the reviewer's letter |
| 9 | Four paid-one-at-a-time steps with checks, until you do the lift alone | Over weeks | You compare | Ongoing, with an end | Some checks are a person's, some are counted by the app |
| 10 | A guest pass for a trainer you already know, with a live view of what they see and a log | Any time | You already know them | As long as the pass | The guest's cue is labelled; ending the pass keeps or removes it |

## Patterns learned from elsewhere

- 1: asking at a pharmacy counter. 2: comments on moments of a film edit. 3: booking a table, time first. 4: a written
  handover at a shift change. 5: a teacher's comments on homework. 6: choosing a translation by reading the same page.
  7: a teacher's open hour. 8: line-by-line review of work. 9: driving lessons signed off skill by skill.
  10: guest keys for a building.

## Useful things nobody asked for

- 1: the workout moves a known movement forward while the question waits, with Undo.
- 2: blur my face, leave out the sound, and a trainer who can't see enough asks for a new clip without charging.
- 4: every line of the handover note can be taken out, and it goes with you to the next person.
- 3: everything the trainer says on the call is also written on the screen.
- 7: the app puts the workout in an order where the movement falls into your ten minutes; and "You can walk away at any
  time", with a route for "I felt uncomfortable".
- 9: the finish line: after step four the trainer no longer sees your sets.
- 10: what they opened and when, and a pass that closes when a second phone uses it.

## What each take assumes about how trainers are checked

This is an open business question. Nothing here is decided; `CHECKS` in `data.ts` holds the wording each version shows.

1. Form employs a small group and sets their hours; ID and teaching certificate seen; a second trainer reads a share of answers.
2. ID and certificate seen; a test review of sample videos first; videos open only inside Form.
3. Independent trainers with their own hours; ID, certificate and insurance seen and looked at again each year.
4. Trainers on the team that writes the app's cues; ID and certificate seen; they may correct the app's coach.
5. ID, certificate and two references; a limited number of people each; Form asks after a month.
6. ID and certificate; a second trainer reads every answer first; nobody pays to be shown first.
7. ID, certificate, insurance and first aid; the gym knows them, and other people are around.
8. ID and strength-coaching certificate; three test reviews; no earnings from selling anything else.
9. ID and certificate; they showed Form how they teach the lift; one outline for all, so a change of trainer works.
10. Form checks nobody. The person brings someone they know, and the pass says so.

Other open questions: who pays the trainer and when, what happens to films, who answers a complaint, which countries.

## Rules kept in all ten

- A round mark with a letter is a person, a square mark with an F is the app, and words say so each time.
- Need, person and price are settled before anything is booked. Changing one asks for a new yes (`reducer` in `data.ts`).
- "Something hurts" always leads away from the trainer to a clinician.
- The 3D person is the app's own figure in calm clothes; it shows only where seeing the movement helps.

Newsreader is used under the SIL Open Font License (`assets/Newsreader-OFL.txt`).
