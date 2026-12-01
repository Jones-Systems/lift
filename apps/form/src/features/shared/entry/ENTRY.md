# Entry controls and flow parts

A snapping wheel (age, height, weight) and a number field (everything else) replace ±1 steppers. Two flow parts
sit beside them in `../flow/`. Nothing here is mounted yet; `StepperField` in `ui.tsx` stays until screens move
over. Import from `../shared/ui` (re-exported) or from `entry` / `flow` directly. No part takes
onboarding-specific props. Gallery: `?gallery=1&page=entry`.

| Module | Owns |
| --- | --- |
| `entry/WheelPicker.tsx` | `WheelPicker` (one or two columns), `wheelRowHeight`, `wheelVisibleRows`, `spokenValue` |
| `entry/NumberField.tsx` | `NumberField`, `numberFieldTarget` |
| `entry/InputDoneBar.tsx` | The iOS "Done" bar above the number pad (core `InputAccessoryView`), shared by the wheel and the number field and sized to the entry (`size`) |
| `entry/units.ts` | Pure cm ↔ ft/in and kg ↔ lb, `roundTo`, `clamp`, `snapToStep`, formatters, `bodyLimits` |
| `entry/model.ts` | Pure wheel geometry, momentum and gesture model, typed-number parsing, `holdRepeat` timing, `rowFade` |
| `entry/press.ts` | `useColorPress`: colour-only press feedback over the 90 ms press timing |
| `entry/EntryGallery.tsx` | The gallery page |
| `flow/StepProgress.tsx` | A thin "Step 3 of 9" indicator |
| `flow/PermissionPrimer.tsx` | The plain screen shown before a system permission prompt |

## Size

`size?: 'standard' | 'large'` on the wheel and the number field. Without it they follow `useTextScale().large`.

| | Standard | Large |
| --- | --- | --- |
| Wheel rows | 44 pt, five visible, `value` type | at least 56 pt (64 pt, more with the text scale), three visible, `stat` type |
| Number field buttons and chips | 44 pt | at least 56 pt, chips wrap under the field |
| Unit selector on a wheel | beside the label | stacked beneath the columns |

## WheelPicker

```tsx
<WheelPicker label="Age" testID="age" columns={[
  { label: 'Age', value: age, onChange: setAge, min: 13, max: 120, unit: 'yr', spokenUnit: ['year', 'years'] },
]} />

<WheelPicker label="Height" testID="height" unitSelector={<Segmented … />} columns={[
  { key: 'feet', label: 'Feet', value: feet, onChange, min: 1, max: 8, unit: 'ft', spokenUnit: ['foot', 'feet'] },
  { key: 'inches', label: 'Inches', value: inches, onChange, min: 0, max: 11, unit: 'in', spokenUnit: ['inch', 'inches'] },
]} />
```

- Controlled. A drag, flick, tap-to-type, arrow key or screen-reader step all end in one `onChange` with a value
  snapped to the column (`step`, clamped to `min`…`max`). The wheel follows a parent that changes `value`.
- A parent may refuse or clamp a change (the gallery's height wheel clamps feet and inches to 1′ 8″ … 8′ 6″). The
  wheel looks at the parent's answer after every commit, even if its value did not move, and the band returns to
  the value the parent holds. This assumes the parent updates `value` synchronously, in the same event as `onChange`
  (a state setter does). A parent that answers later, after a request or a debounce, would see the band return to
  the old row at once and then move again when the new value arrives.
- Drag follows the finger one row at a time. A release faster than 120 pt/s (capped at 6000 pt/s) glides. The row
  it will settle on is worked out when the finger lifts, from a native scroll view's deceleration (0.998 per ms, so
  a release at speed v travels about 0.5·v points, clamped to the ends of the column), and is what `onChange`
  reports at once. The glide is one `withTiming` straight to that row with an ease-out cubic over
  `glideDuration` = 3 × distance ÷ speed (about 1.5 s for any flick that goes the whole way, never more than
  1.6 s), which leaves at the finger's own speed and ends exactly on the reported row: there is no second move to
  make up a shortfall. (`withDecay` is not used: Reanimated 4.5.1 multiplies the speed by a total-elapsed-time
  factor every frame, so it covers about 69% of that distance at 60 Hz and 50% at 120 Hz, and the rest had to be
  snapped.) A glide is momentum a touch interrupts, not a UI transition, so the 400 ms transition ceiling is for
  the wheel's short timed moves only. A slower release, and every release under Reduce Motion, settles on its row
  without a glide. Touching a moving wheel catches it. One selection haptic is given at the release.
