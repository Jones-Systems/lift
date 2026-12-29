# Warm-up and cool-down: ten takes

Gallery page `set-mwu`. Open one with `?gallery=1&page=set-mwu&chrome=0&v=1` to `v=10`; add `&state=` for a moment, `&text=ax2` for large text and `&motion=reduced` for a phone with motion turned off.

Sample day for all ten: back squat, bench press, bent-over row, Romanian deadlift and calf raise, 11 sets that count.

| Take | Separate or part of the first exercise | Timed, counted or by feel | Flow or list | Leads or waits |
|---|---|---|---|---|
| 1. The first exercise starts from nothing | Part of it: step 0 of the squat | Counted | One stair | Waits |
| 2. One steady flow that leads you | Separate, then hands over at the rack | Timed | Flow | Leads |
| 3. Takes off what you’ve already done | Separate, on Today | Counted | List, any order | Waits |
| 4. The whole visit on one line | Separate, one end of the visit | Minutes you give it | Line of the day | Shows the time, waits for a tap |
| 5. Easier, or about the same? | Runs into the lighter sets | By feel only | One movement at a time | Asks |
| 6. One paragraph, then the phone goes down | Separate | Your own pace | A paragraph | Leaves you alone |
| 7. The usual? | Separate | Counted | Lines of a song | Waits |
| 8. The lighter sets, worked out | Mostly the lighter sets | Counted | Chart | Waits |
| 9. Warm up in the gaps | Spread over the workout | Counted, inside a rest | One thing per rest | Offers |
| 10. Check three, prepare what needs it | Separate, only if needed | By feel, then counted | Check, then a short list | Asks |

## Borrowed from elsewhere

- 2: turn-by-turn navigation. The arrival time moves when you skip or stay, and it asks before carrying on after you’ve been away.
- 4: a day calendar, and the two handles that trim a video.
- 5: the optician’s “better, or about the same?”.
- 7: a café that knows a regular’s order; song lyrics that move a line at a time.
- 9: a cook’s preparation: the next dish is started while this one rests.
- 10: a pilot’s control check before leaving.

## Things nobody asked for

- 3: credit for the walk, ride or stairs that brought you, which runs out after 40 minutes.
- 4: “Home by”. It trims both ends and never a set.
- 6: a page to read from the floor, and a question when you come back much later.
- 8: which plates to bring back with you, worked out for every step; no small plates here; not sure of my weight.
- 9: “Bench is taken” swaps the order and what you prepare in the next rest.

## The same in all ten

- Lighter sets: the empty bar 8 times, then shares of the working weight rounded to fives, with fewer reps each time. Already warm keeps the last one. Stiff and slow does the bar twice. Later exercises get one at most.
- Set, weight, rep and done controls are in the same place for a lighter set and a real one, so the first real set is only a heavier number.
- Lighter sets are listed but never count as sets. Warm-up and wind-down are kept as minutes, and that can be turned off.
- A part is offered as left out after three visits in a row without it. Nothing changes for good without a tap.
- Finishing never waits for the wind-down.
- New or sharp pain stops the exercise and says to see someone before going on. No version says that warming up prevents injury or soreness.
- Nothing starts, plays or speaks by itself.
- The bar is drawn without plates while the words say it is empty. The shared renderer has no switch for that, so `person/engine.ts` leaves out the last pieces it draws. If the renderer changes its order of drawing, change it there.
- The visit after this one starts from what this one learned: parts left out, the working weight, the minutes at each end (4), how often it felt stiff (5), rests left empty (9) and what felt tight (10).

## Not finished

- The lighter-set rule is a plain default and needs a coach’s eye before it is used for real.
- Easy walk, leg swing and arm circles have words but no 3D movement yet.
- The visits, weights and times are sample data.
