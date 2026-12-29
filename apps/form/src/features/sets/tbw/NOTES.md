# Build your own workout or program: ten takes

Someone has a workout in mind and wants it saved, on a day, ready to start later. Saving never starts it.
Open one with `?gallery=1&page=set-tbw&chrome=0&v=1` (to `v=10`) and add `&state=<name>` for a moment in it.

| | Idea | Starts from | Who fills in the numbers | Weeks | States |
| --- | --- | --- | --- | --- | --- |
| 1 | Write it like a note | a blank page | you, in your own words; a line without numbers can stay open | same page, one growing number | start, blank, pasted, missing, when, saved, later |
| 2 | From your trainer's sheet | a photo that stays the original | the sheet; every unclear line asks | the sheet's own weeks | start, photo, cut, ask, read, missing, weeks, saved, later |
| 3 | Starts from a sentence | a sentence you can change word by word | Form, shown in the sentence | a clause at the end of the sentence | start, built, word, unsure, missing, weeks, saved, later |
| 4 | Collect it from what you have done | past days in Progress | your last real numbers | each time starts from the last one | start, some, mix, missing, when, saved, later, empty |
| 5 | Point at the body | parts of the body | one question about how a set should feel | a day and a length | start, body, chosen, part, feel, whole, missing, when, saved, later |
| 6 | Four places to fill | a short menu | a phrase for each place | one place grows, in dated editions | start, blank, some, choose, missing, words, weeks, saved, later |
| 7 | The week comes first | a title on a day | later, whenever you like | pencilled ahead | start, write, clash, day, inside, missing, weeks, saved, ahead, later |
| 8 | Fill the minutes | the time you have | drawn to scale, changed at the foot | the minutes are what is held | start, build, open, pair, over, missing, weeks, saved, later |
| 9 | Set the first and last week | movements in the order you tap | you, for two weeks; the rest is drawn between | the program is the page | start, pick, ends, week, missing, saved, later |
| 10 | Build from your own pieces | pairs and single movements you keep | kept inside each piece | trade a piece partway | start, new, build, edit, missing, weeks, saved, later |

## Patterns borrowed from elsewhere

- 4: a playlist, filled while you browse. 6: a set menu. 7: a trip planner, where a day can hold only a title.
- 8: a calendar, where things are as tall as their time. 9: animation tools, where you set two moments and the tool fills between.
- 10: shared components in design tools, and base recipes in recipe apps.

## New behaviors

- 4 notices what you really did and offers it as the next number, once, to take or leave.
- 7 lets a day be planned with only a title, and says so plainly when that day arrives.
- 9 redraws the line from what was really done, and asks whether the end stays or moves.
- 10 changes one piece in several workouts at once, and never one that is already done.

## What is real and what is not

- All data is invented and kept in memory. Nothing is saved, sent or started.
- The trainer's photo is a drawn stand-in. Reading it, and reading words, follows a short list of rules in `model.ts`.
- Times are estimates from sets, repetitions and rests, and are always shown as "about".
- The balance notes count sets in the workout. They promise nothing.

## Borrowed files

- `reorder.ts` follows the drag-to-reorder hook of the "Arrange today's workout" design.
- `person/` follows the 3D person of the layout studies and draws the app's own body and movements. It runs on the web only; elsewhere the picture is left out and the words carry the page. `body.tsx` puts the names of the parts beside that person and turns it round for the back.
- `assets/` holds Newsreader (SIL Open Font License, see `newsreader-OFL.txt`), used by the refined takes.

## Still a draft: what has been seen and what has not

All ten were opened in a browser at 402x874 and 375x667 in the version before the last fixes. Every page opened without an error, and no tap target was too small. The type check found one fault, which is fixed. The small test passed.

The last fixes have only been read, not type checked, tested, built or seen:

- All ten: movement names inside sentences (they were empty), and numbers that stay on one line with their unit.
- 1: a shorter example name. 2: the card keeps its size when words are large.
- 3: shorter links on the saved page. 4: Coach's note stands before the day.
- 5: the whole person on a small phone, smoother shoes, no cut shadow, and names below the person at very large text.
- 6: the weeks page opens with six weeks. 7: the weeks page opens with four, and short day names at very large text.
- 8: the top line and the controls wrap at very large text. 9: clearer week labels, and wider ends at very large text.
- 10: one number on a line at very large text.

Not finished: the whole tap-through of 5, 6, 7, 9 and 10. In 5, 6, 7 and 10 a tap ran out of time, most likely because the computer was busy: 6, 7 and 10 went through in the first round. In 9 the script was out of date. Reduced motion was looked at in 2 and 5 only.
