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

# Four more, around the large 3D person

Open one with `v=<open|side|quiet|alive>`. All four show the same calmer person (`shared/person/`), who goes through today's movements alone.

| | `open` · The person leads | `side` · Side by side | `quiet` · Quiet pages | `alive` · Comes alive |
| --- | --- | --- | --- | --- |
| **The page is made of** | the person across the top, the page rising under them | two columns: the person, and the words | white space, one thing at a time, thin lines | wide sections that start moving as you reach them |
| **Moving around** | five tabs | a short labeled bar, Start in it | words, and sliding sideways | a floating bar; long pages to scroll |
| **Lettering** | round and friendly | crisp and compact | large serif headings | big, narrow, sporty numbers |
| **Start** | goes straight in | goes straight in | shows the workout first | goes straight in |
| **Feels** | roomy, warm | quick, exact | calm, refined | lively, strong |

- `shared/person/openMat.ts` is the person of Open Mat 3D, who shows every movement in the library. His colors are `him` in `shared/tokens.ts`. The poses, clips and everything else in `movements/figure` stay as they are.
- `shared/person/wear.ts` puts him in place once (`before: wearCalm`) and swaps in the matching small pictures. After a change to clothes or light, draw them again with `scripts/draw-form-movements.cjs`.
- `shared/person/MuscleNames.tsx` names the muscles at work beside a large person. `shared/person/useRounds.ts` moves on to the next movement after a few repetitions.
- White and green first. Soft tones in a few places. Every color comes from `shared/tokens.ts`, so one change there changes all of them.
- `shared/lettering/tokens.ts` changes every text role at once, so pages borrowed from the shared app speak in the same voice.
