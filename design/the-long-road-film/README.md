# The long road: film source

The ten pictures and loops on `/variations/the-long-road/` are rendered from
these files with Blender 5.3 as a Python module (`pip install bpy numpy scipy
pillow`) and Cycles on the CPU.

| File | Owns |
| --- | --- |
| `core.py` | Bodies at each age, the skeleton, posing, camera, light. Its docstring explains every pose value |
| `heads.py` | Hair, skin, eyes, faces and how they age |
| `wardrobe.py` | Clothes, shoes and packs |
| `sets.py` | Ground, haze, grass, ridges and props |
| `scene_01.py` to `scene_10.py` | One picture each: who stands where, how they move, the light |
| `film.py` | Renders one frame or a whole loop |

The bodies are the realistic meshes of Blender Studio's
[Human Base Meshes 1.4.1](https://download.blender.org/demo/asset-bundles/human-base-meshes/)
(CC0 1.0). Unpack the bundle into `$FILM_SCRATCH/hbm/x/`. `joints.json` holds
joint centres adapted from BodyParts3D, © The Database Center for Life Science,
CC BY 4.0.

    python film.py 7 --w 1400 --samples 16          # the poster frame of scene 7
    python film.py 7 --w 960 --loop                 # every frame of its loop

The horizon lies at the same height in every picture, and nobody stands in the
outer 15 percent, because neighbouring pictures dissolve into each other there.
The people are fictional.
