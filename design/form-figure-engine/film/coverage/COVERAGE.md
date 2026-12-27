# Body coverage on the film bench

This is a deterministic development panel. It needs no corpus, saved seeds, participant records or held-out partitions.
It calls the figure fitter, motion sampler and camera directly. It changes no assessment code and enables no features.

## Inputs

- The [NCHS 2021–23 tables 3 and 7](https://www.cdc.gov/nchs/data/series/sr_03/sr03-050.pdf)
  supply sex-specific adult median heights and weights, 5th and 95th percentiles and ages 70–79 medians.
  Height tails are estimates, not reported percentiles. Use the median ± 2.326 times the 5th-to-95th span
  divided by 3.29, assuming normal tails. That gives about 157.5–192.9 cm and 145.0–177.4 cm.
- [The engine's fitted covariance](../../../../apps/form/src/features/shared/figure3d/fit/person.ts)
  and [its derivation](../../bodies/averages.py) set the segment ranges. For isolated axes, move a sum by
  two conditional standard deviations, distributing the change among its parts in proportion to their covariance
  with the sum. Hold other inputs fixed. The fitter still reconciles height, so changing leg length necessarily
  changes relative trunk length. Combined cases use a one-standard-deviation shift with correlated changes.
  These are stress cases, not observed joint distributions. Both templates share the rig and mass fractions.
- The fixed 40 kg test load makes the load share depend on mass. The solver does not simulate tissue bulk,
  occlusion by clothing or ageing. Age alone is a negative control. The two older combinations per group
  use the older medians with an independent proportion and motion limit. Do not attribute either limit to age.
- The 18° squat and pull input comes from the [existing ankle stress cases](../../BODY-PROPORTIONS.md#what-it-shows).
  The separate rise squat pivots at 18° for every body. The Romanian deadlift cap of 64° approximates one
  standard deviation below the reported movement mean in [Lee et al., table 3](https://doi.org/10.1016/j.jesf.2018.08.001).
  These are motion inputs, not diagnostic thresholds. Score the actual generated movement, not the input caps.

Each of the 36 profiles performs one smooth rep of five lifts plus the heel-rise squat. The same clock and
camera settings are used across profiles. Compare a 3.4 m side view with a projected bar, the same without
bar samples, simulated joint errors with the bar, 23° yaw, and a 2 m close view. The latter two keep the
requested view set to side to test whether the observations contradict it. The error panel repeats a single
seed for matched contrasts. Its frequency of failures is not an estimate of camera reliability.

## Running

Use Node 24.24 or later and Swift on macOS. From the repository root, run the standalone design test
(outside the app and service test discovery roots) with
`node --test --test-concurrency=1 design/form-figure-engine/film/coverage/coverage.test.mjs`.

For the complete comparison, point TRUNK and READER at separate clean Lift checkouts containing the
assessment and experimental reach reader. The reference revisions are
`9edf8f4c2bf40d284d25c6d1ef2a50c210222e3d` and `43ade62c1f00b4332e4f33c8572392516a358966`.
Use a fresh temporary directory outside the repository for OUT. Keep the summary before removing scratch.
On hosts without build-gate, invoke the same swiftc command directly.

```sh
bench=design/form-figure-engine/film/coverage
ios="$TRUNK/apps/form/modules/form-movement-vision/ios"
build-gate run --label Lift -- swiftc -j 1 "$ios/MovementTypes.swift" "$ios/LiveKinematicsEngine.swift" "$bench/main.swift" -o "$OUT/live"
node "$bench/evaluate.mjs" "$TRUNK" "$READER" "$OUT/live" > "$OUT/rows.jsonl"
node "$bench/summary.mjs" < "$OUT/rows.jsonl"
```

## Reading the output

- One row per profile, task and condition. Failed fits are explicit and stop aggregation. The preview covers
  the stationary first second. Compare readiness separately with the bench's whole-body rule (film) and
  in-frame near-side core joints (core), both within 15° yaw. Neither geometry test measures actual visibility.
- Recognition receives no selected exercise. A pattern alone gives no exact lift answer. Live Swift and
  recorded TypeScript counting get the selected lift. A returned zero is wrong, a refusal is unknown.
- Compare first-rep minimum knee and elbow, peak shoulder–hip–knee bend and bottom thigh to 3D geometry
  within 5°, bottom lean within 3°. The projected angle need not equal the anatomical angle. This is a test
  of that difference, not proof of a detector error. Flat shin uses 6° on flat trials. Heel is a separate event.
- Drift is relative to unsmoothed projected vertical travel, tolerance 0.05. Score only tracker-source answers.
  Speed tests smooth ascents only. The bar is a projected point with perfect positions where visible.
  No pixel tracking or start selection is exercised. The separate draw script renders a fixed appearance.
- Guidance receives no approved evidence. Both disabled gates must withhold. Unknowns here give no evidence of
  suggestion accuracy. Each component is probed independently even when preview would stop the workflow.
- Leave-one-profile-out ranges express sensitivity to a single synthetic profile. These matched, repeated
  inputs do not support population confidence intervals, demographic comparisons or release decisions.
