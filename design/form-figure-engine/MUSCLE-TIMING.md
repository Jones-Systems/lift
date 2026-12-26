# Engineering Spec — When each muscle works hardest

<!-- codex-section:begin id="spec.form-figure-muscle-timing#ctx.artifact-header.001" -->
Artifact Type: `engineering-spec`

Artifact ID: `spec.form-figure-muscle-timing`

Purpose: Show on the 3D exercise figure when each muscle is near its hardest work in the rep.

Governing artifact: `none`

Specification owner: figure muscle-timing workstream

Integration owner: repository maintainer

Consumers: figure engine, native renderer, study viewer, body-fit workstream

Authority effect: none
<!-- codex-section:end id="spec.form-figure-muscle-timing#ctx.artifact-header.001" -->

<!-- codex-section:begin id="spec.form-figure-muscle-timing#ctx.project-summary.001" -->
## Project Summary

Today the figure marks main muscles orange-red and helping muscles blue, and the colours never change. This plan makes them show
*when* each muscle works hardest, so a person can see that a deadlift starts with the quads and moves to the glutes.

**Status: a plan and a moving proof, now for all 12 lifts.** Nothing here is in the app; the proof is in the study viewer. The owner turned down the first outline and glow, found the muscle lines
far too strong and the bar too bendy, and agreed that each muscle is compared only with itself. The owner then asked for one red and one blue that
only get deeper, and for our best estimate wherever no study covers a muscle. Every main and helping muscle now has a pattern. Of the
50, 23 are measured, 7 worked out and 20 estimated. Two of the measured ones, the deadlift's inner thigh and the calves, are estimated on the way down.

What we would promise: *a typical pattern from studies, each muscle against its own busiest moment.* We would not promise
force, a ranking between muscles, or a reading of the person holding the phone.

Not included: how heavy the weight feels, pain or injury, growth, and any estimate passed off as a measurement.
<!-- codex-section:end id="spec.form-figure-muscle-timing#ctx.project-summary.001" -->

<!-- codex-section:begin id="spec.form-figure-muscle-timing#req.requirements.001" -->
## Requirements

1. The picture says when a muscle is near **its own** peak. It never ranks one muscle above another.
2. A muscle that works all the way through is named as doing so. It never looks idle and never gets a peak it does not have.
3. Where no study covers a muscle, we give our best estimate from models, leverage, related lifts or a muscle that does the same job. The page
   always says that it is an estimate, and it is never named beside measured muscles as if it were one.
4. Lifting and lowering are separate. Lowering is not the lift played backwards.
5. Every curve is marked measured, calculated or estimated, with its source, and the page says which, and who was studied.
6. It can be read without telling the colours apart, on a phone, in light and dark, and with reduced motion. Nothing flashes or pulses.
7. Exercise files without timing stay valid and look as they do today.
<!-- codex-section:end id="spec.form-figure-muscle-timing#req.requirements.001" -->

<!-- codex-section:begin id="spec.form-figure-muscle-timing#dec.meaning.001" -->
## What it means

**A level is how busy a muscle is now, as a share of its own busiest moment in the rep.** One is that moment. Zero is rest.

Behind most levels is electrical activity measured on the skin (EMG), averaged over a group of trained lifters. That is not force:
a busy muscle at a poor angle can produce little. It is not joint effort either, which cannot tell the glutes from the hamstrings.

What a person reads: *"A muscle gets darker as it nears its own hardest moment. A lighter muscle is still working. A dashed edge is our best
estimate. Muscles are compared with themselves, not each other. This is a typical pattern, not a reading of your body."*

Under the strips the page sorts the muscles into three words, then says in one line who was studied:

- **Measured:** recorded through this movement.
- **Worked out:** from the weight, the leverage and computer models.
- **Estimated:** our best reading, from related movements, a muscle that does the same job, models or one person.

Estimates are set apart in three places: in that list, with a dashed edge on the strip, and in the words, where a measured muscle is
"pushing hard" and an estimated one is "likely". The one sentence for each half never rests on an estimate alone when a measured muscle can carry it.
<!-- codex-section:end id="spec.form-figure-muscle-timing#dec.meaning.001" -->

<!-- codex-section:begin id="spec.form-figure-muscle-timing#ctx.common-claims.001" -->
## What the studies say about common claims

