# 3D figure study

An interactive viewer for the engine in
`apps/form/src/features/shared/figure3d/`, with one clearly muscled body in
two looks, Muscle chart and Evening (dark mode), and three builds: Lean,
Athletic and Strong. It is a WebGL2 page for choosing a direction, not app code.

- Every point of the body stores which muscle it belongs to, how far that muscle
  rises, and how far away its border is. `view/surface.ts` raises and
  fills out the muscles by as much as a build asks for, so a new build adds no
  model file.
- Detail follows the work: worked muscles show fibres and firm edges, resting
  muscles stay quiet.
- One lamp lights the body and casts its shadow. It travels with the camera, so
  every angle is lit and the shadow always agrees with the light.
- Main muscles use one colour and helping muscles another. Lines point to them
  by name, and tapping any muscle names it (`view/names.ts`).
- A trial for all 12 lifts shows when each muscle works hardest:
  see [Muscle timing](#muscle-timing-a-trial).
- The rhomboids lie under the middle trapezius, so the trapezius takes their
  colour. No colour is shown near the groin.
- The body is an artist's sculpt built on scan data, so its face, hands and
  joints look human. The scan supplies what a sculpt lacks: which muscle is
  where. `bake/dress.py` poses and scales the labelled scan like the body, lays
  it on, and lets each border settle into the nearest crease.
- A raised arm is where such figures usually pinch. `bake/skin.py` lays the skin
  of the neck, shoulders and upper trunk as an elastic body in the poses of our
  own lifts that differ most, such as a hang and a press. Each point then gets
  the four bones that follow that shape best. The face follows the skull alone.
  Half-way down the upper arm the skin passes over to the arm bone by a smooth
  curve. Where it stopped at a line, a lifted biceps broke into a corner.
- When a shoulder rises, the trapezius between it and the neck swells by a
  quarter of the rise. Bones alone would leave a dip there. The shader adds one
  smooth bump on each side, from numbers in `view/surface.ts`.
- Skin that is folded shut at rest, as in the armpit, does not grow with a
  bigger build, and its shade fades as the arm opens it.
- The figure is bald and wears plain shorts. Working muscles show faintly
  through the cloth.
- Changing exercise fades the figure and its equipment out and the next one in,
  already in position. Poses of two exercises are never mixed.
- Elbows and knees bend at the joint centres of the skeleton, across a few
  centimetres of skin. The point of the elbow stands out as a corner when it
  bends, and the kneecap turns half as far as the shin.
- A barbell moves like a loaded one. Each lift has a speed profile with a slow
  start and a sticking point, the joints follow the bar's own path, the bar
  bends, and in a deadlift the plates rest on the floor until it takes their
  weight. These profiles are estimates, not recordings of a lifter.
- The lower back and the rows of the abdominals are placed from landmarks. The
  shoulder blade, triceps and a few others are let through from a few
  millimetres deeper, where the scan buries them.
- Earlier looks are in this branch's history.

## Muscle timing (a trial)

The plan, the evidence for all 12 lifts and the open choices are in
[`MUSCLE-TIMING.md`](MUSCLE-TIMING.md).

`view/timing.ts` says how active each main and helping muscle is as the load
rises and falls, for all 12 lifts, and whether that was measured, worked out or
estimated. The exercise files are unchanged. A number compares a muscle with
**its own** hardest moment in the rep, and does not rank one muscle above
another. The numbers come from the studies listed in that file, laid over our
figure's own movement.

- Main muscles are red and helping muscles blue: pale while they work lightly,
  solid while they work, and deep when they push hard. Buttons compare ways to
  make a pushing muscle stand out: a glow, name tags, swelling, or colour alone.
  They are listed in `view/looks.ts`.
- While it plays, one sentence covers each half of the rep. While it stands
  still, the page also names the muscles that push hard at that moment, and calls
  the estimated ones likely.
- One strip per muscle sits in step with the slider, in the same colours as the
  figure. Its top edge is dashed where the curve is our estimate.
- The figure opens at half speed.
- With reduced motion on, the figure stands still and buttons step through the
  moments worth seeing.

`node --test design/form-figure-engine/view/timing.test.mjs` checks the curves,
that nothing flickers, and that the shapes agree with studies that were not used
to make them.

## Compare with real athletes

[`match/`](match/README.md) scores every lift against tracked athletes, in degrees
per limb, and draws the figure beside real frames.

## Run the viewer

```sh
# from the repository root, with esbuild 0.25 installed in the working directory
node design/form-figure-engine/tools/build.mjs .scratch/figure-viewer
python3 -m http.server 8791 --bind 127.0.0.1 --directory .scratch/figure-viewer
```

`tools/check-browser.mjs` (macOS, Google Chrome) then checks phone width, views
in step, muscle names, zooming with the wheel, that shadows only darken the floor, frame pacing, rapid switching and recovery from a lost graphics
context. `tools/shots.mjs` draws contact sheets. Both write to `./shots`.

The build also writes `full.html`, `live-chart.html` and `live-evening.html`,
single files with the figure inside.

## Rebuild the model

The result is committed in `apps/form/assets/figure/`; rebuild it only to change
the body. Use Python 3.12 with `bake/requirements.txt`, in an empty folder:

1. From [BodyParts3D 4.0](https://lifesciencedb.jp/bp3d/) put
   `isa_element_parts.txt` in `raw/`, and unpack `isa_BP3D_4.0_obj_99.zip`
   (SHA-256 `ac7d9ab0b3d75b4c75445f0f39e3782f309bbb321d2191f449773107ae504793`)
   under `build/obj/`.
2. Run `bake/index.py`, `bake/bake.py`, `bake/bake2.py`, `bake/shape.py`,
   `bake/body.py`, `bake/profile.py build` and `bake/figure.py`. That is the
   labelled scan. Rename `build/figure.json` and `.bin` to `build/labelled.*`,
   and `build/anatomy.json` and `.bin` to `build/scan-anatomy.*`.
3. Unpack the
   [Human Base Meshes 1.4.1](https://download.blender.org/demo/asset-bundles/human-base-meshes/)
   bundle (SHA-256 `811f43accbb31a88266d932f8f5563b2d13586fca0ba2693aad1f5fe582b3515`)
   and run `bake/human.py <path to human_base_meshes_bundle.blend>` with a Python
   that has `bpy` 5.3.1. Run `tools/poses.mjs`, which writes how the bones move
   in every lift, then `bake/dress.py`. It takes about 40 seconds.
4. Copy `build/anatomy.json`, `build/figure.json` and `build/figure.bin`
   together. The figure index holds the size and checksum of the mesh, and
   loading fails if they do not match.

Repeat from `tools/poses.mjs` if a new lift or a new shoulder rule makes the test
of the skin in `figure3d/tests/engine.test.cjs` fail.

See `THIRD-PARTY-NOTICES.md` for the licence and the parts Form authored.
