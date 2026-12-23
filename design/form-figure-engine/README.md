# 3D figure study

An interactive viewer for the engine in
`apps/form/src/features/shared/figure3d/`, with seven friendly looks drawn from
the same body and the same motion: Soft sculpture, Clay, Vinyl toy, Balloon,
Artist mannequin, Felt and Coach. It is a WebGL2 page for choosing a direction,
not app code.

- `view/forms.ts` reshapes the anatomical skin when the page loads: smoothing,
  thickness, head shape, pinched or ball joints. The skeleton, grips and footing
  stay the same, so a look cannot change how an exercise moves, and a new look
  adds no model file.
- Main muscles use one colour and helping muscles another. Deep back muscles
  colour the skin above them.
- An earlier round of technical looks (exposed muscle, glass, engraving and
  others) is in this branch's first commit.

## Run the viewer

```sh
# from the repository root, with esbuild 0.25 installed in the working directory
node design/form-figure-engine/tools/build.mjs .scratch/figure-viewer
python3 -m http.server 8791 --bind 127.0.0.1 --directory .scratch/figure-viewer
```

`tools/check-browser.mjs` (macOS, Google Chrome) then checks phone width, views
in step, frame pacing, rapid switching and recovery from a lost graphics
context. `tools/shots.mjs` draws contact sheets. Both write to `./shots`.

## Rebuild the model

The result is committed in `apps/form/assets/figure/`; rebuild it only to change
the body. Use Python 3.12 with `bake/requirements.txt`, in an empty folder:

1. From [BodyParts3D 4.0](https://lifesciencedb.jp/bp3d/) put
   `isa_element_parts.txt` in `raw/`, and unpack `isa_BP3D_4.0_obj_99.zip`
   (SHA-256 `ac7d9ab0b3d75b4c75445f0f39e3782f309bbb321d2191f449773107ae504793`)
   under `build/obj/`.
2. Run `bake/index.py`, `bake/bake.py`, `bake/bake2.py`, then
   `bake/profile.py build`.
3. Copy `build/anatomy.json` and `build/anatomy.bin` together. The index holds
   the size and checksum of the mesh, and loading fails if they do not match.

See `THIRD-PARTY-NOTICES.md` for the licence and the parts Form authored.
