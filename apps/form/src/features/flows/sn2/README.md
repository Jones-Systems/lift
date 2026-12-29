# SN2: Fit it into the day

One flow for short sessions placed around a real day. Open it at `?gallery=1&page=flow-sn2&chrome=0`.

| Step | What the person decides |
| --- | --- |
| Pick moments | Which gaps in the day already exist: the kettle, before lunch, while dinner cooks, or one they name |
| To hand | What is within reach at each one, and how long it lasts. The moves follow from that |
| Day | Start the next moment, make it shorter, change a move, do it later, or use a spare few minutes now |
| Snack | One move a minute. Pause, finish a minute early, or stop and keep the minutes done |
| A spare few minutes | Start something unplanned, then say whether that time should become a regular moment |
| Week | Which moments work, which never happen, and what to do about those |

One block is one minute everywhere: in a moment, in the snack and in the week. That is how the minutes add up.

Not shown elsewhere in this feature: nothing here nudges, scores or sets a target. The day itself is the screen, and what is
to hand decides the moves.

- `model.ts`: moments, the week and the running snack, as one plain reducer. No timers, no storage.
- `Person.web.tsx`: the shared 3D person in plain clothes on one tone. It shows a move three times, then stands still.
- `ui.tsx`, `look.ts`: lettering, buttons and the minute blocks.
