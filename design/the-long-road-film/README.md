# The long road: film source

The ten pictures and loops on `/variations/the-long-road/` are rendered from
these files with Blender 5.3 as a Python module (`pip install bpy numpy scipy
pillow`) and Cycles on the CPU.

| File | Owns |
| --- | --- |
| `core.py` | Bodies at each age, the skeleton, posing, camera, light. Its docstring explains every pose value |
| `heads.py` | Hair, skin, eyes, faces and how they age |
| `wardrobe.py` | Clothes, shoes and packs |
| `sets.py` | Ground, haze, grass, ridges and simple props |
| `props.py` | The car, boots, ballet slippers and desk chair |
| `scene_01.py` to `scene_10.py` | One picture each: who stands where, how they move, the light |
| `scene_11.py` | The still picture behind the closing section |
| `film.py` | Renders one frame, or the part of a loop that moves |
| `finish.py` | Colour, small retouches, and the files the page uses. What does not move in a film is the full-size picture itself |

The bodies are the realistic meshes of Blender Studio's
[Human Base Meshes 1.4.1](https://download.blender.org/demo/asset-bundles/human-base-meshes/)
(CC0 1.0). Unpack the bundle into `$FILM_SCRATCH/hbm/x/`. `joints.json` holds
joint centres adapted from BodyParts3D, © The Database Center for Life Science,
CC BY 4.0.

    python film.py 7 --w 2000 --samples 14            # the picture of scene 7
    python finish.py poster 7                         # its webp for the page
    python film.py 7 --loop --w 1440 --samples 6      # every frame of its loop
    python finish.py loop 7                           # its webm and mp4 (needs ffmpeg)

`FILM_SCRATCH` holds the meshes, `FILM_OUT` the rendered frames and `FILM_PUB`
the finished files.

The horizon lies at the same height in every picture, and nobody stands in the
outer 15 percent, because neighbouring pictures dissolve into each other there.
The people are fictional.
