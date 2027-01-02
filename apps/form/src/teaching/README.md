# Teaching inside the app

Four ways to teach people how to move, each inside the whole app. Open with `?gallery=1&page=teaching&chrome=0&v=<id>`. `at`, `state`, `hard`, `sore` and `text` work as in the shared app; `lesson=` names a lesson. The lessons are drafts and no clinician has reviewed them.

| `v` | How it teaches |
| --- | --- |
| `show` | You move the person yourself and compare two ways, then try it. |
| `find` | You guess and try it on your own body first. Then the lesson explains what you noticed. |
| `fit` | Lessons come where you train: one thing to look for before a set, the reason after it. |
| `path` | Short lessons in an order that builds, with a look back. |

## What holds for all four
- **The panel.** When a lesson is due it rises over Today, then is gone. Today itself never carries a lesson. Once a day, once a week or off, and nothing is chosen for anyone. "Not today" puts it away. Nothing adds up, and after three in a row it comes once a week.
- **One lesson** is one main point, up to three short steps the 3D person shows, one thing to do on your own body, what to notice, and one line to remember. The stop line is always in view beside the thing to do.
- **They build on each other.** `order` in `core/words.ts` says which comes next. A lesson left part way goes on where it stopped. After four weeks an old one can come back.
- **They can be found again** in Learn, with what you noticed and when.
- **They open from** the panel, a check's result (`open(id, { from: 'check' })`), a movement or a set, and Learn. Closing goes back to where you were.
- **No panel** on hold, during a workout, or on the first day back after two weeks or more.
- Never say that a difference, a posture or a way of moving causes pain or injury. Never color a side as weak or show a target angle. 
- **"Pain, unwell or unsteady" shuts that lesson for the day.** `base/Left.tsx` stands in front of every version's lesson, so going back, closing and opening it again, a check or a set can't lead to another try, a cue or an easier way. In a workout the clock waits too, and going on means the next movement, never another set of the one that hurt. Lists leave out the line to remember, and say "Left for today".
- A cue shows only on the movements it fits (`cueOn`). Every help card is a stand-in and says so on the screen.

## Files
- `core/words.ts`: the words. `core/lessons.ts`: what the person shows, what to guess, compare, move and answer. `core/keep.ts`: what is remembered, `useLessons()`, and the ready-made moments for `&state=`.
- `figure/`: the lesson movements (`poses.ts`, `clips.ts`) and `Teacher.tsx`, which draws the person with marks that follow the body, goes closer, and lets a finger move a joint (`usePull`). `v=poses` shows them all.
- `base/`: the whole app in Open Mat 3D (`daylight/open`), the panel's way in, and the sheets in the same words. `base/stub.tsx` is the plainest lesson that works.
- On a phone build the lesson movements have no still pictures yet, so the person shows only on the web.
