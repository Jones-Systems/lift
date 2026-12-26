# Grove's reusable parts

Each part stands on its own, so another design can take one without taking Grove. They need only the shared motion helpers
and a `Theme`. All of them stay still for reduced motion, take no touches of their own and never hold back a tap.

| Part | What it does | To use it |
| --- | --- | --- |
| `SetTrail` | The whole workout as one path. Large marks are exercises, small stones are sets, and a bird hops an even share of the way for each logged set. Finished exercises bloom. | `<SetTrail theme sets={[3, 2, 2]} done={4} />`. Give the parent the progress role and value. `layTrail` in `trail.ts` has the spacing. |
| `Flower` | A paper flower that grows from the ground, with its children (a number) riding on top. | `<Flower stem={60} head={26} grown={seen} order={i}><Text>12</Text></Flower>`. Pass `look` for other colours. |
| `SetStrip` | One exercise's sets side by side: name and weight on the left, one small flower per set with its reps above. Sets not done yet are buds. | `<SetStrip theme name sets weight={kg => '…'} />` |
| `Wreath`, `RingRider` | Leaves that rustle in a passing gust, one blossom for each logged set, and a bird riding the end of a draining ring. | See `training/RestDial.tsx`. |
| `Meadow` | Sky, two slow clouds and a meadow with moving grass, behind any page. | `<Meadow width paper alive ground={120} />` as the first child. |
| `Petals` | One shower or burst of petals, then nothing. | `<Petals width height from={260} />` |
| `Bird` | The robin, with a wing that opens with `lift`. | `<Bird size={28} lift={value} />` |
| `CountUp` | A total that counts up once and never moves its neighbours. | `<CountUp theme value={56} label="reps" />` |
| `Tick` | Nudges a number the way it changed. | `<Tick value={reps}>…</Tick>` |
| `useSeen` | True once a part has scrolled into view. | `const { ref, seen } = useSeen()` |

The athlete you can turn lives in `../athlete3d`. `<Athlete theme move="cheer" size={220} playing />` stands it in a scene, in
the edition's own outfit, and shows the flat paper figure where 3D is not available. Its licence asks for `<BodyCredit>` on
the same screen.

Whole pages and their parts, one folder up:

| Part | What it does | To use it |
| --- | --- | --- |
| `Ready` | Names the workout and lists it before anything starts. | Add the edition to `asksFirst` in `index.tsx`. That also gives it the workout editor and the separate settings and schedule. |
| `editor/` | Changes the workout itself: exercises, order, sets, reps and weights. | Comes with `asksFirst`. `editor/model.ts` holds the rules. |
| `PlanRow` | A short exercise row that opens to the moving figure and one cue at a time. | `<PlanRow move order unit theme arrive open toggle />` |
| `MoveIcon` | A small figure doing one repeat of its exercise, then standing still. | `<MoveIcon move={move} size={64} order={i} />` |
| `progress/Unfold` | Opens and closes a part by gliding its lower edge, so nothing below jumps. | `<Unfold open>…</Unfold>` |
