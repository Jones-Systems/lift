# System

The Open Mat 4 design system as shared React Native code: a theme (text size and mode), tokens, one press
primitive and the common components. **Nothing here is mounted in a product screen yet.** A later change mounts
`FormThemeProvider` once in the shell and swaps screens over to these components one flow at a time.

```ts
import { FormThemeProvider, useFormTheme, Button, Card, ListRow, TabBar } from '../shared/system';
```

Gallery page: on web open `?gallery=1&page=system`. The page has Mode (Basic, Advanced) and Text size (Standard,
Large) switches, Reduce Motion and Reduce Transparency toggles, a workout and Coach toggle, a composed Today
shell and every component in every state. The starting state can be set in the address:
`&mode=advanced&text=large&motion=reduced&transparency=reduced&workout=off&coach=off`.

## Files

| File | Owns |
| --- | --- |
| `tokens.ts` | Colour roles, type ramp per size, density per size, radius, stroke, elevation e0 to e3, focus ring, press constants, chrome values. Additive to `../tokens`; nothing there is edited. |
| `theme.tsx` | `FormThemeProvider`, `useFormTheme`, `resolveTextSize`, `typeStylesFor`, the `TextSizeStore` adapter type |
| `press.tsx` | `usePressMotion`, `PressSurface`: press feedback, keyboard focus ring, optional haptic, a touch area larger than the drawn surface |
| `slide.ts` | `useSlide`: the rigid slide used by the segmented thumb and the tab slip |
| `components/` | `Button`, `IconButton`, `Card`, `ListRow`, `Chip`, `ChipRow`, `Badge`, `SegmentedControl`, `EmptyState`, `Wordmark`, `AppHeader`, `TabBar`, `WorkoutStrip`, `SystemText` |
| `SystemGallery.tsx` | The gallery page |

## Text size and mode

- Text size has two layouts, **Standard** and **Large**. Large is a designed layout (rows stack, targets are at
  least 56 pt, pills are 64 pt), not a zoom, so each size has its own table in `tokens.ts`.
- The preference is `automatic`, `standard` or `large`. Automatic resolves to Large when the system text scale
  (`fontScale`, read through the existing `useTextScale`) is 1.57 or more. `largest` is true from a scale of 2.39
  with Large in force; charts and the week strip become lists there. An explicit choice always wins over the
  system scale.
- The preference lives in memory. `FormThemeProvider` takes an optional `store` (`read`, `write`) to persist it;
  without one nothing is stored. A stored value only seeds the preference, and a choice made before an
  asynchronous read returns is never overwritten.
- `mode` (`basic` or `advanced`) is passed in by the shell. Advanced rows are 44 pt (56 at Large) against 52 (64)
  in Basic and show more detail. Mode never changes the tab set.
- `useFormTheme()` works without a provider (Basic, Automatic) so a component or a gallery page never fails for a
  missing one.
- Type grows with the system text scale up to a cap per role: display roles to 1.5x, the wordmark and tab labels
  not at all, everything else until it reaches 32 pt.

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
| B | Buttons, icon buttons, pressable cards, the avatar, the workout strip | Colour and scale: 0.97 for buttons, 0.98 for cards. |

Press-in is a 90 ms timing and release is the snappy spring. Under Reduce Motion nothing scales; the colour change
plays as a short crossfade. The colour is a tint layer faded over the surface (never an animated background), so a
surface keeps its own fill. A disabled surface never animates.

## Rules the components keep

- Flat surfaces: the primary pill is an action fill with an ink shadow and a one-pixel lit top edge. No gradients
  and no coloured glows. The page key light (`LightBackdrop`) is the only gradient and appears once per screen.
- Lucide icons only, through `../icons`. Status is never colour alone: a badge pairs its colour with an icon or the
  word, and a selected chip adds a check and a 2 pt ring.
- Every control has a spoken name; composite rows and the workout strip are one element for assistive tech.
- Increase Contrast adds real outlines (cards, tab bar, secondary buttons). Reduce Transparency makes the tab bar
  opaque. Reduce Motion is read through `useReduceMotion`.
- The tab bar is a custom component kept behind one name (`TabBar`) so a system bar can replace it later. At Large a
  long press on a tab shows the tab enlarged above the bar; that view is built by hand because a custom bar gets no
  system large-content viewer.

## Not verified

The renderer suites run with the Reanimated mock, where springs and timings jump to their end value. Real spring
feel, haptics, VoiceOver, Switch Control, Dynamic Type at the device level, Reduce Transparency and Increase
Contrast on a device, and the native large-content viewer have not been checked on a device.

## Testing

`tests/renderer/system-theme.test.tsx` covers text-size resolution, mode, the preference and its store, density,
the type ramp and caps, colour contrast and the elevation, ring and press tokens. `tests/renderer/system-components.test.tsx`
covers touch targets by size, the press class of every component, roles and states, the tab bar (four or five
tabs, accessory slot, long press at Large), the wordmark and the gallery page.
