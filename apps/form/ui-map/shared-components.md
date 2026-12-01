# Shared components and the foundation (W1-FOUND)

Area id: `shared-components`. Mounted in the shipped app: **partial (the kit is mounted; most of the foundation is not)**. Evidence: **verified on web for the foundation gallery pages only; the kit in product screens is unverified**.
Schema `lift-ui-surface-map/v0` (see [README](README.md)); overall completeness is `partial`.

## Purpose

Two layers. The **shared kit** (`features/shared/ui.tsx`, `training/parts.tsx`) is the component set every product screen is built from. The **foundation** is the W1-FOUND slice: motion, toast, inline errors, light surfaces, icons and the paper figure. The foundation modules exist and are tested, but `FOUNDATION.md` states "Not mounted yet": no product screen mounts `FoundationProvider`, `ShellStack`, `TabTransition`, `useToast` or `PaperFigure`. They are visible only on the web gallery pages ([gallery](gallery.md)).

## Entry points

- Product: every screen imports the kit from `features/shared/ui.tsx`.
- Foundation: web `?gallery=1&page=foundation` and `?gallery=1&page=figure` ([gallery](gallery.md)).
- Two pieces of the foundation **are** reached by the product through the kit: `Icon` (from `icons.tsx`) and `FieldError` (from `inline.tsx`, used inside `TextAnswer` and `StepperField`).

## States and subviews

| State or subview | How it is reached | What is observable |
| --- | --- | --- |
| Kit in a screen | Any product screen. | The components below render with the `a-*` and `screen-*` ids documented in each area. |
| Foundation mounted | Not at this revision. | None; `useToast()` outside a provider is a silent no-op by design. |
| Field error (kit) | A `TextAnswer` or `StepperField` with an error message. | `<testID>-error` rendered by `FieldError`. |

## Stable selectors

Derived ids: `TextAnswer` adds `-input` and `-error` to its testID; `Segmented` adds `-<value>`; `InlineStatus` adds `-retry`. `Sheet` takes `testID` and `closeTestID` from the screen that opens it.

| testID | What it identifies | Anchor |
| --- | --- | --- |
| `a-back` | Back control (`Nav`); label `Back to <screen>` | `apps/form/src/features/shared/ui.tsx:52` |
| `a-wordmark` | Wordmark | `apps/form/src/features/shared/ui.tsx:64` |
| `a-question` | Default page-title id | `apps/form/src/features/shared/ui.tsx:72` |
| `a-step` | Question counter | `apps/form/src/features/shared/ui.tsx:80` |
| `a-open-mat-art` | Open Mat illustration (`Art`) | `apps/form/src/features/shared/ui.tsx:92` |
| `a-footer` | Step footer container | `apps/form/src/features/shared/ui.tsx:102` |
| `a-continue` | Default footer primary id | `apps/form/src/features/shared/ui.tsx:97` |
| `a-footer-secondary` | Secondary footer action | `apps/form/src/features/shared/ui.tsx:104` |
| `a-mic` | Default microphone id of `TextAnswer` | `apps/form/src/features/shared/ui.tsx:154` |
| `a-source` | A source line | `apps/form/src/features/shared/ui.tsx:362` |
| `a-sources` | Sources list | `apps/form/src/features/shared/ui.tsx:364` |
| `toast-host` | Toast host (foundation, gallery only) | `apps/form/src/features/shared/toast.tsx:130` |
| `toast-action` | Toast action | `apps/form/src/features/shared/toast.tsx:291` |
| `toast-dismiss` | Toast dismiss | `apps/form/src/features/shared/toast.tsx:301` |

### Accessibility names

| Accessible name or label | Control | Anchor |
| --- | --- | --- |
| `Back to ` | Back control label prefix | `apps/form/src/features/shared/ui.tsx:45` |
| `Answer with your voice` | Microphone button of `TextAnswer` | `apps/form/src/features/shared/ui.tsx:184` |
| `Close` | Sheet close control | `apps/form/src/features/shared/ui.tsx:375` |

## Shared kit components and their consumers

Computed from the import graph at the source revision (named imports of `features/shared/ui.tsx`). "Gallery consumers" are the gallery pages and design variants.

