# Gallery, design previews and variants A, B and C

Area id: `gallery`. Mounted in the shipped app: **gallery-only (web, behind `?gallery=1`; not in the product navigation)**. Evidence: **verified on web for the hub, page index, foundation, figure and variant A workout resting; the rest unverified**.
Schema `lift-ui-surface-map/v0` (see [README](README.md)); overall completeness is `partial`.

## Purpose

A fixture-driven design gallery that replaces the app when the web URL carries `?gallery=1`. It has a hub, a registry of gallery pages for shared components, and three design directions (A "Open Mat", B "Club Circuit", C "Margin"), each with five screens and a design-system showcase. It is the only place the foundation components (motion, toast, inline errors, paper figure) and the rest-timer UI are visible today.

## Entry points

- Web only: `/?gallery=1` opens the hub. `App.tsx` reads the query string on web and mounts `GalleryShell` instead of `FormRuntime`. On native the query is `null`, so the gallery is not mounted by `App.tsx`.
- Gallery page: `/?gallery=1&page=<id>` with `id` one of `foundation`, `figure`. An unknown id shows the page index. `&foundation=1` or `direction=foundation` is a legacy alias for `page=foundation`.
- Direction screen: `/?gallery=1&direction=a|b|c&screen=today|plan|workout|coach|progress`, optionally `&state=<id>`. An unknown direction shows the hub; an unknown screen falls back to Today.
- Showcase: `&showcase=1` (design system for that direction).
- Local run: build with `npm run web` (`expo export --platform web`), serve the `dist` directory, and open the URLs above (see the README for the recipe used here).
- Native deep links: `GalleryShell` parses `design-preview/<direction>/<screen>` links, but its comment names the scheme `form2directions` while `app.json` registers `formprivacy`, and `App.tsx` never mounts the gallery on native. **No native route into the gallery is verified or wired.**

## States and subviews

| State or subview | How it is reached | What is observable |
| --- | --- | --- |
| Hub | `?gallery=1`. | Heading "Form 2 directions"; per direction a "Design system" button and Today, Plan, Workout, Coach, Progress; a "Gallery pages" group (Foundation, Paper figure); an "Original Form 2 resources" group of four external links. **Choices carry no `testID`; find them by role and text.** Observed. |
| Page index | `page=<unknown id>`. | `gallery-page-index` with "No page is registered as “<id>”. Choose one:" and buttons `gallery-page-foundation`, `gallery-page-figure`. Observed. |
| Foundation page | `page=foundation`. | Cards for motion choice, toasts, inline errors and status, motion demos, paper figure and icons; a toast host. 37 test ids observed on first render. Observed. |
| Paper figure page | `page=figure`. | Motion choice, a play or hold toggle, cards for squat, Romanian deadlift and push-up clips, a no-clip fallback and a finish-moment card. Observed. |
| Variant A screen | `direction=a&screen=<id>`. | Root `a-variant-root`; page `a-screen-<id>`; simulated status bar `chrome-status` (web only); tab bar with `a-tabbar` and `a-tab-<id>`. |
| Variant A fixture states | `&state=<id>` on a screen. | today: default. plan: default, rest-day, changed. workout: default, field-error, resting, finish-review. coach: default, review, applied. progress: default, empty. An unlisted state falls back to default. `workout` + `resting` observed. |
| Variant A showcase | `&showcase=1`. | Root `a-showcase-root` with sections Thesis and sources, Color and signature, Type and voice, Records space shape, Controls and states, Feedback and coach, Components A01 to A20, Pages flow and states. |
| Variant B screen and showcase | `direction=b`. | `b.screen.<screen>` or `b.showcase`. States are named presets, for example today: default, short-plan, in-progress, recorded, empty, loading-example, error-example, long-text; plan: default, selected-rest, move-sheet, moved, move-blocked, recorded-detail; workout: default, ready, active, set-recorded, invalid-values, finish-review, partial-summary, recorded-summary, cue-expanded. |
| Variant C screen and showcase | `direction=c`. | `c-<screen>-screen` or `c-showcase-screen`. Fixtures: default, moved, confirmed, saved, applied. |
| Rest timer (variant A) | `direction=a&screen=workout&state=resting`. | `a-rest-panel` with a countdown and **Skip rest** (`a-rest-skip`), a notice (`a-notice`) "Set 1 recorded: 10 reps at 12 kg." and set chips `a-set-1`..`a-set-3`. Observed. |
| Toast (foundation page) | Press a toast demo button. | A toast with `toast-action` (Retry) and `toast-dismiss`; the rendered id is `toast-` plus the supplied id (for example `toast-toast-error`). Observed for the error toast; the success toast was not observed. |

