# Movement library

Everything the app knows about a movement, and the 3D person who shows it.

- `data/movements.ts`: the movements and search. `levels.ts`: what Gentle, Steady, Challenging and Extreme mean. `paths.ts`: which
  movement leads to which, and the steps still missing. `muscles.ts`: what each muscle does in each movement.
  None of it has been checked by a trainer or a clinician.
- `figure/Mover`: the large person, live 3D on web and a picture elsewhere. `figure/Moving`: the small moving pictures.

The small pictures are sheets of 24 drawings made ahead of time, so a list runs no 3D. Draw them again after any change to a pose, a
person or a movement: export the web app, then run `scripts/draw-form-movements.cjs` (its first lines say how).

To add a movement: words in `movements.ts`, muscles in `muscles.ts`, its step in `paths.ts`, a pose in `figure/clips.ts`, its hands in
`figure/body/pose.ts`, a person in `figure/body/cast.ts`, its files in `figure/body/stills.ts` and `figure/sheets.ts`, then draw it.
