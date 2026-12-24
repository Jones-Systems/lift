<!-- Generated from surfaces.json by render.cjs. Edit surfaces.json, then run: node ui-map/render.cjs -->

# Progress, history and session detail

Totals and recent workouts, full history and one session read-only. The stats screen also carries the Form Check section ([Form Check](form-check.md)).

All screens: [screens.md](screens.md). About this map: [README](README.md).

## Progress (stats)

- Map id: `progress.stats`
- How you get there: Tab Progress
- Reachable: Shipped
- Source: [features/training/screens.tsx](../src/features/training/screens.tsx)
- States: loading; error; empty; populated; stale; advanced
- Test ids: `screen-stats` `a-progress-heading` `a-progress-empty` `a-progress-primary` `a-progress-stat` `a-history-all`

## History

- Map id: `progress.history`
- How you get there: Progress > See all workouts
- Reachable: Shipped
- Source: [features/training/screens.tsx](../src/features/training/screens.tsx)
- States: loading; error; empty; list; paging; end of list
- Test ids: `screen-history` `a-history-title` `a-history-end` `a-history-more` `a-history-*` `a-back`

## Session detail (read-only)

- Map id: `progress.session-detail`
- How you get there: History > a workout; Progress > a recent workout; After finishing a workout
- Reachable: Shipped
- Source: [features/training/screens.tsx](../src/features/training/screens.tsx)
- States: loading; error; completed; not finished
- Test ids: `screen-session` `a-session-title` `a-session-resume` `a-target-table` `a-back` `a-session-form-check-*`