| Component or hook | Product consumers | Gallery consumers |
| --- | --- | --- |
| `AccountRow` | BodyFlow, AccountScreens, PlansScreens, FormAccountApp, screens, SettingsScreen | _none_ |
| `Art` | AuthFlow, OnboardingFlow, FormAccountApp, WorkoutScreen, screens | _none_ |
| `BusyIndicator` | _none_ | _none_ |
| `ChipChoice` | BodyFlow, AccountScreens, OnboardingFlow | _none_ |
| `ChipSet` | BodyFlow, AccountScreens, OnboardingFlow | _none_ |
| `ChoiceRow` | BodyFlow, AccountScreens, OnboardingFlow, screens, SettingsScreen | _none_ |
| `Choices` | BodyFlow, AccountScreens, OnboardingFlow, screens, SettingsScreen | _none_ |
| `Eyebrow` | BodyFlow, OnboardingFlow | _none_ |
| `FieldError` | _none_ | _none_ |
| `Fields` | AccountScreens, OnboardingFlow, PlansScreens, WorkoutScreen | _none_ |
| `Footnote` | SettingsScreen | _none_ |
| `FoundationProvider` | _none_ | _none_ |
| `Gutter` | AccountLifecycleScreen, BodyFlow, AccountScreens, AuthFlow, CuesScreen, OnboardingFlow, PlansScreens, FormAccountApp, WorkoutScreen, screens, SettingsScreen | _none_ |
| `InlineStatus` | _none_ | _none_ |
| `MetaLine` | OnboardingFlow, PlansScreens, FormAccountApp, WorkoutScreen, parts, screens | _none_ |
| `Nav` | AccountLifecycleScreen, BodyFlow, AccountScreens, AuthFlow, CuesScreen, OnboardingFlow, PlansScreens, FormAccountApp, WorkoutScreen, screens, SettingsScreen | _none_ |
| `Notice` | BodyFlow, AccountScreens, AuthFlow, CuesScreen, OnboardingFlow, VoiceSheet, PlansScreens, FormAccountApp, TrainingSlot, WorkoutScreen, screens, SettingsScreen | _none_ |
| `OutlineAction` | AccountScreens, AuthFlow | _none_ |
| `Panel` | OnboardingFlow, PlansScreens | _none_ |
| `PaperFigure` | _none_ | _none_ |
| `PlainAction` | BodyFlow, AccountScreens, AuthFlow, CuesScreen, OnboardingFlow, VoiceSheet, PlansScreens, WorkoutScreen, parts, screens, SettingsScreen | _none_ |
| `PoseFigure` | _none_ | _none_ |
| `PrimaryAction` | AccountLifecycleScreen, AccountScreens, AuthFlow, VoiceSheet, PlansScreens, FormAccountApp, WorkoutScreen, screens, SettingsScreen | _none_ |
| `Row` | _none_ | _none_ |
| `RowGroup` | BodyFlow, AccountScreens | _none_ |
| `Screen` | AccountLifecycleScreen, BodyFlow, AccountScreens, AuthFlow, CuesScreen, OnboardingFlow, PlansScreens, FormAccountApp, WorkoutScreen, screens, SettingsScreen | _none_ |
| `Section` | AccountLifecycleScreen, BodyFlow, AccountScreens, CuesScreen, OnboardingFlow, PlansScreens, FormAccountApp, WorkoutScreen, screens | _none_ |
| `Segmented` | BodyFlow, AccountScreens, OnboardingFlow, SettingsScreen | _none_ |
| `Sheet` | AccountScreens, OnboardingFlow, VoiceSheet, PlansScreens, WorkoutScreen, SettingsScreen | _none_ |
| `ShellStack` | _none_ | _none_ |
| `SourceNote` | OnboardingFlow | _none_ |
| `Spinner` | CuesScreen, FormAccountApp, WorkoutScreen, screens | _none_ |
| `Stack` | AuthFlow | _none_ |
| `StatusBadge` | _none_ | _none_ |
| `StatusLine` | AccountLifecycleScreen, screens, SettingsScreen | _none_ |
| `StepFooter` | BodyFlow, OnboardingFlow | _none_ |
| `StepMeta` | OnboardingFlow | _none_ |
| `StepperField` | AccountScreens, OnboardingFlow, PlansScreens, WorkoutScreen | _none_ |
| `Subtitle` | AccountLifecycleScreen, BodyFlow, AccountScreens, AuthFlow, CuesScreen, OnboardingFlow, PlansScreens, FormAccountApp, screens, SettingsScreen | _none_ |
| `TabTransition` | _none_ | _none_ |
| `TextAnswer` | AccountLifecycleScreen, BodyFlow, AccountScreens, AuthFlow, OnboardingFlow | FoundationGallery |
| `Title` | AccountLifecycleScreen, BodyFlow, AccountScreens, AuthFlow, CuesScreen, OnboardingFlow, PlansScreens, FormAccountApp, screens, SettingsScreen | _none_ |
| `ToggleRow` | OnboardingFlow | _none_ |
| `Txt` | AccountLifecycleScreen, BodyFlow, AccountScreens, AuthFlow, CuesScreen, OnboardingFlow, VoiceSheet, PlansScreens, FormAccountApp, WorkoutScreen, parts, screens, SettingsScreen | _none_ |
| `Wordmark` | AuthFlow, FormAccountApp, screens | _none_ |
| `figureMovementFor` | _none_ | _none_ |
| `selectionHaptic` | CuesScreen | _none_ |
| `useInlineTask` | _none_ | _none_ |
| `useToast` | _none_ | _none_ |

## Training parts and their consumers

| Component | Product consumers | Gallery consumers |
| --- | --- | --- |
| `ExerciseStatRow` | screens | _none_ |
| `SessionRow` | screens | _none_ |
| `SetLogRow` | WorkoutScreen | _none_ |
| `TargetTable` | WorkoutScreen, screens | _none_ |
| `WeekBars` | screens | _none_ |
| `rowStatus` | WorkoutScreen, screens | _none_ |

## Foundation modules (W1-FOUND)