## Actions and observable outcomes

| Action | Control | Observable outcome |
| --- | --- | --- |
| Open a page or direction | Hub buttons (role and text) | Pushes the matching URL with `history.pushState`; browser Back returns to the previous gallery route. |
| Switch tab inside a variant | `a-tab-<id>` (variant A) | Changes screen and replaces the URL without remounting. |
| Show a toast | `demo-toast-success`, `demo-toast-offline`, `demo-toast-error`, `demo-toast-undo` | Shows a toast; error offers Retry, which shows a success toast. |
| Trigger an inline error | `demo-inline-save` with an empty name | Shows the field error and `demo-inline-status`. |
| Log a demo set, reset, show completion | `demo-log-set`, `demo-reset`, `demo-complete` | Drives the motion demo and the completion moment. |
| Choose motion | `demo-motion-system\|reduced\|full`, `figure-motion-system\|reduced\|full` | Overrides Reduce Motion for that page. |
| Play or hold figures | `figure-toggle-demo`, `figure-celebrate-play` | Starts or stops the authored loops and the finish moment. |
| Skip rest | `a-rest-skip` | Ends the rest in the fixture. |

## Stable selectors

The hub and the variants B and C screen roots are the only gallery ids with no `a-*` convention. Variant C screen roots are `c-<screen>-screen` (for example `c-today-screen`) and are built from a template, so only the showcase root is listed literally. `*` marks a dynamic suffix; the toast ids are the testID handed to the toast, and the host renders `toast-` plus that value.

