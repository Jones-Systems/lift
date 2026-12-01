# System

The Open Mat 4 design system as shared React Native code: a theme (text size and mode), tokens, one press
primitive and the common components. **Nothing here is mounted in a product screen yet.** A later change mounts
`FormThemeProvider` once in the shell and swaps screens over to these components one flow at a time.

```ts
import { FormThemeProvider, useFormTheme, Button, Card, ListRow, TabBar, tabBarFootprint } from '../shared/system';
```

Gallery page: on web open `?gallery=1&page=system`. The page has Mode (Basic, Advanced) and Text size (Standard,
Large) switches, Reduce Motion and Reduce Transparency toggles, a workout and Coach toggle, a composed Today
shell and every component in every state. Two open owner choices are toggles that start off: **Key light** and
**Cards settle** (see below). The starting state can be set in the address:
`&mode=advanced&text=large&motion=reduced&transparency=reduced&workout=off&coach=on&keylight=on&card=settle`.
Coach is off by default: the tab set is four.

## Files

| File | Owns |
| --- | --- |
| `tokens.ts` | Colour roles, type ramp per size, density per size, radius, stroke, elevation e0 to e3, focus ring, press constants and `pressedTint`, page light, chrome values. Additive to `../tokens`; nothing there is edited. |
| `theme.tsx` | `FormThemeProvider`, `useFormTheme`, `resolveTextSize`, `typeStylesFor`, the `TextSizeStore` adapter type |
| `press.tsx` | `usePressMotion`, `PressSurface`: press feedback, keyboard focus ring, optional haptic, a touch area larger than the drawn surface |
| `slide.ts` | `useSlide`: the rigid slide used by the segmented thumb and the tab slip |
| `components/` | `Button`, `IconButton`, `Card`, `ListRow`, `Chip`, `ChipRow`, `Badge`, `SegmentedControl`, `EmptyState`, `Wordmark`, `AppHeader`, `TabBar` (and `tabBarFootprint`), `WorkoutStrip`, `PageBackdrop`, `SystemText` |
| `SystemGallery.tsx` | The gallery page |

## Text size and mode

- Text size has two layouts, **Standard** and **Large**. Large is a designed layout (rows stack, targets are at
  least 56 pt, pills are 64 pt), not a zoom, so each size has its own table in `tokens.ts`.