| Claim | Verdict |
|---|---|
| Bench press: the chest does more than the triceps at some points | **Partly.** Off the chest, the chest and front shoulder are already near their peaks while the triceps are still climbing. From about a seventh of the way up they overlap. No study can say the chest does *more*. |
| Bench press: the triceps take over at the top | **Not supported.** All three muscles ease near the top, and so does the effort at the elbow. |
| Deadlift: muscles take turns | **Right.** Quads and inner thigh are busiest off the floor, then the glutes as the bar passes the knees. |
| Deadlift: some muscles work the whole way | **Right.** The low back is busy from the floor to the top. The hamstrings build over the first fifth and then stay busy. |
| Deadlift: the glutes peak at the top | **Not supported.** By the top they are at about a third of their peak. |
| Push-up: hardest at the bottom | **Partly.** The front shoulder is. The triceps, chest and serratus stay near their peaks to past half way, and all four ease near the top. |
| Push-up: the serratus peaks at the top | **Not supported** for an ordinary rep. It takes an extra push of the shoulder blades after the arms are straight. |
| Overhead press: shoulders start it, triceps finish it | **Partly.** The shoulders stay near their peak to past half way, while the triceps are near theirs from half way to nine tenths. |
| Pull-up: the bottom does little for the lats | **Mostly right.** At the hang the lats are at a third of their peak. They pass 80% about a third of the way up and stay there. |
| Pull-up: the biceps finish the rep | **Studies disagree.** On a bar the biceps peaked late, about three quarters of the way up, close to the lats [14]. On a climbing hold [27], in a model [28] and in a pulldown [34] they were busier lower down. We hold them near their peak until all agree that they ease. |
| Lunge: hardest at the bottom | **Right** for the front leg's quads, glutes and hamstrings. The side glutes work the whole way. |
| Squat: quads out of the bottom, then glutes | **Right.** Quads and low back are busiest in the lower half, glutes around half way. All ease near the top. |
| Squat: squeeze the glutes at the top | **Not supported** for an ordinary rep. Near the top they are at half of their peak. |
| Romanian deadlift: hamstrings work hardest at the stretch | **Partly.** They are busiest just after the turn, about a fifth of the way up, and stay near that to past half way. |
| Row: squeeze the shoulder blades at the top | **Not supported** as a peak. The middle and lower traps are busiest off the hang. The upper half was recorded as one piece, so what a held squeeze adds is not known. |
| Curl: hardest half way up | **Partly.** The weight is hardest to hold there, but the biceps are busiest in the top third. |
| Lateral raise: the top is hardest | **Right.** All five muscles build to shoulder height together. |
| Calf raise: the top is hardest | **Partly.** One calf muscle builds to the top, the other eases a little before it. |
| Every lift has a clear order | **No.** The deadlift and squat do, and the row mildly. In a curl or a lateral raise everything builds together. In a pull-up only the lower traps stand apart, by starting first. In a push-up or a lunge the muscles work together. |
<!-- codex-section:end id="spec.form-figure-muscle-timing#ctx.common-claims.001" -->

<!-- codex-section:begin id="spec.form-figure-muscle-timing#ctx.lifts.001" -->
## All 12 lifts

Height runs from 0 at the bottom to 1 at the top, going up and coming down. `.4:1` means level 1 at height 0.4. **M** measured,
**C** calculated, **E** estimated. "Holds" means busy to the end, with no peak of its own. Main muscles are in bold. The full curves are in [`view/timing.ts`](view/timing.ts).

