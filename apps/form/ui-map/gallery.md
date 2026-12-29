<!-- Generated from surfaces.json by render.cjs. Edit surfaces.json, then run: node ui-map/render.cjs -->

# Gallery, design previews and variants A, B and C

A web-only design gallery with sample data. `?gallery=1` replaces the app with it; it is not reachable from the product.

All screens: [screens.md](screens.md). About this map: [README](README.md).

## Watch out for

- Variant A uses ids that look like product ids (`a-workout-finish`, `a-set-<n>`).
- Toast ids are doubled when drawn (`toast-` plus the id passed in).

## Gallery hub

- Map id: `gallery.hub`
- How you get there: Web `/?gallery=1`
- Reachable: Web design gallery only
- Source: [GalleryShell.tsx](../src/GalleryShell.tsx), [App.tsx](../App.tsx)
- States: hub

## Gallery page index

- Map id: `gallery.page-index`
- How you get there: Web `?gallery=1&page=<unknown id>`
- Reachable: Web design gallery only
- Source: [gallery/registry.tsx](../src/gallery/registry.tsx)
- States: unknown id
- Test ids: `gallery-page-index` `gallery-page-*`

## Foundation gallery page

- Map id: `gallery.foundation-page`
- How you get there: Web `?gallery=1&page=foundation`
- Reachable: Web design gallery only
- Source: [features/shared/FoundationGallery.tsx](../src/features/shared/FoundationGallery.tsx), [gallery/registry.tsx](../src/gallery/registry.tsx)
- States: motion choice; toasts; inline errors; motion demos; figure; icons
- Test ids: `demo-motion-*` `demo-toasts` `demo-toast-success` `demo-toast-offline` `demo-toast-error` `demo-toast-undo` `toast-saved` `toast-offline` `toast-error` `toast-undo` `toast-retried` `demo-inline` `demo-plan-name` `demo-plan-name-input` `demo-inline-save` `demo-inline-status` `demo-motion` `demo-log-set` `demo-reset` `demo-complete` `demo-completion` `demo-figure` `demo-icons` `toast-host` `toast-action` `toast-dismiss`

## Starting check gallery page

- Map id: `gallery.baseline-page`
- How you get there: Web `?gallery=1&page=baseline`
- Reachable: Web design gallery only
- Source: [features/baseline/BaselineGallery.tsx](../src/features/baseline/BaselineGallery.tsx), [gallery/registry.tsx](../src/gallery/registry.tsx)
- States: start; notes; pain; warning

## Paper figure gallery page

- Map id: `gallery.figure-page`
- How you get there: Web `?gallery=1&page=figure`
- Reachable: Web design gallery only
- Source: [features/shared/figure/FigureGallery.tsx](../src/features/shared/figure/FigureGallery.tsx)
- States: system motion; reduced; full; play demonstrations; hold still poses; fallback; celebrate
- Test ids: `figure-motion-*` `figure-toggle-demo` `figure-card-*` `figure-*` `figure-fallback-row` `figure-still-squat` `figure-celebrate` `figure-celebrate-play`

## Starred cues gallery page

- Map id: `gallery.cues-page`
- How you get there: Web `?gallery=1&page=cues`
- Reachable: Web design gallery only
- Source: [features/cues/CuesGallery.tsx](../src/features/cues/CuesGallery.tsx), [gallery/registry.tsx](../src/gallery/registry.tsx)
- States: choose; unavailable; basic; advanced

## Trends gallery page

- Map id: `gallery.trends-page`
- How you get there: Web `?gallery=1&page=trends`
- Reachable: Web design gallery only
- Source: [features/progress/TrendsGallery.tsx](../src/features/progress/TrendsGallery.tsx), [gallery/registry.tsx](../src/gallery/registry.tsx)
- States: full; one; none; loading; offline; stale

## Your week gallery page

- Map id: `gallery.your-week`
- How you get there: Web `?gallery=1&page=your-week`
- Reachable: Web design gallery only
- Source: [features/schedule/YourWeekGallery.tsx](../src/features/schedule/YourWeekGallery.tsx), [gallery/registry.tsx](../src/gallery/registry.tsx)
- States: sample week with timed, moved, added and skipped sessions
- Note: Changes are not stored. Reopen the page to start again with the same sample week.

## Workout tryout

- Map id: `gallery.tryout`
- How you get there: Web `?gallery=1&page=tryout`
- Reachable: Web design gallery only
- Source: [gallery/TryoutGallery.tsx](../src/gallery/TryoutGallery.tsx), [gallery/registry.tsx](../src/gallery/registry.tsx)
- States: Today and Move; workout and History; favorites and body weight; Settings and deletion review
- Note: Use made-up values. Refresh to reset the sample. Trends use example history. Identity confirmation and deletion are unavailable.

