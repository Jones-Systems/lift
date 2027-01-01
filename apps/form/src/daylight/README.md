# Five versions of the whole app

Same person, plan, history, rules and colors. Five different ideas of how an app is organized and used.
Open one at `?gallery=1&page=daylight&chrome=0&v=<words|stage|tally|reasons|crew>`; `at`, `state`, `first` and `text` work as in `../whole/MAP.md`.

| | `words` · Say it | `stage` · On the mat | `tally` · At a glance | `reasons` · What it is for | `crew` · Together |
| --- | --- | --- | --- | --- | --- |
| **The app is made of** | sentences | one person | rows of sets | things you want to do | people |
| **Moving around** | no tabs: a bar you talk or type into, and a menu of short lines | no tabs: a panel you pull up, with places you swipe between | titles along the top, pages side by side | three reasons you step into and out of; one dock with Start in the middle | a row of faces at the top; yours first |
| **Today** | a sentence that states today; its words change it | the person doing today's first movement, the workout a swipe along | the whole workout, every set in view | what today does for each reason | your day among theirs |
| **Doing a workout** | each set is a sentence with two big words to change, and the cues as the page | the stage stays; the cues take the panel, the person the corner | on the same page: rows open where they are, any order | in chapters, one for each reason, with a short word between | sets in two lanes, yours and someone who is training now |
| **Plan** | "I train Monday, Wednesday and Friday…" | days along the floor; the person shows each one | two weeks in one table | which day serves which reason | who trains on which day |
| **Progress** | ask a question by changing words; one answer | the person lifts what you lifted then, and now | every movement in one table with its own small line | check-ins for each reason, first to latest | what you did, as entries you can share |
| **Coach** | the bar itself | a button beside the person, answers on the panel | a button in the top corner, opens as a narrow strip | a round button in the dock | last in the row of faces, clearly not a person |
| **Full-screen color** | aqua, only while you change a word | aqua into sun, always, behind the person | pale green filling the page as a rest runs | each reason's own tone when you are inside it | none; sun marks who is training now |
| **Best at** | changing anything without learning where it is | seeing how it is done | logging fast and seeing numbers | remembering why | coming back |
| **Risk** | too much reading; feeling like a chat | the person taking space that words need | feeling crowded or boxy | promising too much; hiding the numbers | being alone, and sharing more than someone wants |

## Shared, and who changes it
- `shared/`: colors (`tokens.ts`), the soft light (`Glow`), the logo, opened screens (`Layers`), everything a workout knows and does (`useTraining`, `useTurns`),
  any-order logging (`order.ts`) and the host. Owned by the coordinator of the five.
- `../whole/core`: the facts. `../whole/kit`: basic controls. Owned by the shared app.
- Each version changes only its own folder. A version's screens take over the shared app's screens with the same name; the rest still open, marked as stand-ins.
