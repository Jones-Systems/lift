# The equipment you have, and training while away

Ten versions of one feature, for comparing. A web set: open
`?gallery=1&page=set-teq&chrome=0&v=1` to `v=10`. `&state=<name>` opens a main state, `&text=ax2` shows large text
and `&motion=reduced` turns movement off.

| v | Look | The one idea | When it asks | Main thing | States |
| --- | --- | --- | --- | --- | --- |
| 1 | Standard | “Can you do this here?”, asked only while something is unsettled | On arrival | One workout | `ask` `ready` `empty` `back` |
| 2 | Standard | Places run across the days of a calendar | Before leaving | The days | `pick` `trip` `back` |
| 3 | Standard | What is worth packing, by what it brings back | Before leaving | The bag | `choose` `pack` `there` `home` |
| 4 | Standard | Start from the things and see what they make possible | Never; you tell it | The things | `some` `empty` `workout` `new` |
| 5 | Refined | One sentence with words you can change | Never | The sentence | `away` `band` `back` |
| 6 | Refined | Hold the plan, send it along smaller, or send one short session | Before leaving | The decision | `set` `held` `sent` `short` `found` `late` `home` |
| 7 | Refined | Every workout already comes in arrangements | Never | One workout | `open` `home` `room` `edit` `run` `back` |
| 8 | Clinical | Every load in the plan on one scale | Never | The weights | `try` `hotel` `empty` `back` |
| 9 | Clinical | One picture, read as guesses to confirm | On arrival | The room | `camera` `read` `confirmed` `dark` `list` `back` |
| 10 | Clinical | A trip as marked changes over the plan | Before leaving | The trip | `asked` `changes` `on` `back` `off` |

## Patterns learned from elsewhere

Interviews that skip answered questions (1), booking calendars (2), packing lists (3), cook-with-what-you-have recipe
finders (4), travel sites that ask in a sentence (5), the vacation hold on a newspaper (6), sheet music arranged for other
instruments (7), gear charts for bicycles (8), receipt scanners (9), tracked changes in documents (10).

## Useful things nobody asked for

- The app asks only what changes the workout, the most useful question first (1).
- A workout that needs the gym can move to before the trip (2).
- A week off is offered as a real choice, and what is skipped is left out instead of piling up (6).
- If something is taken, that movement goes last instead of being replaced (1).
- You can go on in another arrangement halfway through, and logged sets stay (7).
- The steps between weights are shown, not only the heaviest pair (8).
- Sets done away are kept but never move the weights you left at home (all).

## What is true and what is invented

- `data.ts` works out every number on screen from the workouts and the place. The people, places, weights and workouts
  are invented. A thing that isn't known to be there is never counted on, and lighter work is always called lighter.
- `assets/sample-room.jpg` and `sample-dark.jpg` are computer-made pictures of a room that doesn't exist, made for this
  preview. Version 9 reads nothing from them: its guesses are written by hand.
- Location is off unless it is turned on, says what it uses, and picking a place by name always works.
- Newsreader is under the SIL Open Font License, kept beside the font files.