| Lift | Muscle | Up | Down | Basis | Source and limit |
|---|---|---|---|---|---|
| **Bench press** | **Chest** | .86 at the chest, 1 at .45, .92 at .75, .5 at the top | .39 rising to .86 | M | [1], [2]. The two studies differ on when it eases, so it holds until both agree |
| | **Triceps** | .55, 1 at .3, .95 at .75, .65 | about .4 | M | [1], [2] |
| | Front shoulder | .91, 1 at .08, .85 at .52, .3 | .23 rising to .91 | M | [1], [2]. Eases first |
| **Deadlift** | **Glutes** | .77, 1 at .43, .95 at .58, .32 | about .4 | M | Up [3], down [4]. A broad peak, moderate confidence |
| | **Hamstrings** | .6, .92 at .22, 1 at .4, .85; holds | about .5 | M | [4], [5] |
| | **Spinal erectors** | 1; holds | .67 to .82 | M | [4], agreed by [5] and the low-back table in [3] |
| | Quads | 1 to .17, .49 from .5 | .46 rising to .66 | M | [4], agreed by [5]. Still working at the top |
| | Inner thigh | .91, 1 at .09 to .22, .82 at .43, .2 | .42 at .22 falling to .12 at the top | M, down E | Up [3]. Down: its own way up, at the share the glutes kept |
| **Push-up** | **Chest** | .71, .91 at .21, 1 at .65, .4 at .94, .2 | .2 rising to .71 | E | One person's trace [18]. Groups of 13 [19] and 19 [20] also ease near the top, but place the peak differently |
| | **Triceps** | .72, .95 at .12, 1 at .48, .87 at .8, .36 | about .6, .72 at the floor | M | [21], five men |
| | Front shoulder | .9, 1 at .12, .8 at .65, .2 | .2 rising to .9 | M | [21], five men |
| | Serratus | .65, 1 at .21, .85 at .65, .42 | .31 rising to .65 | E | As the chest: [18], [20] |
| **Overhead press** | **Front shoulder** | .95, 1 at .46, .97 at .63, .3 | about .6 | C | Effort at the shoulder [22], weighted by how much more activity a raised arm needs [23]. Lowering scaled by [24], agreed by [15] standing |
| | **Side shoulder** | As the front shoulder | about .5 | C | Assumed to share its shape |
| | **Triceps** | .56, .83 at .46, 1 at .63 to .81, .71 | about .45 | C | Effort at the elbow [22]. Lowering scaled by [24] |
| | Upper traps | .62, .8 at .25, 1 at .5, .94; holds | .76 falling to .36 | E | Raising the arm, not pressing [25], [26] |
| | Lower traps | .77 rising to 1; holds | .8 falling to .42 | E | [25], [26] |
| | Serratus | .45, .86 at .5, 1 | .88 falling to .4 | E | [25], [26] |
| **Pull-up** | **Lats** | .3, .83 at .29, 1 at .97; holds | .83 falling to .08 | M | [27], 13 climbers on a deep flat hold, not a bar |
| | **Biceps** | .35, 1 at .29 to .45, .86 at .76, .13 | .49 at .34, .13 at both ends | M | [27] eases from half way and [14] peaks near .76, so it holds until both agree |
| | Lower traps | .81, 1 at .04, .59 at .45, .54 | .54 rising to .81 | M | [27], agreed by [14] on a bar |
| | Rear shoulder | .25:.76, .75:1 | .25:.33, .75:.48 | E | A front pulldown, one average for each side of level upper arms [34] |
| | Rhomboids | .85, 1 at .06, .75 at .25, .5 | .45 rising to .6 | E | Early with the lower traps, then the middle level of the one model there is [28] |
| **Reverse lunge**, front leg | **Quads** | 1, .89 at .2, .67 at .44, .2 | .09 rising to 1 | C | Mean of measured knee effort [29] and two models [30], [31]. They differ on how fast it eases. Lowering scaled by [32] |
| | **Glutes** | 1, .84 at .2, .57 at .44, .28 | .08 rising to 1 | C | The same three, which agree. Lowering scaled by [32] |
| | Hamstrings | 1, .72 at .2, .51 at .44, .6 | .5, .42 at .44, 1 | C | [30], [31]. Lowering scaled by [32] |
| | Side glutes | .71, .85 at .24, 1; holds | .88 | C | One model [31]. Lowering is one average [32] |
| | Inner thigh | 1, .9 at .24, .57 at .51, .3 | .15 rising to 1 | E | Effort at the hip [29], since it helps straighten a bent hip. Lowering at the glutes' share |
| **Back squat** | **Quads** | .1:.89, .21:1, .45:.92, .74:.66, .94:.59 | .6 at the top rising to .84 | M | [6], the two outer heads. The bend of the knee gives the height |
| | **Glutes** | .1:.59, .21:.83, .45:1, .74:.74, .94:.5 | about .42 | M | [6]. Hip effort peaks lower than this |
| | Spinal erectors | .1:1, .21:.96, .45:.81, .74:.56, .94:.51 | .53 rising to .89 | M | [6] |
| | Inner thigh | .95, 1 at .25, .9 at .58, .35 | .3 rising to .95 | E | Half way between models of its largest muscle [36], [37] and a recording of a smaller one that hardly changes [35] |
| **Romanian deadlift** | **Hamstrings** | 0:.77, .21:1, .62:.88, .9:.67, 1:.45 | .42 rising to .77 | M | [7], one head only. The bend of the hip gives the height |
| | **Glutes** | .97, 1 at .18, .94 at .4, .55 at .8, .26 | .24 rising to .85 | E | Shape: half way between effort at the hip and the deadlift's glutes above the knees [3]. How much less going down is measured [8] |
| | Spinal erectors | 1, .9 at .5, .7 | .55 rising to .8 | E | Eases a little as the chest comes up. How much less going down is measured [8] |
| | Inner thigh | 1 to .21, .88 at .52, .43 at .93, .21 | .2 rising to .88 | E | Effort at the hip |
| **Bent-over row** | **Lats** | .05:.58, .26:1, .68:.98; holds | .79 falling to .33 | M | [9], 8 people, thirds by the bend of the elbow |
| | **Middle traps** | .05:1, .26:.94, .68:.83; holds | .73 falling to .46 | M | [9]. No peak at the squeeze |
| | **Rhomboids** | As the middle traps; holds | As the middle traps | E | Both pull the shoulder blades together. Never recorded on their own in a row |
| | Biceps | .05:.78, .26:1, .68:.92; holds | .81 falling to .33 | M | [9] |
| | Lower traps | .05:1, .26:.89, .68:.73 | .61, .43 at .26, .79 | M | [9] |
| | Rear shoulder | .05:.6, .3:.85, .7:1; holds | .6 falling to .24 | E | Builds with the row. Lowering at the share kept in a seated row [38] |
| **Biceps curl** | **Biceps** | .18:.57, .53:.72, .84:1 | .58 falling to .45 | M | [10], light weight. Gravity alone would put the peak half way |
| | Forearm | 0:.57, .18:.7, .53:.89, .84:1 | .47 falling to .37 | E | The thumb-side muscle, bending the arm with no weight [39]. Lowering scaled by [40] |
| **Lateral raise** | **Side shoulder** | .04:.28, .41:.51, .82:.84, 1:1 | .49 at .82, .31 at .41, .15 | E | Light dumbbells at a slant in front, past shoulder height [41]. Leverage also rises to the top, but sooner |
| | Front shoulder | .04:.6, .41:.79, .82:.95, 1:1 | .84 falling to .51 | E | Raising the bare arm [42]. Lowering scaled by [12] |
| | Upper traps | .04:.56, .41:.8, .82:.97, 1:1 | .53 at .82, .39 at .41, .19 | E | [41] |
| | Serratus | .04:.4, .41:.69, .82:.97, 1:1 | .48 at .82, .23 at .41, .08 | E | [41] |
| | Rotator cuff | .04:.48, .41:.77, .82:.98, 1:1 | .6 at .82, .45 at .41, .25 | E | [41], the mean of two of its four muscles |
| **Calf raise** | **Calves** | .04:.55, .27:.87, .5:.96, .72:1, .9:.92; holds | .75 falling to .25 | M, down E | Up [11], body weight only, the mean of two muscles. Down: one person's trace |