- The preference is `automatic`, `standard` or `large`. Automatic resolves to Large when the system text scale
  (the window's `fontScale`) is 1.57 or more. `largest` is true from a scale of 2.39
  with Large in force; charts and the week strip become lists there. An explicit choice always wins over the
  system scale.
- The preference lives in memory. `FormThemeProvider` takes an optional `store` (`read`, `write`) to persist it;
  without one nothing is stored. The store is **read once**, when the provider mounts, so a store object created
  fresh on every render is harmless (a store handed in later is used for writes only). `read` and `write` may
  return a promise or any promise-like (a `then` method is enough); a rejected write is swallowed and the choice
  holds for the launch. A stored value only seeds the preference, and a choice made before an asynchronous read
  returns is never overwritten.
- `mode` (`basic` or `advanced`) is passed in by the shell. Advanced rows are 44 pt (56 at Large) against 52 (64)
  in Basic and show more detail. Mode never changes the tab set.
- `useFormTheme()` works without a provider (Basic, Automatic) so a component or a gallery page never fails for a
  missing one. It reads only the text scale, as a number: a window change that leaves the scale alone (a rotation,
  a split view) re-renders nothing. Under a provider it subscribes to nothing at all.
- Type grows with the system text scale up to a cap per role: display roles to 1.5x, the wordmark and tab labels
  not at all, everything else until it reaches 32 pt (`typeCeiling`; the multiplier is rounded to 0.01, so a role
  can land a fraction of a point over, and a role that starts above 32, Large `value`, does not grow).

## Targets

| | Standard | Large |
| --- | --- | --- |
| Minimum touch target | 44 | 56 |
| Primary and secondary pill | 56 | 64 |
| Basic row (Advanced) | 52 (44) | 64 (56) |
| Tab bar | 60 | 68 |

A control drawn smaller than its target (a 32 pt chip) keeps the full target through `PressSurface hit`.

## Press feedback by control frequency

| Class | Controls | Feedback |
| --- | --- | --- |
| A | List rows, chips, segments, tabs | Colour only. No transform, so a row never shimmers when a scroll starts on it. |
| B | Buttons, icon buttons, pressable cards, the avatar, the workout strip | Colour and movement: buttons scale to 0.97; cards and the strip follow the card press below. |

Press-in is a 90 ms timing and release is the snappy spring. Under Reduce Motion nothing moves; the colour change
plays as a short crossfade. The colour is a tint layer faded over the surface (never an animated background), so a
surface keeps its own fill. A disabled surface never animates.

**The tint is always darker than the fill it covers**, so a press is visible without any motion. `pressedTint(fill)`
derives it: action and destructive fills use their pressed roles, white and paper take the pale tint, the pale tint
takes the selection colour, the selection colour takes `selectionPressed`, and a clear fill (a row, a tertiary button)
takes the selection colour. Selected chips, quiet icon buttons, the selected radio row, a tint card and the selected tab
all go through it.

**Card press (open owner choice, `scale` until decided).** `press.card` is `'scale' | 'settle'`, carried by the theme
(`FormThemeProvider cardPress`) and followed by every pressable `Card` and the workout strip.
`scale` is 0.98 with the tint. `settle` moves the card down 1 pt (`press.settleOffset`), tightens its shadow one
elevation step (e1 to e0) and applies the tint, with no scale. Under Reduce Motion `settle` is the tint and the
tighter shadow, with no movement. The gallery's Cards settle switch shows both.

On the web a control shows its focus ring for keyboard focus only: a click that focuses it shows no ring
(`:focus-visible`; a browser that cannot answer shows the ring). Native focus only comes from a hardware keyboard or
Switch Control, so it always shows the ring.

## Rules the components keep

- Flat surfaces: the primary pill is an action fill with an ink shadow and a one-pixel lit top edge. No gradients
  and no coloured glows on any component.
- **Page light (open owner choice, flat until decided).** The page behind a screen is either flat paper (optionally
  with a paper sun) or paper with a quiet key light (`LightBackdrop`, the only gradient in the system). The key light
  is opt-in and defaults to off: `PageBackdrop` draws flat paper unless `keyLight` is set on it or on
  `FormThemeProvider` (token default `pageLight.keyLight = false`). No component depends on it, so choosing either
  option, or the paper sun, touches only `PageBackdrop`. The gallery shows the key light only as a toggle.
- Lucide icons only, through `../icons`. Status is never colour alone: a badge pairs its colour with an icon or the
  word, and a selected chip adds a check and a 2 pt ring.
- Every control has a spoken name; composite rows and the workout strip are one element for assistive tech. The strip's
  label carries the movement, set and live rest; "Double tap to return." is its `accessibilityHint`, so it does not
  change with the countdown.
- Increase Contrast adds real outlines (cards, tab bar, secondary buttons). Reduce Transparency makes the tab bar
  opaque. Reduce Motion is read through `useReduceMotion`.
- A row is pressable or a control row, not both. A pressable `ListRow` is one button, so its `trailing` element is
  decoration (drawn, inert, hidden from VoiceOver); a Switch goes in a row without `onPress`. `trailing` takes
  `chevron`, `none` or an element, never a bare string.
- `AppHeader` draws the avatar as a button only when it has an `onAvatarPress`; otherwise it is a plain disc that
  assistive tech skips.
- `SegmentedControl` on iOS: iOS has no radio-group trait, so each segment says "Text size, Large, 2 of 2" and carries
  `selected`; on Android and the web a segment says "Large, 2 of 2" and carries `checked`, and the group role speaks the
  name. Never both states.
- A loading `Button` keeps its width: the spinner takes the icon's place, or with no icon it floats over the label, which
  stays in the layout but is not drawn.

## Tab bar and workout strip

- The tab bar is a custom component kept behind one name (`TabBar`) so a system bar can replace it later. Every part
  has an id derived from its `testID` (default `system-tab-bar`): `-capsule`, `-slip`, `-accessory`, `-large-label`
  and `-<tab key>`, so two bars on one page never collide.
- **Semantics.** RN 0.86 maps `tablist` and `tab` to no iOS trait; only `tabbar` has one. So on iOS the capsule is
  `tabbar` and each tab a `button` with its `selected` state; on Android and the web they are `tablist` and `tab`.
- **Enlarged label.** At Large, or with a large system text scale (tab text never grows, so the system scale
  counts even when Standard is chosen), holding a tab for 350 ms shows its icon and label enlarged above the bar, sized to
  its content on one line (minimum width, never wider than the bar, centred on the tab and kept inside it), and
  **letting go selects the tab**, like the iOS large-content viewer. It is a timer from press-in rather than
  `onLongPress`, because RN skips `onPress` after a long press whenever `onLongPress` is set. Sliding off the tab cancels.
- **Bottom inset (safe area).** The tab bar owns it; the strip adds none of its own.
  - The bar's root pads its bottom edge by `max(bottomInset, targetGap)`: the capsule floats clear of the home
    indicator, and a target gap above the edge where there is no inset. The shell passes `useSafeAreaInsets().bottom` as
    `bottomInset` and nothing else; inside a card (the gallery shell) the default 0 is right.
  - The strip sits in the bar's accessory slot above the capsule and tucks a target gap behind it (the bar tells it how
    far), so it never reads the inset either. Used on its own it has no tuck and no inset.
  - `tabBarFootprint(density, bottomInset, { accessory })` returns the height the bar occupies above the bottom edge: the
    capsule, the gap below it and, with `accessory`, the strip's own height. Use it for the bottom padding of the
    content that scrolls behind the bar: `paddingBottom: tabBarFootprint(density, insets.bottom, { accessory: running })`.
    Standard with a 34 pt inset is 94 (146 with the strip); Large is 102 (166). The strip's height is a minimum:
    at Large its text wraps and it grows, so measure it if the content must clear it exactly.