## Toast (host, action, dismiss)

- Map id: `gallery.toast`
- How you get there: Foundation page toast buttons
- Reachable: Web design gallery only
- Source: [features/shared/toast.tsx](../src/features/shared/toast.tsx)
- States: error with Retry; retried; success; offline; undo
- Test ids: `toast-host` `toast-action` `toast-dismiss` `demo-toast-success` `demo-toast-offline` `demo-toast-error` `demo-toast-undo` `toast-saved` `toast-offline` `toast-error` `toast-undo` `toast-retried`

## Variant A screens and states

- Map id: `gallery.variant-a-screens`
- How you get there: Web `?gallery=1&direction=a&screen=<id>&state=<id>`
- Reachable: Web design gallery only
- Source: [variants/a/index.tsx](../src/variants/a/index.tsx), [variants/a/model.ts](../src/variants/a/model.ts), [variants/a/screens.tsx](../src/variants/a/screens.tsx), [variants/a/frame.tsx](../src/variants/a/frame.tsx), [variants/a/art.tsx](../src/variants/a/art.tsx), [variants/a/components.tsx](../src/variants/a/components.tsx), [variants/a/primitives.tsx](../src/variants/a/primitives.tsx)
- States: today: default; plan: default, rest-day, changed; workout: default, field-error, resting, finish-review; coach: default, review, applied; progress: default, empty
- Test ids: `a-variant-root` `a-screen-today` `a-screen-plan` `a-screen-workout` `a-screen-coach` `a-screen-progress` `a-workout-heading` `a-workout-list` `a-tabbar` `a-tab-*` `chrome-status`

## Variant A workout resting state (rest timer UI)

- Map id: `gallery.variant-a-rest`
- How you get there: Web `?gallery=1&direction=a&screen=workout&state=resting`
- Reachable: Web design gallery only
- Source: [variants/a/screens.tsx](../src/variants/a/screens.tsx), [variants/a/components.tsx](../src/variants/a/components.tsx)
- States: resting
- Test ids: `a-rest-panel` `a-rest-skip` `a-set-*` `a-notice`

## Variant A showcase (design system)

- Map id: `gallery.variant-a-showcase`
- How you get there: Web `?gallery=1&direction=a&showcase=1`
- Reachable: Web design gallery only
- Source: [variants/a/showcase.tsx](../src/variants/a/showcase.tsx)
- States: eight sections
- Test ids: `a-showcase-root`

## Variant B (Club Circuit) screens, presets and showcase

- Map id: `gallery.variant-b`
- How you get there: Web `?gallery=1&direction=b&screen=<id>&state=<preset>`
- Reachable: Web design gallery only
- Source: [variants/b/index.tsx](../src/variants/b/index.tsx), [variants/b/model.ts](../src/variants/b/model.ts), [variants/b/screens.tsx](../src/variants/b/screens.tsx), [variants/b/components.tsx](../src/variants/b/components.tsx), [variants/b/sheet.tsx](../src/variants/b/sheet.tsx), [variants/b/theme.tsx](../src/variants/b/theme.tsx), [variants/b/showcase.tsx](../src/variants/b/showcase.tsx)
- States: named presets per screen
- Test ids: `b.screen.*` `b.showcase`

## Variant C (Margin) screens, fixtures and showcase

- Map id: `gallery.variant-c`
- How you get there: Web `?gallery=1&direction=c&screen=<id>&state=<fixture>`
- Reachable: Web design gallery only
- Source: [variants/c/index.tsx](../src/variants/c/index.tsx), [variants/c/model.ts](../src/variants/c/model.ts), [variants/c/screens.tsx](../src/variants/c/screens.tsx), [variants/c/components.tsx](../src/variants/c/components.tsx), [variants/c/primitives.tsx](../src/variants/c/primitives.tsx), [variants/c/navigation.tsx](../src/variants/c/navigation.tsx), [variants/c/theme.tsx](../src/variants/c/theme.tsx), [variants/c/showcase.tsx](../src/variants/c/showcase.tsx), [variants/c/assets/icons.tsx](../src/variants/c/assets/icons.tsx), [variants/c/assets/tick-mark.tsx](../src/variants/c/assets/tick-mark.tsx)
- States: default; moved; confirmed; saved; applied
- Test ids: `c-showcase-screen`

## Native deep link into the gallery (not wired)

- Map id: `gallery.native-deep-link`
- How you get there: none verified
- Reachable: Nobody can reach it
- Source: [GalleryShell.tsx](../src/GalleryShell.tsx), [App.tsx](../App.tsx)
- States: stale scheme in a comment; App.tsx never mounts the gallery on native
