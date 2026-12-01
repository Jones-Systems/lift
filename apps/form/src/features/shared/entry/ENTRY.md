# Entry controls and flow parts

A snapping wheel (age, height, weight) and a number field (everything else) replace ±1 steppers. Two flow parts
sit beside them in `../flow/`. Nothing here is mounted yet; `StepperField` in `ui.tsx` stays until screens move
over. Import from `../shared/ui` (re-exported) or from `entry` / `flow` directly. No part takes
onboarding-specific props. Gallery: `?gallery=1&page=entry`.

| Module | Owns |
| --- | --- |
| `entry/WheelPicker.tsx` | `WheelPicker` (one or two columns), `wheelRowHeight`, `wheelVisibleRows`, `spokenValue` |
| `entry/NumberField.tsx` | `NumberField`, `numberFieldTarget` |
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
- Drag follows the finger one row at a time; a release carries momentum (Reanimated's decay rate, release speed
  capped at 6000 pt/s) and snaps to a row. Under Reduce Motion the release lands on its row without travel.
- One selection haptic per value (`haptic('selection')`, iOS only): per row crossed while dragging, once at the
  settle of a flick, once per typed or adjusted change. No haptic when a step is clamped.
- Tap the selected value to type it on a number pad (decimal pad for fractional steps). A number outside the
  range clamps to the nearest end and is announced ("120 years, the highest allowed").
- Accessibility: each column is one `adjustable` element named for the group and column ("Height, Feet") whose
  value is announced with its unit ("5 feet"); `increment` and `decrement` step by one row, the `activate` action
  opens typing. The rows themselves are hidden from assistive tech.
- Web keys (focusable): Down or Page Down = later value (rows run in value order from the top), Up or Page Up =
  earlier, Home and End, Enter opens typing.
- Sheet-agnostic: it is an ordinary view with its own `GestureHandlerRootView`, so it works in a screen or as the
  children of the shared `Sheet` (the gallery shows both).
- Look (Open Mat v3): a flat paper band with a hairline edge marks the selection; rows fade by per-row opacity
  (`rowFade`, 1 → 0.62 → 0.32 → 0), never a gradient mask; the selected value is the deep-green accent.

### Gesture model

One gesture is a drag across the visible rows followed by a release at no more than the capped velocity
(`maxRowsPerGesture`: 73 rows at Standard, 49 at Large for 64 pt rows). `planGestures` builds the gestures that
move the band between two rows and `applyGesture` replays them, so `entry-wheel` proves that any age from 13 to 120
is reachable from any other in at most three gestures at every row height the component uses.

## NumberField

```tsx
<NumberField label="Reps" value={reps} onChange={setReps} min={1} max={100} />
<NumberField label="Weight, kg" unit="kg" value={kg} onChange={setKg} min={0} max={300} step={2.5} quickSteps={[-10, -5, 5, 10]} />
```

- Tap the number to type it; the value commits on Done or when the field loses focus. Out-of-range or unreadable
  text shows an inline `FieldError` ("Enter a number from 0 to 300 kg."), keeps the typed text on screen and
  leaves the value alone; typing again resumes that text. `errorMessage` from the screen wins over the field's own.
- Minus and plus step by `step`. Held, they repeat after 400 ms and then every 80 ms (`holdRepeat`), stop at the
  ends, and give a haptic for the first three repeats only. Large changes never need a hold: typing and the
  optional `quickSteps` chips ("+5", "−10") reach any value.
- `value: null` shows a dash; the first press lands on `startAt` (default `min`).
- Test IDs keep the stepper scheme: `testID` on the field with the label "Weight, kg, 12 kg", buttons labelled
  "Decrease <label>" and "Increase <label>" (Maestro taps these), the message at `<testID>-error`. New:
  `<testID>-decrease`, `-increase`, `-value`, `-input`, `-chips`, `-chip-<p|n><amount>` (`.` becomes `_`).
- The number is also an `adjustable` element (`increment`, `decrement`, `activate` to type).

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

`<StepProgress step={3} total={9} />` draws one thin segment per step and announces "Step 3 of 9" as a single
`progressbar` (`showLabel` also prints it; `accessibilityLabel` overrides the words). Changes are instant.

`<PermissionPrimer title asking why note? onAllow onNotNow busy? />` says what is about to be asked and why, with
"Continue" and "Not now". The caller requests the system permission from `onAllow` and never before; "Not now"
spends nothing, so the app can ask again later.