Where lifting and lowering meet at a turn, the last point is set between the two so that the colour does not jump. Those joins are ours, not the studies'.

**Where the estimates are weakest:** the rhomboids in the pull-up and the row, and the inner thigh in the squat, the Romanian deadlift and the
reverse lunge. Two searches found no recording of either through these lifts. For the rhomboids there is one model that swings up and down. For the
inner thigh there are averages, and models of single muscles that disagree. A good study of any of them would replace our estimate.

Main and helping lists stay as they are. Three deserve a separate look: the forearm and middle traps in the pull-up, and the rear
shoulder in the lateral raise.
<!-- codex-section:end id="spec.form-figure-muscle-timing#ctx.lifts.001" -->

<!-- codex-section:begin id="spec.form-figure-muscle-timing#dec.calculate.001" -->
## Calculate it, or write it by hand?

**Write it by hand from studies.** The engine can work out the effort at a joint from its own poses, and that is a useful check: its
deadlift hip effort lands close to lab measurements off the floor and at the knees, but reads high at the top. It cannot
say which muscle does the work.

- In the deadlift and squat, hip effort is highest at the bottom, while the glutes are busiest higher up. Low-back effort falls by over
  half in the deadlift, while the low back stays just as busy.
- Where hands push on a bar or the floor, the sideways push is unknown, and it changes the sign of the elbow effort.
- Sharing joint effort between muscles by formula puts the glutes, hamstrings and inner thigh all highest off the floor. The
  studies do not.

**Two exceptions,** each worked out once, stored, and labelled "Worked out" on the page:

- **Overhead press, shoulders and triceps.** We found no recording of these muscles through a whole press. The effort at the joints has been
  measured, sideways push included.
- **Reverse lunge, front leg.** We found no recording through the rep here either. Joint effort and two models agree that the bottom is hardest.

When a study and a calculation disagree, show the study. Never average the two and call it measured. Write the disagreement down and lock it with a
test. When two studies disagree on when a muscle eases, hold it until they agree. Where there is no study, blend what there is and call it an estimate.

The lateral raise shows why a study comes first. Its side shoulder was worked out from leverage until a recording of a very similar raise
turned up. Both rise to the top, but the recording rises later, and it covers three helping muscles that leverage cannot.

**Different bodies.** No curves are stored per body. The body-fit work owns the body and the solved rep. Timing follows the load's
height, so it moves with them. Later, a landmark such as "bar passes the knees" can be found in the person's own rep and the curve
stretched to it. Brightness is never scaled by `load.share`, which is not a share of anyone's best lift.
<!-- codex-section:end id="spec.form-figure-muscle-timing#dec.calculate.001" -->

<!-- codex-section:begin id="spec.form-figure-muscle-timing#iface.timing.001" -->
## Interface Contracts

