<!-- Generated from surfaces.json by render.cjs. Edit surfaces.json, then run: node ui-map/render.cjs -->

# Progress, history and session detail

Totals and recent workouts, Trends, full history and individual workouts with set corrections. The stats screen also carries the Form Check section ([Form Check](form-check.md)).

All screens: [screens.md](screens.md). About this map: [README](README.md).

## Progress (stats)

- Map id: `progress.stats`
- How you get there: Tab Progress
- Reachable: Shipped
- Source: [features/training/screens.tsx](../src/features/training/screens.tsx), [features/training/ReportBlock.tsx](../src/features/training/ReportBlock.tsx)
- States: loading; error; empty; populated; stale; advanced; ordered or hidden sections; weekly, monthly or rolling 90-day reports; personal records report asks for an update when newer records could affect the total; failed refresh with no cached totals
- Test ids: `screen-stats` `a-progress-heading` `a-progress-empty` `a-progress-primary` `a-progress-stat` `a-history-all` `a-progress-trends`
- Note: Recent workouts is left out when there are none. The advanced weekly bars come from the Trends figures. The 90-day report asks for older history before calculating totals when more pages exist. On Today and Progress, Estimated strength names the movement and uses up to its 12 most recent sessions.

## Body weight

- Map id: `progress.weight`
- How you get there: Progress > Trends and records > Body weight
- Reachable: Shipped, in part
- Source: [features/progress/BodyWeight.tsx](../src/features/progress/BodyWeight.tsx), [features/progress/TrendsScreen.tsx](../src/features/progress/TrendsScreen.tsx), [features/progress/charts.tsx](../src/features/progress/charts.tsx)
- States: loading; unavailable; retry; empty; week, month, year or all time; enter, correct and confirm; save unconfirmed
- Test ids: `a-weight-add` `a-weight-save` `a-weight-entry` `a-weight-date` `a-weight-chart` `a-trends-body-weight` `a-weight-range` `a-weight-value` `a-weight-correct`
- Note: On a server with manual measurement storage and retention enabled, add a dated weight, switch periods, select a point and correct it. The unit follows Settings. Closing the app view hides the chart.

## Trends and records

- Map id: `progress.trends`
- How you get there: Progress > Trends and records
- Reachable: Shipped
- Source: [features/progress/TrendsScreen.tsx](../src/features/progress/TrendsScreen.tsx), [features/progress/MovementPicker.tsx](../src/features/progress/MovementPicker.tsx), [features/progress/useTrends.ts](../src/features/progress/useTrends.ts), [features/progress/charts.tsx](../src/features/progress/charts.tsx)
- States: loading; error; empty; week, month, year or all time; stale; a record newer than this app; advanced (one movement, chart choice); favorites in either mode, saving, conflict or unconfirmed change
- Test ids: `screen-trends` `a-trends-title` `a-trends-range` `a-trends-totals` `a-trends-volume` `a-trends-metric` `a-trends-chart` `a-trends-streak` `a-record-*` `a-records-more` `a-records-newer` `a-trends-lift-*` `a-trends-lift-metric` `a-trends-lift-chart` `a-favorite-*` `a-trends-lifts-all` `a-group-*` `a-trends-empty` `a-trends-empty-action` `a-trends-lift-value`
- Note: Star a logged movement. With two favorites, drag a handle after holding it or use Move up and Move down. Reopen to check the saved order. A server without favorites still shows the movements.

## History

- Map id: `progress.history`
- How you get there: Progress > See all workouts; Today > Recent workouts > See all workouts in a saved layout
- Reachable: Shipped
- Source: [features/training/screens.tsx](../src/features/training/screens.tsx)
- States: loading; error; empty; list; paging; end of list; refresh failed, with cached rows and a retry
- Test ids: `screen-history` `a-history-title` `a-history-end` `a-history-more` `a-history-*` `a-back`

## Session detail

- Map id: `progress.session-detail`
- How you get there: History > a workout; Progress > a recent workout; Today > a recent workout in a saved layout; After finishing a workout; Trends > a record
- Reachable: Shipped
- Source: [features/training/screens.tsx](../src/features/training/screens.tsx), [features/training/useFinishedSet.tsx](../src/features/training/useFinishedSet.tsx)
- States: loading; error; completed; not finished; resume failed; edit confirmed set; saving; undo edit; undo removal before it saves; save failed; changed on another device
- Test ids: `screen-session` `a-session-title` `a-session-resume` `a-target-table` `a-back` `a-correction-retry` `a-session-form-check-*`
- Note: Open a recent workout from Today, switch to Today and open a different one. Back returns to Progress in one tap. Workouts opened from History or Trends still return to that list.