| testID | What it identifies | Anchor |
| --- | --- | --- |
| `gallery-page-index` | Page index (shown for an unknown page id) | `apps/form/src/gallery/registry.tsx:55` |
| `gallery-page-*` | A page button on the index; the suffix is the page id | `apps/form/src/gallery/registry.tsx:59` |
| `demo-motion-*` | Motion choice buttons; suffix `system`, `reduced` or `full` | `apps/form/src/features/shared/FoundationGallery.tsx:45` |
| `demo-toasts` | Toast card | `apps/form/src/features/shared/FoundationGallery.tsx:70` |
| `demo-toast-success` | Show the success toast | `apps/form/src/features/shared/FoundationGallery.tsx:73` |
| `demo-toast-offline` | Show the offline toast | `apps/form/src/features/shared/FoundationGallery.tsx:75` |
| `demo-toast-error` | Show the failed-save toast with Retry | `apps/form/src/features/shared/FoundationGallery.tsx:78` |
| `demo-toast-undo` | Show the Undo toast | `apps/form/src/features/shared/FoundationGallery.tsx:82` |
| `toast-saved` | Id handed to the success toast (rendered as `toast-toast-saved`) | `apps/form/src/features/shared/FoundationGallery.tsx:74` |
| `toast-offline` | Id handed to the offline toast | `apps/form/src/features/shared/FoundationGallery.tsx:77` |
| `toast-error` | Id handed to the error toast | `apps/form/src/features/shared/FoundationGallery.tsx:80` |
| `toast-undo` | Id handed to the Undo toast | `apps/form/src/features/shared/FoundationGallery.tsx:83` |
| `toast-retried` | Id handed to the retry-succeeded toast; it disappeared within about 400 ms when observed | `apps/form/src/features/shared/FoundationGallery.tsx:81` |
| `demo-inline` | Inline errors card | `apps/form/src/features/shared/FoundationGallery.tsx:100` |
| `demo-plan-name` | Plan name field wrapper | `apps/form/src/features/shared/FoundationGallery.tsx:103` |
| `demo-plan-name-input` | Plan name text input (derived from `demo-plan-name`) | `apps/form/src/features/shared/FoundationGallery.tsx:103` |
| `demo-inline-save` | Save name | `apps/form/src/features/shared/FoundationGallery.tsx:105` |
| `demo-inline-status` | Inline status (error then success) | `apps/form/src/features/shared/FoundationGallery.tsx:107` |
| `demo-motion` | Motion card | `apps/form/src/features/shared/FoundationGallery.tsx:129` |
| `demo-log-set` | Press-feedback demo button | `apps/form/src/features/shared/FoundationGallery.tsx:142` |
| `demo-reset` | Reset the demo | `apps/form/src/features/shared/FoundationGallery.tsx:147` |
| `demo-complete` | Show or hide the completion moment | `apps/form/src/features/shared/FoundationGallery.tsx:149` |
| `demo-completion` | Completion moment | `apps/form/src/features/shared/FoundationGallery.tsx:150` |
| `demo-figure` | Still paper figure | `apps/form/src/features/shared/FoundationGallery.tsx:151` |
| `demo-icons` | Icon card | `apps/form/src/features/shared/FoundationGallery.tsx:160` |
| `toast-host` | Toast host | `apps/form/src/features/shared/toast.tsx:130` |
| `toast-action` | Toast action (for example Retry) | `apps/form/src/features/shared/toast.tsx:291` |
| `toast-dismiss` | Toast dismiss | `apps/form/src/features/shared/toast.tsx:301` |
| `figure-motion-*` | Motion choice buttons on the figure page | `apps/form/src/features/shared/figure/FigureGallery.tsx:43` |
| `figure-toggle-demo` | Play demonstrations or hold still poses | `apps/form/src/features/shared/figure/FigureGallery.tsx:46` |
| `figure-card-*` | A clip card; the suffix is the clip id or `fallback` or `celebrate` | `apps/form/src/features/shared/figure/FigureGallery.tsx:49` |
| `figure-*` | A figure instance; the suffix is the clip id | `apps/form/src/features/shared/figure/FigureGallery.tsx:51` |
| `figure-fallback-row` | Figure for a movement with no clip | `apps/form/src/features/shared/figure/FigureGallery.tsx:61` |
| `figure-still-squat` | Still squat figure | `apps/form/src/features/shared/figure/FigureGallery.tsx:62` |
| `figure-celebrate` | Finish-moment figure | `apps/form/src/features/shared/figure/FigureGallery.tsx:69` |
| `figure-celebrate-play` | Play the finish moment | `apps/form/src/features/shared/figure/FigureGallery.tsx:70` |
| `a-variant-root` | Variant A app root | `apps/form/src/variants/a/index.tsx:124` |
| `a-showcase-root` | Variant A showcase root | `apps/form/src/variants/a/index.tsx:107` |
| `a-screen-today` | Variant A Today page root | `apps/form/src/variants/a/screens.tsx:56` |
| `a-screen-plan` | Variant A Plan page root | `apps/form/src/variants/a/screens.tsx:176` |
| `a-screen-workout` | Variant A Workout page root | `apps/form/src/variants/a/screens.tsx:258` |
| `a-screen-coach` | Variant A Coach page root | `apps/form/src/variants/a/screens.tsx:300` |
| `a-screen-progress` | Variant A Progress page root | `apps/form/src/variants/a/screens.tsx:369` |
| `a-workout-heading` | Workout heading in variant A | `apps/form/src/variants/a/screens.tsx:266` |
| `a-workout-list` | Movement list in variant A | `apps/form/src/variants/a/screens.tsx:283` |
| `a-rest-panel` | Rest panel (resting state) | `apps/form/src/variants/a/screens.tsx:239` |
| `a-set-*` | Set chip, numbered from 1 | `apps/form/src/variants/a/components.tsx:196` |
| `a-rest-skip` | Skip rest | `apps/form/src/variants/a/components.tsx:391` |
| `a-notice` | Default notice id | `apps/form/src/variants/a/primitives.tsx:187` |
| `a-tabbar` | Variant A tab bar | `apps/form/src/variants/a/frame.tsx:29` |
| `a-tab-*` | Variant A tab item | `apps/form/src/variants/a/frame.tsx:39` |
| `chrome-status` | Simulated status bar (web only) | `apps/form/src/variants/a/frame.tsx:61` |
| `b.screen.*` | Variant B screen root; the suffix is the screen id (`b.screen.today`) | `apps/form/src/variants/b/index.tsx:83` |
| `b.showcase` | Variant B showcase root | `apps/form/src/variants/b/index.tsx:83` |
| `c-showcase-screen` | Variant C showcase root | `apps/form/src/variants/c/index.tsx:38` |

### Accessibility names

_None recorded beyond the visible text of each control._

## Shared components and consumers

- The foundation page and the figure page exercise the shared foundation components ([shared components](shared-components.md)); they are the only consumers of `FoundationProvider`, `useToast`, `ToastProvider`, `PaperFigure`, the motion primitives and the light surfaces.
- Variant A reuses `TabBar` (`variants/a/frame.tsx`) which the product also mounts, with id registration switched on.
- Variants A, B and C each have a `generatedfixtures.ts` and `generatedguide.ts` written by a `generate-source.py` script from design handoff data; edit the generator, not the generated files.
- Consumers: `App.tsx` mounts `GalleryShell` (web, `?gallery=1`); `GalleryShell` mounts the registry pages and the variants.

