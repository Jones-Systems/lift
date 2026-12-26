# 3D figure study

An interactive viewer for the engine in
`apps/form/src/features/shared/figure3d/`, with two looks, Muscle chart and
Evening (dark mode), and three builds, Lean, Athletic and Strong.
The main WebGL2 viewer uses the male figure. The contact sheet can also
draw the [female figure](#rebuild-the-female-figure). Both are studies.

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
- Both figures wear shorts. The female figure also wears a sports top.
  Working muscles show faintly through the cloth.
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

## Compare with real athletes

[`match/`](match/README.md) scores every lift against tracked athletes, in degrees
per limb, and draws the figure beside real frames.

## Other bodies

`figure3d/fit/` gives the figure a person's build and fits every lift to it: `person.ts` weighs what was measured against the average for
their height, `shape.ts` reshapes the body, `fit.ts` solves the lift and `guide.ts` says what it means for them.
[`BODY-PROPORTIONS.md`](BODY-PROPORTIONS.md) is the plan and what it shows. Build the viewer and open `bodies.html` to see any lift on four people.
`bodies/averages.py` makes the averages from the public ANSUR II survey.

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

## Rebuild the female figure

Use the same bundle and Python environments as above. Start in a separate
empty folder with `build/scan-anatomy.json` from step 2. The bake reads
the checked-in male figure as the shared mesh. Rebuild this companion
whenever that mesh changes.

1. With Blender's Python, run `bake/human.py <bundle.blend> --female`.
   This reads `GEO-body_female_realistic`. It sets the feet apart, eases
   the arch in the back and carries the head 10 mm back with the shoulders.
   A scale of 1.032 puts the sculpt near the study's stature. Hinge centres come from the sculpt's rings. The hips,
   shoulder sockets, neck and skull base are estimates from its contours.
   Spine depth follows the proportions of the reference skeleton. The
   [measurements](BODY-PROPORTIONS.md) live in `anatomy.json` under `figure`.
2. With Python 3.12 run `bake/transfer.py`. It matches the fine sculpts
   before applying their difference to the shared mesh. The coarse cages
   have 10,582 points each. At level two the order differs at 21,348 of
   169,362 points. Matching neighbours from the cage edges inwards restores
   every edge. The bake smooths the cloth, removes the relief beneath it and
   measures the dressed outline for contacts. Keep the intermediate arrays
   out of the viewer and the repository.
3. Copy only the three files in `build/female/` to
   `apps/form/assets/figure/female/`. The binary holds positions, relief and
   signed millimetres to the sports top's edge. Pass its header, its bytes and
   the original `figure.bin` bytes to `readFigure`. The reader checks the
   shared file and the finished mesh. The index offsets, size and checksum
   describe the expanded mesh. Triangles, muscle labels, borders, fibres,
   ambient shade and bone weights all come from the shared file.
4. To draw a contact sheet, copy the `female/` directory into the viewer
   output beside `figure.bin` and open
   `shot.html?model=female&ex=overhead-press&d=1&yaw=0,90`. This uses
   the sculpt's original muscle size and definition. Use `build=sculpt`
   for the same setting on the first figure. Keep both garments on in
   every view.

### Check the shipped companion

From the repository root with the app dependencies installed, choose a
new test directory outside the checkout. The staging command expands the
packed mesh there and copies the existing engine tests and their inputs.
It leaves the checkout alone. Use Node with TypeScript support.

```sh
stage="$(mktemp -d)/figure"
node design/form-figure-engine/bake/stage.mjs "$stage"
NODE_PATH="$PWD/apps/form/node_modules" node --test --test-concurrency=1 \
  --test-name-pattern='mesh and its index|every main and helping|elbows and knees bend|skin is not folded|skin of the neck|no build folds|in a hang|a lifted arm|the deltoid swings|is physically possible' \
  "$stage/apps/form/src/features/shared/figure3d/tests/engine.test.cjs"
```

These checks cover binding, muscle coverage, folds, stretch, shoulder
motion and all 12 unfitted lift audits. The collision outlines in the
engine are still calibrated to the original figure. Two separate tests
against those fixed tables fail on the companion. The head outline point at
1.62 m up and 0.14 m forward is 6.38 mm from the nearest skin point
(the test requires under 6 mm). At 1.04 m
the trunk half-width is 128 mm where the table assumes 150 mm. Passing
the lift audits alone cannot establish exact clearance on this skin.
