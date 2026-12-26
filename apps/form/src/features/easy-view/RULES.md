# Big view: rules for an easy-to-see version of any Form design

One app, two ways of showing it: **Standard view** and **Big view**. Big view is not Standard with larger text. It shows
less at a time, so that what is left can be large, dark on light, and quick to act on. It is never named after age or
eyesight.

Three approaches are in the gallery to compare (`?gallery=1&page=easy-to-see&approach=turns|bold|folds|standard`). The
rules below hold for all three and for whichever one is chosen.

## The rules

**What to show**

1. One question or one fact is the largest thing on a screen. Everything else is either needed to answer it or one tap away.
2. Aim for 20 words or fewer on a screen, and one main action.
3. The exercise figure stays at the top while a set is being logged, with its one-line cue. It is never the part that
   scrolls, folds or shrinks away.
4. Show fewer things rather than a longer page. Head and main action hold still. At ordinary text sizes nothing scrolls;
   the middle may scroll only when the iPhone's text is set very large.
5. Long lists become pages of three with "Older" and "Newer".

**How it looks**

6. Nothing is drawn below 20 pt; words to read start at 23 pt; the thing you came for is 60 to 128 pt.
7. Text is 7:1 or better on what is really behind it. Shapes that carry meaning are 3:1 or better. No grey secondary text.
8. Keep the design's own colours. Move them apart in lightness, not in hue, and darken only where a pair falls short.
   Where two light fields meet, draw a pale cut line between them.
9. Colour never works alone: a tick, a word, a number or a shape says the same thing.
10. Icons always have their word, and a 3 pt line.
11. The design's display face carries words and numbers of 60 pt and up. Smaller numbers use a face whose 3, 5, 6, 8 and 9
    stay apart when blurred.
12. Lines wrap. Nothing is cut short with dots, and nothing measures a word to fit it.

**How it behaves**

13. Everything to press is at least 60 pt, the main action at least 76 pt and full width, with 6 pt or more between
    neighbours.
14. Save what was planned in one tap; correct it afterwards. Do not ask for both every time.
15. Nothing leaves on a timer. When a rest ends the screen says "Ready" and waits.
16. Motion explains (which way to move, how much rest is left, where a new screen came from). The figure can be paused.
    With Reduce Motion on, a movement becomes two still poses, 1 and 2, and everything else fades.
17. No setting for the speed of the figure.
18. The same words, places and totals as Standard. Changing view never changes what is recorded.

**Charts**

19. Four thick columns, one for each week, each with its number on top and its week underneath. This week is a second colour
    *and* a dark label. No axis, grid, legend or tooltip to decode.
20. One measure at a time, with its total as the headline. Weight lifted is reps x weight, counted for each hand; body weight
    is written "Body weight", never 0 kg.
21. A workout is a path: a large numbered stone for each exercise, a small step for each set. Sets are written side by side.

## How each kind of thing changes

| In Standard | In Big view |
| --- | --- |
| Text in several sizes and greys | One very large thing, then words of 23 pt or more, all in ink |
| Reps and weight side by side in fields | The planned number, saved in one tap; steppers of 84 pt to change it |
| Set, weight, last time, note and form tip together | Name, figure, cue, number. The rest is a tap away |
| Rest timer among other cards | Time fills the screen, and a level or ring shows it without reading |
| Five tabs | Three: Today, Progress, More |
| Line or small-bar charts with axes | Four columns with their numbers written on them |
| History as rows of text | Three large days to a page, or one day at a time as a path |

## How someone gets it

One question during onboarding, answered by looking: **"Which is easier to read?"** with two real samples at real size.
Big view is already picked when the iPhone has an accessibility text size, Bold Text or Increase Contrast on; otherwise
Standard is. After that the app never switches by itself. If those iPhone settings change later, it offers once.

"Aa View" sits in the same corner of both views and opens the same question, so the way back is where the way in was. It is
also a row in More and in Settings. In the app itself the switch must keep your place, even in the middle of a set. (In this
preview the two views do not share a session, so switching starts again from Today.)

