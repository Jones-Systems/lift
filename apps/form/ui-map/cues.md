<!-- Generated from surfaces.json by render.cjs. Edit surfaces.json, then run: node ui-map/render.cjs -->

# Cues

The cues for one movement, reached from a list the shell draws.

All screens: [screens.md](screens.md). About this map: [README](README.md).

## Cue editor

- Map id: `cues.editor`
- How you get there: Cues list > a movement; Advanced workout > Cue settings; Active workout > Choose your cue
- Reachable: Shipped
- Source: [features/cues/CuesScreen.tsx](../src/features/cues/CuesScreen.tsx), [features/shell/FormAccountApp.tsx](../src/features/shell/FormAccountApp.tsx)
- States: loading; basic; advanced; replacement requested; dirty; banner; starred cues; two-star limit; starring unavailable
- Test ids: `screen-cues` `a-cues-done` `a-cues-title` `a-cues-locked` `a-cues-mine` `a-cue-proposal` `a-cue-cancel-request` `a-cues-basic-footnote` `a-cue-*` `a-cue-replace-*` `a-cue-restore` `a-back` `a-cue-star-*` `a-cues-star-help`
- Note: Up to two cues can be starred. A server without stars shows the buttons disabled.

## Unsaved cue changes sheet

- Map id: `cues.leave-sheet`
- How you get there: Cues editor > Back with unsaved changes
- Reachable: Shipped
- Source: [features/cues/CuesScreen.tsx](../src/features/cues/CuesScreen.tsx)
- Test ids: `a-cues-leave` `a-cues-leave-close` `a-cues-leave-save` `a-cues-leave-discard` `a-cues-leave-keep`