One optional addition to an exercise file. It reuses the file's own `Channel`, and `version` stays 2.

```ts
type TimingHalf = { /** By height: 0 at the bottom, 1 at the top, in both halves. */ level: Channel;
  basis: 'measured' | 'calculated' | 'estimated'; /** Places in `sources`. */ source?: number | number[] };
/** A muscle that is missing keeps one plain colour. */
timing?: Partial<Record<(typeof MUSCLES)[number], { lift?: TimingHalf; lower?: TimingHalf }>>;
```

```json
"timing": { "pecs": {
  "lift":  { "level": [[0, 0.86], [0.08, 0.93], [0.45, 1], [0.75, 0.92], [0.88, 0.72], [1, 0.5]], "basis": "measured", "source": [1, 2] },
  "lower": { "level": [[0, 0.86], [0.05, 0.76], [0.43, 0.72], [0.7, 0.65], [1, 0.39]], "basis": "measured", "source": 1 } } }
```

- **Why height, not the file's `depth`:** five lifts lower first, so `depth` 1 is the bottom in some files and the top in others.
- **Size:** about 0.7 KB for the bench press and 0.9 KB for the deadlift.
- **`parseExercise` rejects** a muscle that is not main or helping in that file, an unknown field, a level outside 0 to 1, `measured`
  without a source, a source that is not in the list, and a muscle whose highest point is not 1.
- **One average for a half** is written as a single point. It never counts as a peak or as holding.
- **What a view reads:** a new engine file, `timing.ts`, with nothing imported from outside. It works the rep out once and fills one
  array per frame with a level for each muscle. The same moment always gives the same answer, so playing and
  dragging the slider agree. `track.ts`, `motion.ts` and the player do not change.
- A muscle's own timing beats the timing of the muscle that covers it.
- In the lunge, only the front leg is marked. The curves say nothing about the back leg. The proof has a `side` for this; the exercise file
  can take it from `feet.rear`.
- `pose.effort` is unused and gives brightness a second meaning. Remove it with the body-fit work.
<!-- codex-section:end id="spec.form-figure-muscle-timing#iface.timing.001" -->

<!-- codex-section:begin id="spec.form-figure-muscle-timing#dec.look.001" -->
## What it looks like

**One red, one blue, and three clear steps.** Main muscles are red and helping muscles blue from the first moment to the last. The owner liked
that, and asked for a lighter start and a clearer difference between a muscle that is at work and one that really pushes:

1. **Lightly working:** pale, and the body shows through.
2. **Working:** solid colour.
3. **Pushing hard,** from 0.85 of its own hardest moment: deep colour, and one of the signs below.

| To choose from | What a pushing muscle does | For and against |
|---|---|---|
| **Glow + tags** (recommended) | Both of the next two | Seen from afar, and says which muscle it is. The busiest picture when five muscles push at once |
| Glow | Throws light on what is round it | Catches the eye first. Does not say which muscle |
| Tags | Its name fills with colour. Until then a small meter under the name shows how close it is | The clearest to read, also without telling colours apart. Needs names switched on |
| Flex | Swells by up to 18 mm and catches the light | The most like a real muscle. The hardest to see in a small picture |
| Lighter start | Nothing more than the deep colour | Calmest |
| Last version | One smooth scale, coloured from the start | Kept for comparing |

Turned down earlier: a line round each muscle, a first glow that ran over the muscles and turned them brown, and scales that changed colour from
peach or yellow to red. In the new glow the light falls only outside the muscle, so its edge stays crisp, and not on a hand or weight in front of it.

- **The scale:** it starts at 0.32 of a muscle's own hardest moment and is full at 0.95. Working muscles hardly ever drop below a third, so a scale
  from zero would waste most of its range. Darker means harder in light and dark mode alike.
- **Shadow must not pass for effort.** Since dark now means hard work, muscles that show timing are lit more evenly than the rest of the
  body. Before that, a quiet thigh in shadow looked as dark as a hard-working one in the light.
- **A pause never starts a push.** While the bar rests on the floor before a deadlift, nothing glows, though the low back works from the first
  moment the bar moves.
- **Can people see it?** Measured on the drawn pixels, as CIEDE2000 colour difference, without counting the glow, the tags or the swelling. About 2
  is the least an eye can notice side by side. "Working" is 0.6 of a muscle's own hardest moment, "light" is 0.35.

  | Main muscles | Indoors | Bright gym | Outdoors | Dim, at night | Red-green colour-blind |
  |---|---|---|---|---|---|
  | Working to pushing, light page: glow, *last version* | 31, *23* | 23, *21* | 11, *13* | 28, *22* | 31, *26* |
  | Working to pushing, dark page: glow, *last version* | 29, *23* | 21, *20* | 10, *12* | 25, *22* | 29, *26* |
  | Light to pushing, light page: glow, *last version* | 43, *38* | 35, *29* | 19, *16* | 40, *34* | 42, *40* |
  | Light to pushing, dark page: glow, *last version* | 41, *38* | 33, *29* | 18, *16* | 38, *34* | 40, *40* |

  "Lighter start" and "tags" are up to 4 higher, since their hardest colour is a little darker. "Flex" is lower, since it brightens the muscle. In full sun glare swallows dark colours, and there the
  step from working to pushing is no better than before. The tags, strips and words carry it. The lights are worked out from screen brightness and
  the light its glass throws back, not measured on a phone.
