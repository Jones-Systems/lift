# Easier to see: ten takes

Someone can't read the screen well right now, and wants that fixed without being made to feel old. Ten different answers,
each a small working flow. Open `?gallery=1&page=set-cez&chrome=0&v=1` to `v=10`. Each `path` in `design/updated/CEZ.json`
opens a version on the moment that shows its idea, with Today one press away. Add `&state=<name>` for a main state and
`&text=ax2` for a phone whose own words are already large.

| | Style | The idea | Who starts it | What it changes | What gives way | States |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Standard | Tap the first line of today's workout that is easy to read | The person | Everything, everywhere, in one choice | The picture, then more scrolling | `choose` `try` `set` `later` `phone` `largest` |
| 2 | Standard | Spread any screen, pull the Aa down or tap one of five letters, and it stays that way | The person's hand | One screen at a time | More scrolling | `changed` `other` `set` `list` `largest` |
| 3 | Standard | Form follows the phone, and offers once after two things were made larger by hand | Form, once, saying why | All of Form, or only sets | The second cue | `offer` `offer-set` `set` `kept` `refused` `why` `phone` `why-phone` |
| 4 | Standard | A view for the phone on the floor | The person, in a workout | Only this workout | Everything but one thing | `set` `floor` `reps` `rest` `asleep` `about` `later` `after` |
| 5 | Refined | Two real pieces of Form: this one or that one | Form, before the first workout | Words, ink, buttons and pictures separately | Whatever the person's touches say | `choose` `ink` `buttons` `pictures` `try` `mine` `before` `set` |
| 6 | Refined | One button in the same corner, and normal again by morning | The person | Everything, for a time | The picture and small extras | `on` `set` `how-long` `waiting` `morning` `habit` `largest` |
| 7 | Refined | Touch a line to see it large and hear it | The person | Nothing on the page | Nothing | `line` `set` `cue` `no-voice` `later` `largest` |
| 8 | Clinical | Touch the number you look for and it takes the room | The person | Which thing is large, separately for Today, sets and rests | The other numbers step back | `set` `swapped` `rest` `crowded` `list` |
| 9 | Clinical | How many things at once: All, Few or One | The person | Sets and the rest of Form separately | Things, down to one at a time | `few` `one` `set` `set-few` `later` `left-out` |
| 10 | Clinical | One view for every day and one for workouts, set piece by piece over the live screen | The person | Each piece, for each situation | Said in words as it happens | `edit` `edit-workout` `saved` `started` `set` `largest` |

## Patterns learned from elsewhere

- 2: spreading a map or a photo, where the thing itself is the control.
- 5: choosing between two versions of one photo, which is easier than naming a setting.
- 6: "until tomorrow morning" on a phone's quiet mode, so a change for tonight can't be forgotten.
- 7: read-along books, where the spoken line is the one that stands out.
- 8: bike computers, where the rider decides which number is largest.
- 10: seat memory in a car, and holding a photo to see it before the edit.

## Useful things nobody asked for

- 6 goes back by itself, waits for the end of a workout, and offers every evening after three evenings in a row.
- 3 can always say why Form looks the way it does, with a way back beside each reason.
- 4 explains itself when a low battery rests the screen between sets.
- 9 always names what it left out.
- 4 and 8 have a way back to Today during a set. The workout waits, and Today says "Go on with your set".

## Rules that hold in all ten

- The weight, reps, log, rest and stop controls stand in the same place at every size.
- The phone's own text size is the floor. Form can go above it and never below it, except in 3, where someone can say so.
- All five tabs and whole words fit at the largest size on 375 by 667.
- Darker words and clearer edges stay on the same light paper.
- Version 7 speaks only after a tap, never when it opens, and asks again in each workout. Without a voice the large words still work.
- It is never called a test, and nothing guesses why someone wants it.

`model.ts` holds the shared rules and sample workout, `screens.tsx` the real Today and working set, `ui.tsx` the pieces, and
`tokens.ts` every visual value. `person/` draws the 3D person; its renderer and surface come from the workout flows.