The iPhone's own text size still applies inside both views. Settings alone are not enough: people who would be helped often
do not know the settings are there, and settings enlarge text without showing less.

## Giving another design its Big view

1. Copy `easytokens.ts` and swap in the design's colours. Run `tests/renderer/easy-view.test.tsx`; darken what fails.
2. List what each screen shows. Keep the one question, the figure and the main action. Give everything else a second step.
3. Rebuild from `parts.tsx`: `Stage`, `BigButton`, `BigStepper`, `Trail`, `SetPath`, `WeekColumns`, `RestRing`.
   `flow.ts` already runs on the shared session rules.
4. Redraw the design's own signature large (its hill, its tree, its water) and let it carry the meaning: how much rest is
   left, how much is done. Do not add decoration that has to be read around.
5. Look at every screen blurred. The main number, the figure's pose and the main action must still be plain.
6. Check at the iPhone's largest text, on the smallest phone, and with Reduce Motion on.

## Why

- **More than size.** Reading slows with age, and clutter makes it worse ([Owsley 2011](https://pmc.ncbi.nlm.nih.gov/articles/PMC3049199/)).
  W3C's [needs of people with low vision](https://www.w3.org/TR/low-vision-needs/) asks for spacing, related things kept
  close, and the place you are working kept in view, not only larger letters.
- **7:1.** W3C sets 4.5:1 for about 20/40 sight, common near 80, and 7:1 for about 20/80
  ([Understanding 1.4.6](https://www.w3.org/WAI/WCAG22/Understanding/contrast-enhanced.html)). Less light reaches an older
  retina and more of it scatters, so there is room to spare here on purpose.
- **Few, large words.** People with low vision reach a good reading speed with about 8 letters across the screen, against 13
  for typical sight ([Atilgan and others 2020](https://pmc.ncbi.nlm.nih.gov/articles/PMC7720185/), from its abstract).
- **Apple.** Text that grows to 200% or more, 44 pt targets with space around them, meaning not carried by colour alone,
  no screens that leave on a timer, motion people can stop, fewer columns and full-width actions at large sizes
  ([Accessibility](https://developer.apple.com/design/human-interface-guidelines/accessibility),
  [Typography](https://developer.apple.com/design/human-interface-guidelines/typography)). Big view goes past the 44 pt
  target because a workout is done standing, at arm's length, with tired hands.
- **Digits.** Each face's digits were blurred and compared pair by pair. In the display face 6-8, 8-9, 5-9 and 6-9 come out
  close together; in the reading face only 6-8 does, and the next closest pair is about 30% further apart.

None of this has been tried with real people yet. The blur and contrast checks are a screen, not evidence that someone with
low vision can use it.

## View map

Entry: `?gallery=1&page=easy-to-see&chrome=0`. `approach` is `turns`, `bold`, `folds` or `standard`; `screen` is one of
`today`, `ready`, `workout`, `count`, `rest`, `finish`, `progress`, `history`, `more`, `choose`; `text` is `standard`, `ax2`
or `large`; `size=max` is the iPhone's largest text; `exercise` is `1` to `5`; `motion=reduced` turns Reduce Motion on.
Invented training, nothing saved; reload to reset.

| Journey | Do | See |
| --- | --- | --- |
| Log a set | `screen=workout`, press the main action (`ez-done`), and in `turns` then `ez-save-set` | Rest, with the clock running down |
| Correct it | `bold`, `screen=rest`, `ez-change`, step, `ez-changed` | The set changes; it is still one set |
| Rest ends | `screen=rest`, wait about 48 seconds | "Ready", and nothing moves on until `ez-next` |
| Finish | `screen=finish`, `ez-save` | Progress, with this week one workout higher |
| Look back | `screen=progress`, then History | Workouts, newest first, three or one to a page |
| Change view | `ez-view`, sample 1, `ez-use`, then `ez-back-to-big` | Standard view, and back |

Shared pieces it uses: the paper figure's rig and clips, `Icon` (its optional `stroke`), Open Mat's session rules and fixtures.
