# The first check

Someone's first assessment, from the end of first launch to a plan that follows it. Four complete versions share one set of checks, answers and sample results, so they can be compared. Each version lives in its own folder (`one`, `two`, `three`, `four`) inside the whole app.

Open it at `?gallery=1&page=first-check&chrome=0&v=1`. `at` names a screen, `state` a moment from `moments.ts`, `text=large` or `text=largest` the text size, and `at=first` starts at first launch.

**Draft.** No clinician or trainer has approved the checks, the words or the amounts. Every result is made up. Nothing here opens a camera, and nobody has been timed.

## What is shared

| File | What it holds |
| --- | --- |
| `checks.ts` | The seven checks: what each is for, the steps, the question, who leaves it out. `forPerson`, `figureOf` and `leftOut` fit them to one person |
| `results.ts` | Answers in plain words, left beside right, what each changes in the plan, lessons, the next check, made-up camera and scan results |
| `before.ts` | The two ways to start, what is asked before and after, the four ways out |
| `useCheck.ts` | `useCheck()`: where someone is, saving answers, changing the plan with Undo. It lives in the app's facts, so stopping and coming back works |
| `Amount.tsx` | The one way to change a number: minus and plus, tap to type, hold for a wheel |
| `tokens.ts` | The colors, in one place: `field` for large areas, `unsure` for anything that can't be told |
| `moments.ts` | Ready-made people for `&state=` |
| `Lesson.tsx` | `useLesson()` opens a short lesson from `teaching/find`, beginning with what the check showed. The lessons are drafts no clinician has reviewed |
| `../whole/extras.ts` | Places on Today, Plan and Progress where a version adds its own part |
| `../movements/figure/checks.ts` | The moving person for each check, left and right |

## Which checks

One version asks a short set: getting up from a chair, push-ups at a counter, then how many more they could have done after the first real set, and at most one more if they want it. It sets `only`. The others ask all seven on purpose, so the two can be compared; they say so in `design/updated`. Nothing shows that more checks give a better first plan than starting easy and adjusting, and no version says it does.

## Rules every version keeps

1. First launch has no exercise in it. The check comes after, and starting easy is an equal choice.
2. Each check says what it is for and what it can change before it starts.
3. The camera is optional. Without it, the same checks give the same plan. With it, someone sees themself and answers. It may count one thing, getting up from a chair seen from the front, marked as a sample, which they correct. Everything else shows no reading: no seconds, reach, sway, heel, back, hip or trunk position. It never grades and never gives a cause. Couldn't see is a calm result, and the way by hand is always there.
4. Unknown is never a zero: can't, rather not, it hurt, couldn't see and not sure each start that part of the plan easy.
5. Pain stops that check and is never tried again the same day. Feeling unwell ends the checks for today. A warning sign today, yesterday or during a check calls `warned()` and opens `get-help`: workouts wait, and nothing offers an easier one.
6. Left and right are shown together, with what happened and not why. Both sides get the same work.
7. Nothing changes the plan until someone agrees. Undo puts the old plan back.
8. Nothing makes a sound, and nothing moves on by itself unless someone started it and can stop it.
9. At most two lessons follow. A scan, if shown, checks height first (`SCAN`), gives ranges, sometimes gives nothing, and changes nothing in the plan. It never says long or short and never leads to advice about a movement.
10. Standing on one leg is only for someone under 65 who says they haven't fallen or felt unsteady in the past year. Anything else, or no answer, leaves it out without calling it a result.
11. The plan never changes because of a health condition, a medicine or a blood pressure number. Those say to check with a clinician first. There is no less-pain goal and no pain statistic.
12. The knee to the wall is picked, or measured with the person's own tape (`TAPE`, a number of inches). The camera never measures it.
13. Nothing is gray. Not sure is words on white with a dashed dark green edge. Every page has its own layout, no page scrolls far, and the app's menu stays at the bottom.
14. A result is where each exercise starts, such as "counter push-up, 6 reps", not a score. Nothing is timed on day one except short holds someone can end, and nothing is a maximum.
15. "Something hurts" is in view for as long as someone is moving, and one tap skips any check.
16. `life` names something ordinary that asks the same of them. It never promises that it gets easier.
17. A plan shows one week. The month shows only when someone opens it. Never two weeks.
18. Red and blue on the body mean working muscles, main and helping, and nothing else. Left and right, answers and sore places use other colors.
19. Anyone shown exercising has red main and blue helping muscles (`Person` does it) and their names nearby (`Muscles`). Someone held in one pose, such as the body map, an answer or a sample video, has neither.
