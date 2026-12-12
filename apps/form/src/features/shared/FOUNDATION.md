# Shared foundation

Motion, feedback, light, icons and illustration shared by every Form screen. Screens import components from
`../shared/ui` where they are re-exported, and hooks from their own module. Everything here honours Reduce
Motion and works without a network.

| Module | Owns |
| --- | --- |
| `motion.ts` | Duration, distance, scale, easing and spring tokens; `springConfig`, `timingConfig`, `fadeTiming`, `staggerDelay`; `haptic` |
| `motionProvider.tsx` | `MotionProvider`, `useReduceMotion`, `useMotionState` |
| `motionPrimitives.tsx` | `PressFeedback`, `usePressFeedback`, `Entrance`, `Stagger`, `AnimatedNumber`, `ProgressBar`, `ProgressRing`, `CompletionMoment` |
| `motionFeedback.tsx` | `Shake`, `useShake`, `Highlight`, `useHighlight` |
| `motionTransitions.tsx` | `TabTransition`, `StackTransition`, `useStackDirection` |
| `motionContinuity.tsx` | `ContinuityProvider`, `ContinuitySource`, `ContinuityTarget`, `useContinuity` |
| `toast.tsx`, `toastModel.ts` | `ToastProvider`, `useToast`; queue, timing and swipe rules |
| `inline.tsx` | `FieldError`, `InlineStatus`, `StatusBadge`, `BusyIndicator`, `useInlineTask` |
| `foundation.tsx` | `FoundationProvider`, `ShellStack` |
| `tokens.ts`, `contrast.ts`, `light.tsx` | `light` tokens, `lightTextPairs`, `controlState`; WCAG and ΔE helpers; `LightBackdrop`, `LightSurface`, `Sheen`, `elevationStyle` |
| `ui.tsx` | Shared controls (`Segmented`, `Sheet`, `ChoiceRow`, `ChipChoice`, `OutlineAction`, fields and rows) and the re-exports above |
| `icons.tsx`, `lucideIcons.ts` | `Icon`, `iconSize`, `semanticIcon`, `hasIcon`, `iconNames`; Lucide path data |
| `illustration.tsx` | `PaperFigure` (alias `PoseFigure`), `IllustrationRenderer`, `IllustrationProvider`, `paperRigRenderer`, `figureMovementFor` |
| `figure/` | The paper rig (`rig.ts`), clip format and sampler (`clip.ts`), authored exercise files (`exercises/*.json`), default SVG renderer and the figure gallery page |
| `FoundationGallery.tsx` | Gallery page; on web open `?gallery=1&page=foundation` (`&foundation=1` still works) |
| `../../gallery/registry.tsx` | Gallery page registry: `?gallery=1&page=<id>`; an unknown id lists the pages |
| `../../gallery/GalleryPreview.tsx` | Lane gallery pages compose its `PreviewPage` and `PreviewCommonChips`; improve the shared block, never fork a page's chrome |

## Mounting

`FormAccountApp` renders one `FoundationProvider` as the root of every phase (loading, error, signed out,
onboarding, signed in), so a single toast host survives sign-in and route changes. Its `scopeKey` is the
account session (`sessionGeneration`): when it changes, all toasts are cleared so one session's messages and
Undo/Retry actions never reach the next. Its `reduceMotion` prop is fed by `FormAccountAppProps.reduceMotionOverride`
(tests and gallery only; product leaves it to the system setting).

What is mounted where:

| Surface | Mount |
| --- | --- |
| Signed-in routes | Home and the pushed route live in sibling layers (`shell/ShellLayers.tsx`). `HomeLayer` stays mounted while a route covers it (so a workout's queue and timers survive) and animates back on pop; `RouteLayer` wraps the route in `ShellStack` keyed by route identity. |
| Training tab content | `TabTransition activeKey={tab}` in `TrainingHome`; the workout layer is a second, always mounted `TabTransition`, so returning to it animates and `ActiveWorkout` is never remounted. Progress sub-routes use `ShellStack`. |
| Toasts | One host, bottom placement. `toastBottomOffset = tabHeight + dock` while Home is visible, `0` while a route covers it. |
| Edit sheets | `ShellEditSheets`, mounted once beside the layers (not inside a route), so a sheet opened from Settings, Coach, Today or Plan survives a route pop and can show its toast. |

Chrome the shell shares with the screens it hosts (`shellChrome.tsx`):

- `useHomeCovered()`: true while a pushed route covers Home. `TrainingHome` passes `presented = workoutShown && !homeCovered`
  to the workout so a covered workout stays silent (no haptics, no announcements).
- `useDockReporter()`: the visible screen's bottom dock height (workout dock, recap dock), `null` when none is visible.
  The shell raises the toast offset by it so a toast never covers Confirm.
- `useFocusReturn()` / `ReturnAnchor`: a row that opens a shell sheet marks itself on press; the shell returns VoiceOver
  focus to it after the sheet has dismissed.
- `focusAccessibility(ref)`: moves VoiceOver focus after a commit (sheet step swaps, focus return).

Screens never mount providers of their own; `useToast()` outside a provider is a silent no-op, and
`useReduceMotion()` outside one reads the system setting itself. Figure renderers other than the paper rig are
registered through `FoundationProvider`'s `renderers` prop.

## Toast, inline or full page

| Situation | Use |
| --- | --- |
| A field is invalid or a save for one field, row or card failed | Inline: `errorMessage` on the field, `FieldError`, or `InlineStatus` next to the row with Retry. Keep the user's input. |
| A background action finished or failed away from where the user is looking (saved, synced, offline, retry later) | Toast. |
| A destructive action can be reversed | Toast with an `Undo` action (`persistent` or the longer action duration). |
| The screen cannot render anything useful (first load failed, account unavailable) | Full-page state on the screen (`Notice` with Try again). |

Never show the same failure as both a toast and an inline error. A failure that blocks the user's next step
stays on the screen (inline or full page), not in a toast that can time out.

## Motion

Durations live in `motionDuration` (transitions 150–400 ms; `press` 90 ms, `value` 600 ms for counting
numbers). Springs are `motionSpring` presets: `snappy` (press, toasts), `smooth` (default UI), `gentle`
(calm settles), `lively` (one completion pop), `page`, `sheet`, `morph`; `springConfig('press' | 'standard' |
'bouncy' | preset, reduceMotion)` also accepts the aliases. Stagger is 40 ms per item, capped at five steps.

```tsx
const reduce = useReduceMotion();
offset.value = withSpring(0, springConfig('standard', reduce));
opacity.value = withTiming(1, fadeTiming(reduce));
```

Reduce Motion rules:

- No travel, scale, parallax, stagger, pulse or ambient motion; use a crossfade of `motionDuration.reduced`
  (120 ms). `fadeTiming` already does this.
- Essential progress keeps moving (for example a rest timer draining linearly): pass
  `keepUnderReducedMotion` to `timingConfig`.
- Every animation config passes `reduceMotion` explicitly; read the live value with `useReduceMotion()`.
  Until the system answers, the hook reports `true`.

Haptics: `haptic(intent)` fires on iOS only and never throws. One haptic per user action, from the action
(`PressFeedback haptic="light"`), not from press-in. Toasts fire a haptic only when the caller asks
(`haptic` option) because the triggering action usually already gave feedback.

Components:

```tsx
<PressFeedback kind="row" haptic="selection" accessibilityLabel="Open plan" onPress={open}>{row}</PressFeedback>
<Stagger>{cards.map((card) => <Card key={card.id} {...card} />)}</Stagger>
<Entrance index={2} play={firstVisit}>{block}</Entrance>
<AnimatedNumber value={kilograms} format={(n) => `${n.toFixed(1)} kg`} />
<ProgressBar progress={done / total} accessibilityLabel="Workout progress" />
<ProgressRing progress={remaining / rest} transition={{ durationMs: 1000, easing: 'linear' }} />
<Shake trigger={failedAttempts || null}>{field}</Shake>
<Highlight trigger={savedValue} tone="success">{value}</Highlight>
<CompletionMoment visible={finished} title="Workout complete" detail="Nice, steady work today." />
```

Only shake after a failed attempt, never while the user types. `CompletionMoment` is calm: a glow and a
check, no medals, flames or confetti.

Transitions: `TabTransition activeKey={tab}` fades and lifts incoming tab content; `ShellStack` (or
`StackTransition` with `useStackDirection`) slides a pushed route in and brings a popped one back from the
left. Both animate the incoming content only.

Continuity (Today → Workout): wrap the source card in `ContinuitySource id="today-workout"` and the
destination in `ContinuityTarget id="today-workout"`; call `await capture('today-workout')` from
`useContinuity()` before navigating. A capture is used once and expires after 1.5 s; without one, with
unusable measurements or under Reduce Motion, the target simply fades in. The source is never hidden.

## Toasts

```tsx
const toast = useToast();
toast.show({ tone: 'success', title: 'Workout saved' });
toast.show({ tone: 'warning', title: 'You’re offline', body: 'Changes sync when you reconnect.', icon: semanticIcon.offline, key: 'offline' });
const id = toast.show({ tone: 'error', title: 'Couldn’t save the set', action: { label: 'Retry', onPress: retry }, key: 'set' });
toast.dismiss(id);
```

- Tones `info`, `success`, `warning`, `error`. At most three are visible, newest on top; past that the oldest
  transient toast is dropped and extra persistent ones wait for a free slot.
- `key` updates a visible toast in place instead of stacking a duplicate.
- Toasts without an action auto-dismiss (`info` 4 s, `success` 3.6 s, `warning` 6 s, `error` 7 s); with an
  action they stay at least 10 s; `persistent` keeps them until acted on or dismissed (default for error and
  warning toasts with an action).
- Swipe or the close button dismisses. Errors and warnings are announced assertively; info and success
  politely. Cards keep 44 pt targets and grow with text size.
- Action labels: `Retry` uses `rotate-cw`, `Undo` uses `undo-2`. Keep copy short and specific.

## Inline errors and status

```tsx
<TextAnswer label="Plan name" value={name} onChangeText={setName} errorMessage={nameError} />
<StepperField label="Weight" value={weight} onStep={step} errorMessage={weightError} />
<InlineStatus tone="error" message="Couldn’t load recent sessions." onRetry={reload} />
<BusyIndicator label="Loading plan" />
```

- `errorMessage` adds the error outline and an announced message under the field. The typed value is never
  cleared or replaced.
- `InlineStatus` shows tone icon and message; a promise-returning `onRetry` shows busy on the button, ignores
  repeat presses and shakes the line if it fails again.
- `useInlineTask()` tracks one async action (`idle`, `busy`, `error`, `success`) without touching input.

## Light layers and contrast

`light` adds luminous paper, raised surfaces, warm and aqua glows, an action gradient and layered elevation.
Text colours on these layers come from `lightTextPairs`; the renderer test checks every pair against WCAG AA
(4.5:1), compositing translucent layers first. `actionLight` and the glows are graphics-only colours.

```tsx
<View style={{ flex: 1 }}>
  <LightBackdrop />
  <LightSurface level="e2" glow="warm">{content}</LightSurface>
</View>
```

Use `contrastRatio(text, background)` or `meetsAA(text, background, { large })` when adding a pair, and
add the pair to `lightTextPairs` so the test covers it.

### Numbered variants

`variant-themes.json` holds the ten build-time themes (`EXPO_PUBLIC_FORM_VARIANT=01`…`10`); with none set the app
is Open Mat, unchanged. When editing a theme, keep these rules (each is tested in `fpl02-theme-tokens.test.tsx`
and `light-contrast.test.tsx`):

- **Semantic roles stay apart.** `success`, `warning` and `error` differ from each other and from `ink` by at
  least ΔE 20 (`colorDifference`, CIE76), and their `*Surface` tints differ from each other, from `selection` and
  from `surface` by at least ΔE 6, so a status banner never reads as a selected row.
- **Legibility.** Status text meets AA on its own surface and on canvas, paper and every surface level; ink and
  secondary meet AA on every status surface. Dark themes (02, 10) are measured over their own canvas.
- **Elevation.** `e1` < `e2` < `e3` in reach. Panels lie flat or at `e1`, cards at `e2` or below, toasts at `e3`,
  sheets on `sheet`. Dark themes lift each level with an inset top-edge highlight; 05 and 08 use hard offsets;
  06 is flat by design and lets borders carry depth.
- **Pressed glows** (`glow.actionPressed`) are tighter than resting ones, so a press reads as the button settling.

`LightBackdrop` drops its sun and aqua radials and `LightSurface` its sheen under Reduce Transparency.
`controlState.pressWash` is the surface veil on a pressed, unselected segment; `controlState.spinMs` is the shared
busy-spinner period.

## Controls

- **`Segmented`** takes `{ value, label, disabled?, accessibilityLabel? }` items. A raised thumb sits on the
  selected segment and slides on the `snappy` spring (instant under Reduce Motion); pressing the selected segment
  presses the thumb in. Segments wrap onto further rows when they do not fit (the control turns into a rounded
  block) and stack one per row at accessibility text sizes. `disabled` (or an item's own `disabled`) keeps the
  control readable and inert, with `disabledReason` read as each unavailable segment's hint. `onSelect` runs on
  every press; the selection haptic only when the value changes.
- **`Sheet`** slides up, or crossfades under the app's Reduce Motion. The header and Close stay at the top, the
  content scrolls, and `actions` are pinned below it (`actionsPlacement`: `auto` pins them except at accessibility
  text sizes, `anchored` always, `inline` never). `footer` is always pinned under the actions. The keyboard lifts
  the pinned bar instead of covering it; hairlines appear where content runs under either bar. The accessibility
  escape gesture closes it; on web it opens over the theme scrim, which closes it on tap. Test IDs:
  `<testID>` (the whole body), `-header`, `-scroll`, `-footer`, `-scrim` (web).
- **Buttons, chips and rows** press in through `PressFeedback` and keep disabled controls readable on
  `disabledSurface`. `PrimaryAction` and `OutlineAction` draw the theme focus ring (`light.color.focus`) and turn
  while loading (`OutlineAction` and pending `ChoiceRow` use `BusyIndicator`).

## Icons

```tsx
<Icon name="rotate-cw" />                                   // decorative, standard size, ink
<Icon name={semanticIcon.offline} size="notice" color={t.color.warning} accessibilityLabel="Offline" />
```

- `size` accepts `iconSize` names (`status`, `inline`, `notice`, `nav`, `standard`, `large`, `hero`) or points.
- Icons are hidden from assistive tech unless labelled; a labelled icon is an image.
- `semanticIcon` names the meaning (retry, undo, offline, syncFailed, success, warning, error, busy, edit,
  remove, history and more); use it instead of picking glyphs per screen.
- Path data is copied unchanged from Lucide (ISC; Feather portions MIT); see the header of
  `lucideIcons.ts`. Add icons by copying the exact Lucide nodes.

## Paper figure

Screens render `<PaperFigure movement="squat" state="demo" size={240} />` and nothing else; they never import
card paths, clip files or a renderer. Open Mat v3 rules apply to the figure:

- **One rig.** 15 rigid paper cards (head, torso, pelvis, two upper arms, forearms, hands, thighs, shins,
  feet) on pivots, side view, facing right. One physical material: flat art tokens with a thin pale cut edge.
  No gradients, glows or shadows.
- **Hinge-only.** A card rotates about its pivot and rides its parent. Nothing scales, stretches, fades or
  morphs. Joint angles are clamped to anatomical limits (`JOINT_LIMITS`).
- **Exercises are data.** Each exercise is one JSON file in `figure/exercises/` with 3–6 key poses (joint
  angles in anatomical degrees), hold and travel times, easing, the planted floor contacts and the still pose.
  The still pose is the first key, so a demo starts and rests on it. An optional `keyPoseKey` names the Reduce
  Motion key pose, the one frame that identifies the exercise (squat and RDL: `bottom`). It defaults to the
  still pose and never changes the loop. The rig is placed by an anchor: the near ankle or toe for standing
  work, or the `sacrum` for floor work (pelvis −90 lies the figure on its back, head to the left; pelvis below
  −90 lifts the hips above the shoulders lying on the back). `sacrum`, `upperBack`, `shoulders` (a bridge) and
  `nearElbow` / `farElbow` (a forearm plank) can be planted like feet. A clip may stand one `wall` prop beside the
  figure and brace the palms on it (`braced`), and may set `demoCycles` (1–3) when one cycle already holds both
  sides. `validateClip` checks shape, limits, timing, lag and that planted contacts touch the floor and braced
  palms touch the wall at every key, with nothing passing through the wall.
  Add a file and list it in `figure/exercises/index.ts`; no component changes. Angles are authored by hand:
  never commit motion-capture files, video or third-party animation data, and record the author in `source`.
- **States.** `still` holds the still pose; `demo` loops the clip from a clock (a pure function of elapsed
  time, so 60 and 120 Hz agree) or follows a `progress` shared value; `celebrate` is the one bold moment per
  screen (arms rise with a ~10 % settling overshoot, on `PAPER_HINGE_SPRING`). A clip whose still pose stands on
  both feet celebrates from that pose and moves only the upper body, so the feet never slide; any other clip
  celebrates as the standing figure, so `MovementFigure` keeps lying, split-stance, plank and braced clips on
  their still pose instead (`figureCanCelebrate`). Reduce Motion shows `still` on the key pose (the rest pose
  when a celebration was asked for) and drops reactions. `paused` holds a looping figure, for one that is off
  screen or covered. `reaction={{ kind: 'nod', key }}`
  plays one nod per key change on a still figure (chin 14°, plus a 3° bow on a standing figure; in on `snappy`,
  back on `gentle`). A nod asked for within 1.2 s of the last is dropped.
- **Swappable renderer.** `IllustrationRenderer { id, supports(movement, state), Figure }`. Registered
  renderers are tried first; anything they do not support is drawn by `paperRigRenderer`, which draws every
  movement (the standing pose where no clip exists yet), so a missing figure never leaves a hole. A Skia or
  Rive renderer reuses `solveRig` and the clip data.
- **Accessibility.** Decorative and hidden from assistive tech unless given a `label`; text carries the
  instruction. `figureMovementFor(exercise)` returns a movement only where an authored clip shows it.

## Testing

- Renderer tests (`npm run test:renderer`) render these modules with the Reanimated Jest mock, where
  animations jump to their end value. Use `MotionProvider reduceMotion` to pin the preference.
- The mock rebuilds shared values on every render, so observe a press animation through a spy on
  `withTiming`/`withSpring` rather than a re-rendered style. The test renderer drops every event, `layout`
  included, on a disabled `Pressable`: lay a control out before disabling it. Jest's window reports text scale 2;
  wrap in `TextScaleOverride fontScale={1}` for the standard layout.
- The integration harness replaces `../shared/ui` with a names proxy, so components imported from `ui`
  become host elements there. Hooks are not proxied: a component that the harness executes directly and that
  starts calling a foundation hook needs its harness updated in the same change.
- Training harnesses inject dependencies by name (`start-write.test.cjs`, `source-training-mount.test.cjs`);
  register new identifiers used inside `TrainingHome` there. `start-write` extracts the `TrainingHome` source and
  runs it with a minimal fake React (effects run once), so a new hook or helper used there must be added to its
  dependency list; `source-training-mount` loads the real module graph and stubs foundation and I3-owned specifiers.
- Integration suites that load `FormAccountApp.tsx` or `SettingsScreen.tsx` carry explicit module maps: a new import
  there needs a mock entry in each (`shellChrome`, `ShellLayers`, `EditSheets`, `schedule/*`).