- **Workout strip.** The ring drains against `restTotal`, the length of the rest the countdown started from; it is
  required while `restRemaining` is set (a host that leaves it out still gets a draining ring, measured against the
  longest value seen in that rest). The live rest time is never cut: at Large, or with a large system text scale,
  "Rest 0:42" is its own first line and the movement and set lines wrap, so the strip grows (`minHeight`); at Standard the
  rest shares the set line, which may wrap to a second line. At Large the word "Resume" drops and the chevron stays.
- The first placement of the tab slip and the segmented thumb, and any change of slot width (a rotation), jump; only a
  change of the selected index springs.

## Not verified

The renderer suites run with the Reanimated mock, where springs and timings jump to their end value and shared values
do not persist across a re-render. Real spring feel, the `settle` card press and its shadow step on a device, haptics,
VoiceOver (including the iOS `tabbar` and tab buttons and the segmented group names), Switch Control, Dynamic Type at the
device level, Reduce Transparency and Increase Contrast on a device, the quiet key light, `:focus-visible` in real
browsers, and the native large-content viewer have not been checked on a device. The hold-to-preview is tested through
RN's real Pressability, not on a device.

## Testing

`tests/renderer/system-theme.test.tsx` covers text-size resolution, mode, the preference and its store (read once,
promise-likes, a rejected write), the render bail-out, density, the type ramp and caps, colour contrast and the elevation,
ring, press and card-press tokens. `tests/renderer/system-components.test.tsx` covers touch targets by size (with the
drawn chip view), the press class of every component, that every pressed tint is darker than its fill, the card press
(scale and settle), the keyboard-only focus ring, the slide, roles and states by platform, the tab bar (ids, iOS and other
semantics, the hold-to-preview through real Pressability, the bottom inset and footprint), the workout strip, the page
backdrop, the wordmark and the gallery page.
