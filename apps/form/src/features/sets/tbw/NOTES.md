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

## Still a draft: what has not been seen

The first draft was looked at in a browser at 402x874 and 375x667. Everything changed after that has been written but not type checked, tested, built or seen:

- 1: the "when" line under the name, week 3 numbers, and the saved page showing the day that was written.
- 2: the photo with its bottom cut off, and the wider week cards.
- 3: "Say it another way" under the sentence, and naming on the saved page.
- 4: resting or going straight on, and the saved page without a day.
- 5: the names beside the person, the turn to the back, and the saved page without a day.
- 6: the grown place in week 3. 7: Coach following the day that was written on, and writing on a day that is taken.
- 8: movements offered inside the open time, and the week bars. 9: the two ends, and filling a zero.
- 10: the shelf and the line of sets.
- In all ten: the new wording of the balance notes, large text, and reduced motion.