- **The muscles themselves:** smooth, full shapes, a little lighter over the belly and darker where one dives under the next. Fibres are
  only hinted at, at about a tenth of the first round's strength at the hardest moment, and no longer grow with effort.
- **Words while it plays:** one sentence for each half of the rep, with any muscles that hold. *"Quads and inner thigh off the floor,
  then glutes around the knees. Busy to the top: hamstrings, spinal erectors."* A label that changed with every muscle was tried
  and could not be read in time.
- **Words while it stands still:** the same, and exactly which muscles push hard here, with estimated ones apart as "likely".
- **Strips:** one thin row per muscle, in step with the slider, in the same colours as the figure. Height says the same thing, so colour is
  never needed. The top edge is dashed where the curve is our estimate.
- **Camera:** each lift opens at the angle that shows its muscles. The old angle hid the muscles that matter in a deadlift.
- **Speed:** opens at half speed. At full speed each peak in the deadlift lasts only 0.7 to 0.8 seconds.
- **The bar** bends as real steel would: a 28 mm shaft held at the hands, about 4 mm at the plates for 60 kg and about 1 mm of change at most
  through a rep. The first round drew 10 to 21 mm.
- **Reduced motion:** the figure stands still, and buttons step through the moments worth seeing.
<!-- codex-section:end id="spec.form-figure-muscle-timing#dec.look.001" -->

<!-- codex-section:begin id="spec.form-figure-muscle-timing#ac.acceptance.001" -->
## Acceptance

**The curves.** Each stays within 0.1 of its cited points. A test for each claim in the table above. No level moves by more than 0.03
in a frame at 60 frames a second. No muscle named at its peak below 0.84. The known disagreements with calculated effort still exist.

**Against studies not used to make them.** Only the shape is compared, since loads and people differ. Thirds of the way up, each
against its own highest third:

| Curve | Ours | Held-out study | |
|---|---|---|---|
| Bench press, chest | .96, 1, .79 | .93, 1, .88 | [17] |
| Bench press, triceps | .86, 1, .85 | .91, 1, .85 | [17] |
| Bench press, front shoulder | 1, .85, .48 | 1, .96, .77 | [17] |
| Deadlift, glutes | .93, 1, .57 | .92, 1, .89 | [4], up only |
| Squat, quads | .9, 1, .83 | 1, .97, .8 | [35], three stretches up to .78 |
| Squat, glutes | .63, .96, 1 | .35, .76, 1 | [35], the same |

For the other lifts only the order, or how much a muscle keeps while lowering, can be compared, and it agrees. In a push-up the front shoulder peaks before the chest [13]. On a bar the
lower traps peak early, the biceps and lats later [14]. In a reverse lunge most people's peaks fall on the way up [16]. The outer
hamstring keeps 0.56 of its work while lowering a Romanian deadlift [8], ours 0.61. In a lateral raise the side shoulder keeps 0.63 and the upper
traps 0.48 [12], ours 0.62 and 0.52. **In the row we keep more on the way down than a seated row does** [38]: lats 0.55 against 0.39, biceps
0.63 against 0.4. The order is the same, with lats keeping least and lower traps most.

The highest third agrees in five of the six. The squat's quads peak a little higher up than in the held-out study, which used a heavier weight. **The glutes differ most in the top third of the deadlift.** The figure follows the only
continuous trace; averages over thirds fall less.

**The people looking.** The curves can be right and the picture still misread.

1. Five people first, on a phone, to catch bad wording and hidden muscles.
2. Then 16 beginners, comparing today's look with the chosen one, with the words hidden. After each clip they pick the muscle
   that was at its peak, from four.
3. Pass: the chosen look is right at least 80% of the time, and at most two of the 16 read a paler colour as "off", or a dark one as pain
   or injury.

These pass marks are our choice. No study has tested moving muscle cues on a turning 3D figure.
<!-- codex-section:end id="spec.form-figure-muscle-timing#ac.acceptance.001" -->

<!-- codex-section:begin id="spec.form-figure-muscle-timing#ctx.change-surface.001" -->
## Exact Change Surface And Ownership

