# Body Scan bench

Measures how well Body Scan reads a person's build. It takes photos of made-up people whose joints and lengths are known
exactly, runs Apple's pose reader on them, hands the points to the app's own estimator, and compares the answer with the
truth. The numbers are in [RESULTS.md](RESULTS.md).

```sh
./run.sh <work folder>          # everything on made-up people
./run.sh <work folder> --real   # the same, and recordings of real people
```

Use a work folder outside the repository. The first run downloads about 400 MB, draws about 3,300 photos and then takes about
10 minutes. `--real` downloads another 1 GB from a slow server, which can take an hour; it continues where it stopped. Later
runs reuse the photos and only score again, in a few seconds. It needs macOS, Xcode, Node 24 or newer and Python 3 with numpy;
`--real` also needs ffmpeg. Apple can change the pose reader in any macOS release, so small differences from RESULTS.md on
another version are expected.

| File | Does |
|---|---|
| `fetch.py` | Downloads the public data and checks it against known hashes |
| `people.py` | Turns body surveys into joint lengths; splits people into development and held out |
| `mhr.py`, `bodies.py` | Shapes a 3D body to those lengths and poses it |
| `scans.py` | Clothes, room, light, phone position and pose for each photo |
| `vision.swift` | Draws the photo and reads it with Vision, cropped the way the app crops it |
| `estimate.mjs` | Runs `apps/form/src/body/scan/bodyScan.ts` on what Vision found |
| `score.py`, `real.py` | Compare with the truth and print the tables |

## People

- **Sizes** come from [ANSUR II](https://www.openlab.psu.edu/ansur2/), 6,068 US Army adults measured by hand. Men and women
  count equally here. The survey has no joint centres, so each joint height is the average of several landmarks near that
  joint. The three arm lengths are scaled so that the body's fingertip-to-fingertip length is that person's measured span.
- **Bodies** are the [MHR](https://github.com/facebookresearch/MHR) model (Apache 2.0), stretched to those lengths and
  widened to that person's breadths and depths.
- **Held-out people** are chosen by a hash of the survey number, fixed before anything was tuned. Nothing was tuned on them.
- **Real people** are 17 adults from [COMFI](https://zenodo.org/records/18163808) (CC BY 4.0), filmed with motion-capture
  markers. One was left out because the recording holds two camera calibrations that disagree.

No photo, body, survey row or recording is in this repository. Do not add any.

## What the photos assume

| | |
|---|---|
| Phone | 24 or 26 mm lens, 1.6 to 3.2 m away, at hip height ± 9 cm, tilted ± 1.3° up or down and ± 1.0° sideways |
| Level reading | Off by ± 0.25° |
| Pose | Turned ± 4°, arms raised or dropped ± 4.5° and swept forward or back ± 6°, elbows and knees slightly bent |
| Clothes | Bare or fitted top or loose T-shirt; shorts, leggings or loose trousers; shoes half the time |
| Skin and hair | Seven skin tones, five hair colours, short to long |
| Room | Random walls, floor, furniture, light direction, colour, brightness, blur and noise |

`±` is one standard deviation. These are guesses about home use, not measurements of it.

## Rules for changing the estimator

1. Change one thing, and run the `dev` sets only: `./run.sh <work> dev dev-more dev-rounds dev-days dev-wall`.
2. Compare *Variance explained*. It is the share of the difference between people of one height that the scan accounts for.
   At 0% the scan says no more than the height does.
3. Keep the change only if it also makes sense on real people. A constant that fits one drawn body is not evidence.
4. Run the `held` sets once, at the end. After that they are no longer unseen: change the seeds in `scans.py` before tuning again.

## Data that was not used

MoVi, REHAB24-6 and BodyM allow only non-commercial use, BioCV reserves all rights, and OpenCap needs a login.
