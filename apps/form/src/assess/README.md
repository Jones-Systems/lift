# The first check

Someone's first assessment, from the end of first launch to a plan that follows it. Four complete versions share one set of checks, answers and sample results, so they can be compared. Each version lives in its own folder (`one`, `two`, `three`, `four`) inside the whole app.

Open it at `?gallery=1&page=first-check&chrome=0&v=1`. `at` names a screen, `state` a moment from `moments.ts`, `text=large` or `text=largest` the text size, and `at=first` starts at first launch.

**Draft.** No clinician or trainer has approved the checks, the words or the amounts. Every result is made up. No real film has been checked, and nobody has been timed.

## What is shared

| File | What it holds |
| --- | --- |
| `checks.ts` | The seven checks: what each is for, the steps, the question, who leaves it out. `forPerson`, `figureOf` and `leftOut` fit them to one person |
| `results.ts` | Answers in plain words, left beside right, what each changes in the plan, lessons, the next check, made-up camera and scan results |
| `before.ts` | The two ways to start, what is asked before and after, the four ways out |
| `useCheck.ts` | `useCheck()`: where someone is, saving answers, changing the plan with Undo. It lives in the app's facts, so stopping and coming back works |
| `tokens.ts` | The colors, in one place: `field` for large areas, `unsure` for anything that can't be told |
| `moments.ts` | Ready-made people for `&state=` |
| `Lesson.tsx` | `useLesson()` opens a short lesson. The lesson itself is a marked stand-in |
| `../whole/extras.ts` | Places on Today, Plan and Progress where a version adds its own part |
| `../movements/figure/checks.ts` | The moving person for each check, left and right |

## Rules every version keeps

1. First launch has no exercise in it. The check comes after, and starting easy is an equal choice.
2. Each check says what it is for and what it can change before it starts.
3. The camera is optional. Without it, the same checks give the same plan. With it, someone sees themself and answers. It may offer a count, marked as a sample, which they correct. It never says where a heel, knee or thumb got to, never grades and never gives a cause.
4. Unknown is never a zero: can't, rather not, it hurt, couldn't see and not sure each start that part of the plan easy.
5. Pain stops that check and is never tried again the same day. Feeling unwell ends everything and opens `get-help`.
6. Left and right are shown together, with what happened and not why. Both sides get the same work.
7. Nothing changes the plan until someone agrees. Undo puts the old plan back.
8. Nothing makes a sound, and nothing moves on by itself unless someone started it and can stop it.
9. At most two lessons follow. A scan, if shown, gives ranges, sometimes gives nothing, and changes nothing in the plan.
10. Standing on one leg is only for someone under 65 who says they haven't fallen or felt unsteady in the past year. Anything else, or no answer, leaves it out without calling it a result.
11. Nothing is gray. Not sure is words on white with a dashed dark green edge. Every page has its own layout, no page scrolls far, and the app's menu stays at the bottom.
