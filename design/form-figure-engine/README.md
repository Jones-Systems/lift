# 3D figure study

An interactive viewer for the engine in
`apps/form/src/features/shared/figure3d/`, with five looks of one clearly
muscled body: Muscle chart, Warm studio, Everyday athlete, Textbook and Evening.
It is a WebGL2 page for choosing a direction, not app code.

- Every point of the body stores which muscle it belongs to, how far that muscle
  rises, and how far away its border is. `view/surface.ts` raises the muscles by
  as much as a look asks for, so a new look adds no model file.
- Main muscles use one colour and helping muscles another. Lines point to them
  by name, and tapping any muscle names it (`view/names.ts`).
- The rhomboids lie under the middle trapezius, so the trapezius takes their
  colour. No colour is shown near the groin.
- Some borders are placed from landmarks, because the scan's muscles sit too
  deep there: shoulder blade, lower back, abdominals and rear forearm.
- Two earlier rounds, technical and friendly, are in this branch's history.

## Run the viewer

```sh
# from the repository root, with esbuild 0.25 installed in the working directory
node design/form-figure-engine/tools/build.mjs .scratch/figure-viewer
python3 -m http.server 8791 --bind 127.0.0.1 --directory .scratch/figure-viewer
```

`tools/check-browser.mjs` (macOS, Google Chrome) then checks phone width, views
in step, muscle names, frame pacing, rapid switching and recovery from a lost graphics
context. `tools/shots.mjs` draws contact sheets. Both write to `./shots`.

## Rebuild the model

The result is committed in `apps/form/assets/figure/`; rebuild it only to change
the body. Use Python 3.12 with `bake/requirements.txt`, in an empty folder:

1. From [BodyParts3D 4.0](https://lifesciencedb.jp/bp3d/) put
   `isa_element_parts.txt` in `raw/`, and unpack `isa_BP3D_4.0_obj_99.zip`
   (SHA-256 `ac7d9ab0b3d75b4c75445f0f39e3782f309bbb321d2191f449773107ae504793`)
   under `build/obj/`.
2. Run `bake/index.py`, `bake/bake.py`, `bake/bake2.py`, then
   `bake/profile.py build` and `bake/figure.py`.
3. Copy `build/anatomy.json`, `build/figure.json` and `build/figure.bin`
   together. The figure index holds the size and checksum of the mesh, and
   loading fails if they do not match.

See `THIRD-PARTY-NOTICES.md` for the licence and the parts Form authored.