A foundation module is **mounted** only if a product screen imports it. The right-most columns show who imports it today.

| Module | Provides | Re-exported from `ui.tsx` | Product screens that import it | Other modules that import it |
| --- | --- | --- | --- | --- |
| `shared/foundation.tsx` | FoundationProvider, ShellStack | yes (`ui.tsx`) | _none_ | FoundationGallery, FigureGallery |
| `shared/motionProvider.tsx` | MotionProvider, useReduceMotion, useMotionState | no | _none_ | FoundationGallery, FigureGallery, foundation, illustration, inline, motionContinuity, motionFeedback, motionPrimitives, motionTransitions, toast |
| `shared/motionPrimitives.tsx` | PressFeedback, Entrance, Stagger, AnimatedNumber, ProgressBar, ProgressRing, CompletionMoment | no | _none_ | FoundationGallery |
| `shared/motionFeedback.tsx` | Shake, useShake, Highlight, useHighlight | no | _none_ | FoundationGallery, inline |
| `shared/motionTransitions.tsx` | TabTransition, StackTransition, useStackDirection | yes (`ui.tsx`) | _none_ | foundation |
| `shared/motionContinuity.tsx` | ContinuityProvider, ContinuitySource, ContinuityTarget | no | _none_ | foundation |
| `shared/toast.tsx` | ToastProvider, useToast | yes (`ui.tsx`) | _none_ | FoundationGallery, foundation |
| `shared/inline.tsx` | FieldError, InlineStatus, StatusBadge, BusyIndicator, useInlineTask | yes (`ui.tsx`) | _none_ | FoundationGallery |
| `shared/light.tsx` | LightBackdrop, LightSurface, Sheen, elevationStyle | no | _none_ | FoundationGallery |
| `shared/icons.tsx` | Icon, iconSize, semanticIcon | yes (`ui.tsx`) | CuesScreen, VoiceSheet, PlansScreens, WorkoutScreen, parts | FoundationGallery, inline, toast, toastModel |
| `shared/illustration.tsx` | PaperFigure (alias PoseFigure), IllustrationProvider, figureMovementFor | yes (`ui.tsx`) | _none_ | FoundationGallery, FigureGallery, foundation |
| `shared/figure/PaperRigSvg.tsx` | the default paper rig SVG renderer | no | _none_ | illustration |

Reading the table: `FoundationProvider`, `ShellStack`, `TabTransition`, `useToast` and `PaperFigure` are re-exported from `ui.tsx` but no product screen uses them. `Icon` and `FieldError` are the only foundation pieces reached by shipped screens. Variant A has its own, separate `FieldError` in `variants/a/primitives.tsx`; it is not the foundation one.


## Shared components and consumers

- The kit is consumed by every product area; the table above lists each component with its consumers.
- `shared/tokens.ts` is imported by the kit, the foundation modules and every product screen; `variants/a/theme.ts` also imports it.
- `shared/copy.ts` and `shared/commands.ts` hold user-facing copy and command-key helpers used by the auth, onboarding, plans, cues, account and shell screens.
- Text size: `useTextScale` and `useAccessibilityPrefs` come from `variants/a/theme.ts`, not from this folder; see the README for how large text is handled today.

## Source anchors

- `apps/form/src/features/shared/ui.tsx:30` Screen: screen frame
- `apps/form/src/features/shared/ui.tsx:17` foundation re-exports: re-exported, not mounted
- `apps/form/src/features/shared/ui.tsx:13` FieldError import: the one foundation piece used by the kit
- `apps/form/src/features/shared/FOUNDATION.md:25` Mounting: states the foundation is not mounted yet
- `apps/form/src/features/shared/foundation.tsx:32` FoundationProvider: root provider (unmounted)
- `apps/form/src/features/shared/toast.tsx:130` toast host: toast ids
- `apps/form/src/features/shared/illustration.tsx:1` PaperFigure: paper figure entry
- `apps/form/src/features/training/parts.tsx:27` training parts: row, table, empty and skeleton blocks
- `apps/form/src/variants/a/theme.ts:50` useTextScale: large-text switch at x2

## Gotchas

- Do not describe the foundation as live in the product. `FOUNDATION.md` says "Not mounted yet" and a repository-wide search finds no product consumer of the provider, toast, stack, tab transition or figure.
- Success and error feedback in the product today is the `Notice` component inline in each screen, not a toast.
- The consumer tables are a snapshot of the import graph at the source revision, and no script that recomputes them is committed. If you add a component to `ui.tsx` or a new consumer, update the table by hand. The drift check does not recompute them.
- Re-exports from `ui.tsx` make a component importable, which is not the same as mounted.
- Toast ids are doubled when rendered (`toast-` plus the supplied id); see [gallery](gallery.md).
- `FoundationGallery.tsx` and `FigureGallery.tsx` are gallery pages, not product screens.

## Evidence status

The foundation gallery and figure pages were driven on web (see [gallery](gallery.md) for what was observed and what was not). The kit inside product screens was not driven. The `unmounted` claim for the foundation comes from `FOUNDATION.md` and a source search at the base revision, not from a runtime check.