- Only the rows near the band are mounted: the visible rows plus three beyond them, and twelve more ahead of the
  band while it travels (at most 23). A long jump (Home, End, a typed number) animates only its last twelve rows.
- One selection haptic per value (`haptic('selection')`, iOS only): per row crossed while dragging, once when a
  release commits its row, once per typed or adjusted change. No haptic when a step is clamped.
- Tap the selected value to type it on a number pad (decimal pad for fractional steps). A number outside the
  range clamps to the nearest end and is announced ("120 years, the highest allowed"). While a number is being
  typed the wheel does not drag, so a touch in the entry is the entry's alone, and the selected row's own number is
  hidden so the old value cannot show through the input. On iOS a "Done" bar sits above the pad (the pad has no
  return key; 44 pt at Standard, 56 pt at Large); the entry also commits on return, on Done and when the field
  loses focus. Closing an entry nobody typed into commits nothing, so return never re-reads the displayed text (a
  value between rows, 69.9 shown as 70.0, stays 69.9).
- Values off the grid. The wheel draws (and announces) the row nearest the value: 69.9 on a half-kilo wheel shows
  70.0 and a value outside the range shows the nearest end, so the band and the spoken value always agree. The
  parent's value is not touched until the person acts: a plain tap, or a drag that ends on the row it started on,
  reports nothing, so 69.9 stays 69.9. Moving to another row reports that row's value.
- Accessibility: each column is one `adjustable` element named for the group and column ("Height, Feet") whose
  value is announced with its unit ("5 feet"); `increment` and `decrement` step by one row, the `activate` action
  opens typing. The rows themselves are hidden from assistive tech. While typing, the adjustable steps aside and
  the number input (labelled "Height, Feet, type a value") is the one stop, reachable by VoiceOver and TalkBack.
- Web keys (focusable): Down or Page Down = later value (rows run in value order from the top), Up or Page Up =
  earlier, Home and End, Enter opens typing.
- Sheet-agnostic: it is an ordinary view with its own `GestureHandlerRootView`, so it works in a screen or as the
  children of the shared `Sheet` (the gallery shows both).
- Look (Open Mat v3): a flat paper band with a hairline edge marks the selection; rows fade by per-row opacity
  (`rowFade`, 1 → 0.62 → 0.32 → 0), never a gradient mask; the selected value is the deep-green accent.

### Gesture model