- **Now, in the viewer:** `view/timing.ts` and its test, and changes in `view/app.ts`, `index.html`, `renderer.ts`, `looks.ts`,
  `names.ts` and `shot.ts`. No exercise file changes.
- **Now, in the engine:** only how far a loaded bar bends, in `track.ts`, with its tests.
- **After the owner confirms the look:** `exercise.ts` for the type and checks, a new `timing.ts` in the engine, and the curves moved into the
  exercise files. The viewer's copy is then deleted.
- **Owned elsewhere:** body shape, `solve.ts`, `motion.ts` and `track.ts` belong to the body-fit work. It says before `load.share` changes meaning.
<!-- codex-section:end id="spec.form-figure-muscle-timing#ctx.change-surface.001" -->

<!-- codex-section:begin id="spec.form-figure-muscle-timing#ctx.test-plan.001" -->
## Test Plan

- The proof: `node --test design/form-figure-engine/view/timing.test.mjs`. Hosted checks do not run it.
- The engine step adds tests to `figure3d/tests/`, which hosted checks do run: good and bad files, old files unchanged, and the acceptance
  checks above.
- Phone: frame time before and after on a slow phone. So far only a desktop browser at phone size has been tried, at about 60 frames
  a second in every version, glow included.
<!-- codex-section:end id="spec.form-figure-muscle-timing#ctx.test-plan.001" -->

<!-- codex-section:begin id="spec.form-figure-muscle-timing#ctx.task-plan.001" -->
## Parallelization And Task Plan

1. **Plan and moving proof for all 12 lifts.** Done here. **The owner confirms the look.**
2. **Five people on a phone,** with the chosen look. Fix what they miss.
3. **Engine:** the type, the checks, the new file and tests. Move the curves into their exercise files.
4. **Test with 16 beginners.** Go on only if it passes.
5. **The app's own renderer.**

Leave out: pulsing, numbers on screen, ranking muscles, physics in every frame, separate curves for each head of a muscle, curves
per body, and any estimate without its label.
<!-- codex-section:end id="spec.form-figure-muscle-timing#ctx.task-plan.001" -->

<!-- codex-section:begin id="spec.form-figure-muscle-timing#dec.owner-choices.001" -->
## Owner Decisions

Settled:

1. **The colours:** one red for main muscles and one blue for helping muscles, getting deeper and darker, with a lighter start. No change of
   colour on the way.
2. **Worked-out and estimated patterns are shown,** and gaps are filled with our best estimate from models, other studies and how the
   muscles work. The label always stays.
3. **Each muscle is compared only with itself.**

Open: **how should a muscle that really pushes stand out?** Recommended: glow and tags together. Then try it with five people on a phone.
<!-- codex-section:end id="spec.form-figure-muscle-timing#dec.owner-choices.001" -->

<!-- codex-section:begin id="spec.form-figure-muscle-timing#ctx.research-decision-basis.001" -->
## Research And Decision Basis

Four independent model reviews read the same evidence without seeing each other's plans. A fifth pass combined them and settled ties.
They recommended an outline. The owner looked at it and turned it down, so the plan follows the owner. A muscle is named as at its peak from
0.85 instead of their 0.87, because at the bottom of a bench press the chest reads 0.86 and the front shoulder 0.91, too close to name
one and not the other.

Doubts that still stand:

- **The glute peak in the deadlift rests mostly on one study.** In the same study, people's own highest moments are equal below and above
  the knees. Another study is nearly flat.
- **Most curves come from 8 to 35 trained lifters, mostly young men, with heavy weights.** Beginners, women, older people and light
  weights may differ.
- **One spot on the skin stands for a whole muscle.** The parts of the chest, quads and calves do not all peak together.
- **Some lifts rest on less.** The lateral raise comes from a very similar raise with 2 kg, the calf raise from body weight and the curl from a light
  weight. The push-up comes from five men, the pull-up from climbers on a hold, the press from seated lifting, and the
  lunge from split squats. One study of the standing press found the shoulders as active on the way down as up [33],
  and with no weight at all the front shoulder gets steadily busier up to the top [23]. If a better study
  turns up, only numbers change.
- **Some studies report time, not height.** Placing them on our figure can be off by a tenth to a fifth near the top. The squat and Romanian deadlift no
  longer depend on that, because their studies also give the joint angles.
- **Lowering has been studied far less than lifting.**

