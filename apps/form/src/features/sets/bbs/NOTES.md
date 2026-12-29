# Body scan and proportions: ten takes

Someone asks why a squat feels wrong for them when it looks easy for others. Two photos, a tape measure, or a few tries can tell Form roughly how they're built, so stance, grip, seat and exercise choice start closer.

Open `?gallery=1&page=set-bbs&chrome=0&v=1` to `v=10`. Add `&state=` with a name from the `STATES` list at the top of each version's file, `&text=ax2` for larger text, or `&motion=reduced`.

This set runs in the browser. It draws the app's own 3D person with WebGL2, in place of whoever would be photographed.

| | Idea | What leads | Where it's found | Pattern learned from |
| --- | --- | --- | --- | --- |
| 1 | A question that comes up at the squat | What changes | During a set | Maps asking for location only when it helps |
| 2 | Try two ways, say which felt better | What it felt like, no photo | The squat page | An eye test |
| 3 | Someone else holds the phone | One change at a time | You | Asking a passer-by for a picture |
| 4 | One tape length at a time | The leg press seat number | At the leg press | A tailor's card |
| 5 | An appointment with stops you adjust | Where to begin, then your own feel | Today | A bike shop's fitting |
| 6 | A page of sentences with blanks | Plain words | Coach | A form letter |
| 7 | One change each Monday, no result screen | Time | Today, then Plan | Changing one thing at a time |
| 8 | Form's points on the photo, yours to move | The numbers | Progress | A document scanner's corners |
| 9 | Edits on the plan you already have | The plan | Plan | Suggested edits in a shared document |
| 10 | A band that narrows as you add evidence | The number and how sure it is | The squat page | A map's shrinking location circle |

Additions nobody asked for: version 3 keeps the helper from seeing the result, version 8 lets a person leave a point out, and version 10 says when to stop measuring.

## What stays true in all ten

- A result is a range. A change is offered only when the whole range is past the rule in `src/pose/thresholds.ts`; otherwise Form says it can't tell, and that's a finished answer.
- Measuring changes nothing by itself. Each change is a tap, with Undo in the same place.
- Photos are described as staying on the phone and deleted after measuring unless kept. Deleting measurements asks separately about the exercise settings and can be undone.
- Nothing about weight, shape or looks, and no comparison with anyone. Photos can't show posture, hip level or bone length, and the set says so.
- Pain leads to stopping and seeing someone, never to a new stance.
- Every result is marked as sample data. No camera is opened and nothing is stored.

## What isn't settled

- Measuring from photos isn't switched on in Form, and the rules for offering a change are early estimates that need testing.
- The 3D person has one build, so the pictures show stance and grip changing, not different proportions.
- The leg press seat step is an invented example; seat numbers differ between machines.