One gesture is a drag across the visible rows followed by a release at no more than the capped velocity
(`maxRowsPerGesture`: 73 rows at Standard, 49 at Large for 64 pt rows). `planGestures` builds the gestures that
move the band between two rows and `applyGesture` replays them, so `entry-wheel` proves, for every start and every
destination (all 108 × 108 ages), that any age from 13 to 120 is reachable from any other in at most three gestures
at every row height the component uses. The model is where a native scroll view's momentum would stop
(`flingDistance`), and the wheel animates straight to the row that picks, so the motion ends on the row the model
and `onChange` name. `entry-wheel` plays the real motion frame by frame at 60 and 120 Hz (`playFrames` in
`stable-reanimated.ts`, with Reanimated's own easing and `rigidDecay` arithmetic) and checks that it ends on that row,
leaves no more than a row to snap in its last 160 ms and never speeds up after the release.

### UI-thread code

Animation completion callbacks, animated styles, reactions and any gesture handler not pinned with
`.runOnJS(true)` are worklets. They may call other worklets, Reanimated and `Math`, and hand a plain JS function and
plain values to `scheduleOnRN`; calling a closure (`useCallback`, a setter) throws on a device, and so does computing
a `scheduleOnRN` argument with a call. Compute on the JS thread first, as `moveTo` and `glide` do.

`entry-worklets` is a static read of call names in every file in `entry/` and `flow/`, not proof that a device
accepts the code. It checks the callbacks of `withTiming`, `withSpring`, `withDecay` and `withRepeat`, the functions
given to `useAnimatedStyle`, `useDerivedValue`, `useAnimatedReaction`, `useAnimatedProps`, `useFrameCallback`,
`useAnimatedScrollHandler`, `runOnUI` and `scheduleOnUI`, unpinned gesture handlers and `'worklet'` functions, when
they are written inline or are named functions declared in the same file, and it flags a call that computes a
`scheduleOnRN` argument. A callback it cannot see (imported, returned by a hook, read from a property or chosen by an
expression) fails the test instead of passing it. It does not look inside functions nested in a callback and does not
check what a callback captures. It takes a called function to be a worklet by its name alone: Reanimated's own
imports, and any name that a file in `entry/` or `flow/` declares with the `'worklet'` directive (`rowFade`). A passing
audit is necessary, not sufficient.

The wheel's pan handlers stay on the JS thread (`.runOnJS(true)`). Moving them to the UI thread is deferred until it can
be checked on a device, and **no product screen should adopt the wheel until that is done and checked on a device.**

## NumberField

```tsx
<NumberField label="Reps" value={reps} onChange={setReps} min={1} max={100} />
<NumberField label="Weight, kg" unit="kg" value={kg} onChange={setKg} min={0} max={300} step={2.5} quickSteps={[-10, -5, 5, 10]} />
```

- Tap the number to type it. When the field held a value, every keystroke that reads as a number inside the range
  reaches `onChange` at once (typing "20" reports 2, then 20), so a screen never reads a stale value. When the
  field was empty (`value: null`) nothing is reported while typing: the entry reports once, when it closes, because
  a rejected entry has no earlier value to go back to. On iOS a "Done" bar sits above the pad (it has no return key);
  return, Done and leaving the field close the entry. Out-of-range or unreadable text shows an inline `FieldError`
  ("Enter a number from 0 to 300 kg.") when the entry closes, keeps the typed text on screen and puts the value back
  to what it was before typing began (the "5" and "50" of "500" are not kept); typing again resumes that text. An
  entry cleared to nothing also puts the value back (12, typed over to 45, backspaced to empty, closes on 12) and
  shows no error. `errorMessage` from the screen wins over the field's own. A rejected entry belongs to the range,
  unit and value it was rejected against: a new `min`, `max`, `unit` or a `value` set by the screen drops it.
- A press on minus, plus or a chip while a number is being typed closes the entry first (committing what was typed,
  or putting the value back if it was rejected) and then steps from that number, so the closing input can never
  commit its stale text over the step. It does this on press-in and again on press, because assistive tech presses
  without a press-in. The closing haptic is skipped: one press, one haptic.
- Minus and plus step by `step`. Held, they repeat after 400 ms and then every 80 ms (`holdRepeat`), stop at the
  ends, and give a haptic for the first three repeats only. Large changes never need a hold: typing and the
  optional `quickSteps` chips ("+5", "−10") reach any value.
- `value: null` shows a dash; the first press lands on `startAt` (default `min`).
- Test IDs keep the stepper scheme: `testID` on the field with the label "Weight, kg, 12 kg", buttons labelled
  "Decrease <label>" and "Increase <label>" (Maestro taps these), the message at `<testID>-error`. New:
  `<testID>-decrease`, `-increase`, `-value`, `-input`, `-chips`, `-chip-<p|n><amount>` (`.` becomes `_`).
- The number is also an `adjustable` element (`increment`, `decrement`, `activate` to type). On the web it takes the
  slider keys: Up or Right = one step up, Down or Left = one step down, Home and End = the ends.

## Reading a value while an entry is open

A wheel commits typed text on return, Done or blur, not as it is typed (a half-typed "3" must not move the band to
13). A number field that held a value reports in-range text as it is typed (one that was empty reports once, when the
entry closes), but a half-typed number can still be a different number (the "1" of "120"). So **a screen must not
read or act on a value while an entry is open**: not on a Continue press, not in an effect. On iOS the Done bar closes the entry; hosts that keep taps from blurring the field
(`keyboardShouldPersistTaps="handled"`) should dismiss the keyboard (`Keyboard.dismiss()`) before reading, or keep
their primary action out of reach until the entry is closed.

## Press feedback and light

Buttons, chips and wheel rows change colour only: 90 ms colour timing on press-in (`useColorPress`), no scale, no
travel, no spring. No gradient, glow or shadow on any entry control.

## Units

`cmToFeetInches(170)` is `{ feet: 5, inches: 7 }` and `feetInchesToCm` of that is 170. Height rounds to whole inches
and whole centimetres, weight to tenths. A value that has been through one conversion is a fixed point, every whole
inch survives a trip through centimetres, and every whole pound survives a trip through kilograms (`entry-units`).
`bodyLimits` holds the accepted ranges (age 13–120, height 50–260 cm, weight 15–500 kg); `heightInchLimits` and
`weightLbLimits` are their imperial equivalents.

## StepProgress and PermissionPrimer

`<StepProgress step={3} total={9} />` draws one thin segment per step and announces "Step 3 of 9" once, as the label
of a single `progressbar` with no separate value (so it is not read twice; `showLabel` also prints it and
`accessibilityLabel` overrides the words). Changes are instant.

`<PermissionPrimer title asking why note? onAllow onNotNow busy? />` says what is about to be asked and why, with
"Continue" and "Not now". The caller requests the system permission from `onAllow` and never before; "Not now"
spends nothing, so the app can ask again later.