Sources:
[1] [Król and Gołaś 2017](https://pmc.ncbi.nlm.nih.gov/articles/PMC5400411/) ·
[2] [Mausehund and others 2022](https://doi.org/10.1519/JSC.0000000000003948) ·
[3] [Hanen and others 2025](https://doi.org/10.3389/fbioe.2025.1597209) ·
[4] [Andersen and others 2019](https://doi.org/10.1371/journal.pone.0211021) ·
[5] [Escamilla and others 2002](https://doi.org/10.1097/00005768-200204000-00019) ·
[6] [Yavuz and Erdag 2017](https://doi.org/10.1155/2017/9084725) ·
[7] [Li and Liu 2023](https://doi.org/10.1016/j.jelekin.2023.102812) ·
[8] [Coratella and others 2022](https://doi.org/10.3390/ijerph19031903) ·
[9] [Handa and others 2005](https://doi.org/10.7600/jspfsm.54.159) ·
[10] [Oliveira and others 2009](https://www.jssm.org/volume08/iss1/cap/jssm-08-24.pdf) ·
[11] [Takasaki and others 2025](https://doi.org/10.1589/rika.40.68) ·
[12] [Coratella and others 2020](https://doi.org/10.3390/ijerph17176015) ·
[13] [van den Tillaar 2019](https://pmc.ncbi.nlm.nih.gov/articles/PMC6728153/) ·
[14] [Youdas and others 2010](https://doi.org/10.1519/JSC.0b013e3181f1598c) ·
[15] [Padovan and others 2025](https://doi.org/10.1007/s11332-024-01301-w) ·
[16] [Hoogenboom and others 2024](https://doi.org/10.3390/app142411480) ·
[17] [Solstad and others 2020](https://pmc.ncbi.nlm.nih.gov/articles/PMC7675616/) ·
[18] [Marcolin and others 2015](https://doi.org/10.4085/1062-6050-50.9.09) ·
[19] [Fan and others 2025](https://doi.org/10.22514/jomh.2025.106) ·
[20] [Lin and others 2026](https://doi.org/10.1186/s13102-026-01582-3) ·
[21] [Runciman 1993](https://doi.org/10.48730/wdwz-4p49) ·
[22] [Gundersen and others 2025](https://doi.org/10.1080/14763141.2025.2590028) ·
[23] [Ebaugh and others 2005](https://doi.org/10.1016/j.clinbiomech.2005.03.008) ·
[24] [Padovan and others 2025, seated press](https://doi.org/10.5114/jhk/205466) ·
[25] [Wochatz and others 2017](https://doi.org/10.1080/23335432.2017.1364668) ·
[26] [Sungkue and others 2024](https://doi.org/10.5114/jhk/186972) ·
[27] [Alpsoy 2024](https://openaccess.hacettepe.edu.tr/items/56593e91-58c7-4318-84d4-0ac69d03e07d) ·
[28] [Urbanczyk and others 2020](https://doi.org/10.1111/sms.13780) ·
[29] [Song and others 2023](https://doi.org/10.3389/fbioe.2023.1277493) ·
[30] [Schellenberg and others 2017](https://doi.org/10.1186/s13102-017-0077-x) ·
[31] [Jaeggi and others 2024](https://doi.org/10.3390/jfmk9020068) ·
[32] [Escamilla and others 2025](https://doi.org/10.3390/jfmk10010042) ·
[33] [An and others 2025](https://e-kjab.org/archive/detail/304) ·
[34] [Pugh 2003](https://ufdcimages.uflib.ufl.edu/uf/e0/00/07/72/00001/pugh_g.pdf) ·
[35] [Larsen and others 2021](https://doi.org/10.3389/fspor.2021.719013) ·
[36] [Vigotsky and Bryanton 2016](https://andrewvigotsky.com/abstracts/Vigotsky_2016_ASB_squat_model.pdf) ·
[37] [Pürzel and others 2025](https://doi.org/10.1111/sms.70058) ·
[38] [Padovan and others 2026](https://doi.org/10.5114/jhk/209550) ·
[39] [Kleiber and others 2015](https://doi.org/10.3389/fphys.2015.00215) ·
[40] [Marcolin and others 2018](https://doi.org/10.7717/peerj.5165) ·
[41] [Sciascia and others 2012](https://doi.org/10.1155/2012/783824) ·
[42] [Schwartz and others 2017](https://doi.org/10.1016/j.jelekin.2017.08.005)
<!-- codex-section:end id="spec.form-figure-muscle-timing#ctx.research-decision-basis.001" -->

<!-- codex-section:begin id="spec.form-figure-muscle-timing#ctx.stop-recovery-delivery.001" -->
## Stop, Recovery, And Delivery Boundaries

- Stop after step 1 until the owner has seen the proof.
- If people cannot name the right muscle, keep the strips and the sentence, and leave the figure's colours as they are today.
- If a file's timing cannot be read, show the plain colours. Never show half a pattern.
- Never commit videos, pictures of real people, health data or model weights.
<!-- codex-section:end id="spec.form-figure-muscle-timing#ctx.stop-recovery-delivery.001" -->
