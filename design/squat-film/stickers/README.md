# Sticker pilot • one-page guide

This is a local developer measurement. **One person cannot qualify a claim.** Get separate approval and consent before recording. Keep everything in an owner-only, unsynced local directory (mode 700) outside Git. No sharing, uploads or app changes.

## Film once, about ten minutes including setup

1. Use the rear camera on a level tripod, 3 m away, lens 0.95 m high, perpendicular to the side of the person. Keep the whole body, shoes and scale in view. Use 30 fps, normal lens, no zoom changes, mirroring or cuts. Mark tripod and foot positions. Note phone, OS, lens, visible anatomical side and which way the person faces on screen.
2. Place a vertical ruler and a **separate measured check span** parallel to the image in the same plane as the visible joints. Use clearly marked endpoints, e.g. 1,000 mm and 500 mm. Verify both lengths physically. A second number copied from the first cannot check the scale.
3. Put contrasting dots on the near lateral hip (greater trochanter), outer knee (lateral epicondyle), outer ankle (lateral malleolus) and shoulder tip. Use a different colour on the far side where visible. Agree on landmarks before filming. These are surface references. This kit cannot test heel contact or ankle bend.
4. Record one MOV or MP4 under three minutes. Hold standing, do three comfortable unloaded squats, pause briefly at each bottom and stand still before each rep. Step away, return to the marks and repeat three times without stopping the video. Leave a second in each hold. Keep the ruler, clothing and stickers fixed.

## Mark without Vision, then analyze

Use macOS with Swift command line tools and Node 24.2+. From the checkout root, substitute the local paths. The example means anatomical left visible, facing screen right, **check span** 500 mm.

    node design/squat-film/stickers/pilot.mjs mark /path/to/clip.mov left right 500

Use left/right arrows to step, Shift for ten frames and Return to select. For each rep choose standing, halfway down, bottom and halfway up. Select the first of three still frames in each hold. Click once to magnify and again to set the centre. Mark ruler and check endpoints A then B when prompted. Unprefixed joints are near. Press Space for every hidden or uncertain dot. Delete undoes and Return accepts a frame. Esc cancels without saving. Four frames repeat in random order without first marks. Marking takes additional time. Keep marks.json with the original movie.

Supply the **ruler** length in millimetres for the single analysis command.

    node design/squat-film/stickers/pilot.mjs analyze /path/to/clip.mov 1000 /path/to/marks.json

Read report.json in that same folder. Existing files are never replaced. Use a fresh private folder for a new run. Remove the private files according to the consent agreement.

## Read the result

Start with status, calibration.errors and findings. **Inconclusive** means do not interpret the offsets. A repeat discrepancy ≥2 mm, scale disagreement ≥2 mm per metre, missing required repeats or fewer than two paired frames at any hold for a near joint triggers this warning. These checks cannot catch consistent misplacement, two wrong lengths in the same proportion, perspective or skin motion.

The report groups frames by set, rep and depth. secondMinusFirstMm compares both sets’ median offsets at each depth. Vectors are [forward, down] in mm, Vision minus sticker. Scatter is sample SD of paired residuals during a hold. Angle errors in degrees compare the same frames using knee interior, trunk–thigh bend, absolute lean and signed thigh above horizontal. Counts within 5° (lean 3°) describe agreement only. A 3 mm per-axis offset and 2 mm vertical hip drift are exploratory flags, not validated limits at this setup. No estimate of later-day change or anatomical joint centres.

A detection needs confidence ≥0.5. Hidden stickers, misses and possible wrong sides are excluded without filling. Detector misses also count when stickers are hidden. A closer opposite point by >10 mm raises suspicion. A swap flag also requires two stickers >35 mm apart and both assignments improving by >10 mm. Check sideTestable before interpreting zero swaps. Neither flag proves identity.

Generated checks use `node design/squat-film/stickers/check.mjs`. Add `--vision` for a Mac decode and Vision smoke test with FFmpeg and libx264. No person or stored footage is needed.