## Source anchors

- `apps/form/App.tsx:15` gallery query switch: web-only mount of GalleryShell
- `apps/form/src/GalleryShell.tsx:47` parseRoute: URL and deep-link parsing
- `apps/form/src/GalleryShell.tsx:80` routeQuery: URL written back
- `apps/form/src/GalleryShell.tsx:159` Hub: direction and page chooser
- `apps/form/src/GalleryShell.tsx:45` stale deep-link comment: scheme named here is not the configured one
- `apps/form/src/gallery/registry.tsx:16` galleryPages: page registry (foundation, figure)
- `apps/form/src/gallery/registry.tsx:41` galleryReachable: web or development builds
- `apps/form/src/gallery/registry.tsx:53` GalleryPageIndex: unknown id fallback
- `apps/form/src/features/shared/FoundationGallery.tsx:23` FoundationGallery: foundation page
- `apps/form/src/features/shared/figure/FigureGallery.tsx:19` FigureGallery: figure page
- `apps/form/src/types.ts:2` DirectionId: a, b, c
- `apps/form/src/types.ts:1` ScreenId: today, plan, workout, coach, progress
- `apps/form/src/variants/a/model.ts:147` FIXTURE_STATES: variant A states per screen
- `apps/form/src/variants/b/model.ts:434` PRESETS: variant B states
- `apps/form/src/variants/c/model.ts:20` variant C initialState: variant C fixtures
- `apps/form/src/variants/a/showcase.tsx:27` ORDER: variant A showcase sections

## Gotchas

- The gallery is a web development surface. It is not reachable from the product, and no native deep link into it is wired. Do not claim device coverage from it.
- Rendered toast ids are doubled: the host prefixes `toast-` to the id you pass, so the error toast is `toast-toast-error`, not `toast-error`. Select with `[data-testid^="toast"]` or the full doubled id.
- Toasts auto-dismiss. The success toast and the retry-succeeded toast are gone within roughly half a second; assert in the same step as the click, or pass `persistent` in a fixture. The lifetime of `toast-retried` is `inconclusive`.
- Hub buttons have no `testID`. Match on role `button` and the visible label ("Today", "Design system", "Foundation", ...).
- `a-tabbar` and `a-tab-*` exist here (variant A registers ids) but not in the product, which mounts the same `TabBar` with `register={false}`.
- Variant A fixtures drive screens that share names with product screens (`a-workout-finish`, `a-set-<n>`). The ids overlap with `WorkoutScreen`; the gallery has `a-screen-workout`, the product `screen-workout`.
- The rest timer UI exists only here and in the unmounted source-workout machinery; the product `WorkoutScreen` has none ([workout](workout.md)).
- The hub links to external design files. Those links are intentionally not reproduced in this map.
- `generatedfixtures.ts`, `generatedguide.ts` and `generatedtokens.ts` are generated; do not hand-edit them.

## Evidence status

Driven on web (local `expo export --platform web` of the base revision, served on loopback, incognito preview tab, 2026-12-01; artifact not stored in the repository):

- Hub (`?gallery=1`): the headings, direction names and button labels above rendered.
- Page index (`page=nope`): `gallery-page-index`, `gallery-page-foundation` and `gallery-page-figure` rendered with the "No page is registered as “nope”" text.
- Foundation page: 37 test ids on first render (the `demo-*` set, `toast-host` and the paper-rig SVG part ids). Clicking `demo-toast-error` produced `toast-toast-error`, `toast-action` ("Retry") and `toast-dismiss` within 700 ms; clicking Retry produced `toast-toast-retried` ("Set saved") in the first 200 ms sample and nothing in the next, so its lifetime is `inconclusive`. The success toast was **not** observed: the first probe used the wrong id and the toast had dismissed before the second.
- Figure page: `figure-motion-*`, `figure-toggle-demo`, the squat, Romanian deadlift and push-up cards, the fallback and celebrate cards rendered.
- Variant A `direction=a&screen=workout&state=resting`: `a-variant-root`, `a-screen-workout`, `a-workout-finish`, `a-workout-heading`, `a-set-1..3`, `a-notice`, `a-rest-panel` (countdown 0:48), `a-rest-skip`, `a-workout-list`, `a-tabbar`, `a-tab-*`, `chrome-status`.

Not driven: variants B and C, the showcases, other variant A states, toast success, undo and offline, inline-error demo, and every native path. Those stay `unverified`. Web only; this is not device evidence.
