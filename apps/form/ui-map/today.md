<!-- Generated from surfaces.json by render.cjs. Edit surfaces.json, then run: node ui-map/render.cjs -->

# Today and the Training tabs

`TrainingSlot` is the signed-in home. It keeps the tab state and draws Today, Workout, Coach or Progress above the tab bar.

All screens: [screens.md](screens.md). About this map: [README](README.md).

## Watch out for

- `a-today-primary` is one id with three meanings: Create a plan, Start and Resume workout.
- The Community row under Today is never shown, and the Activity row needs `EXPO_PUBLIC_FORM_ACTIVITY=1`.
- Accounts with source-format plans get a "This version of Form can’t show this workout." notice. Today still offers Settings and Plan.
- A notice about sets this phone still holds (`workout.kept-sets`) can sit above the tab bar on any tab.

## Today

- Map id: `today.screen`
- How you get there: Automatic when signed in; Tab Today; Onboarding > Go to Today
- Reachable: Shipped
- Source: [features/training/screens.tsx](../src/features/training/screens.tsx), [features/training/TrainingSlot.tsx](../src/features/training/TrainingSlot.tsx), [features/training/Schedule.tsx](../src/features/training/Schedule.tsx), [features/schedule/useWorkoutWeek.ts](../src/features/schedule/useWorkoutWeek.ts), [features/training/ReportBlock.tsx](../src/features/training/ReportBlock.tsx)
- States: no plan; plan ready; readable plan alongside newer plans; workout in progress; advanced week summary; shortened session; resume failed; week figures unavailable or stale; sets or a finish waiting to save; a set was refused; ordered or hidden sections; recent workouts and strength reports in a saved layout; pinned Resume when the workout card is hidden; week, month or upcoming schedule; next dated session with Move; schedule loading, unavailable or empty; personal records report asks for an update when newer records could affect the total; active workout check failed with retry
- Test ids: `screen-today` `a-account-entry` `a-today-title` `a-today-primary` `a-today-move` `a-today-week` `a-today-resume` `a-today-secondary` `a-today-retry-active`
- Note: The advanced week summary comes from the same server figures as Trends. With a saved layout, hide the workout card and open Today with a workout in progress. The pinned Resume action opens the reported workout. Notices about waiting or refused sets stay visible when the card is hidden. With Workout hidden from the tab bar, Return to open workout goes directly to the local session even if Resume shows a newer one.

## Before your first workout

- Map id: `today.first-workout-scan`
- How you get there: Today, above Create a plan or Start
- Reachable: Switch: build switch `EXPO_PUBLIC_FORM_GUIDED_PHOTOS=1` (iPhone only)
- Source: [features/training/screens.tsx](../src/features/training/screens.tsx), [features/training/TrainingSlot.tsx](../src/features/training/TrainingSlot.tsx), [features/training/firstWorkoutScan.ts](../src/features/training/firstWorkoutScan.ts)
- States: offered after confirmed empty history, no active workout and no saved scan; hidden during loading or after a failed check; dismissed on this phone for this account
- Test ids: `a-first-workout-scan` `a-start-body-scan` `a-skip-body-scan`
- Note: Use a fresh account after onboarding. Start Body Scan opens consent. Back and Cancel return to Today. Creating a plan or starting a workout needs no scan. Not now survives a restart and leaves Body assessment available. Use another fresh account to repeat the journey.

## Entry rows under Today

- Map id: `today.entry-rows`
- How you get there: Today, below the primary action; Configured shortcuts in the saved block order
- Reachable: Shipped, in part
- Source: [features/training/TrainingSlot.tsx](../src/features/training/TrainingSlot.tsx)
- States: body only (shipped); new plan and body (with the new-plan switch); activity and body (with the activity switch); community (unmounted)
- Test ids: `a-entry-context-review` `a-entry-activity` `a-entry-community` `a-entry-body` `a-entry-plans` `a-entry-exercises` `a-entry-calendar`
- Note: The default layout supplies `a-entry-body`. `a-entry-context-review` needs `EXPO_PUBLIC_FORM_NEW_PLAN=1`, and `a-entry-activity` needs `EXPO_PUBLIC_FORM_ACTIVITY=1` and a server with activity on.

## Shortened workout (“Only have 20 minutes?”)

- Map id: `today.short-session`
- How you get there: Today > Only have 20 minutes?; Shown again on Workout start until restored
- Reachable: Shipped
- Source: [features/training/shortSession.ts](../src/features/training/shortSession.ts), [features/training/screens.tsx](../src/features/training/screens.tsx)
- States: offered; chosen; expired the next day; refused by the server
- Test ids: `a-today-short` `a-today-restore` `a-start-restore` `a-today-restore-movements` `a-start-restore-movements`
- Note: Offered only when the active plan is longer than 20 minutes and at least two of its first movements fit.

## Coach tab: "not available yet"

- Map id: `today.coach-tab`
- How you get there: Tab Coach, with the adaptive coach switch off
- Reachable: Shipped
- Source: [features/training/screens.tsx](../src/features/training/screens.tsx)
- States: unavailable
- Test ids: `screen-coach` `a-coach-status`
- Note: This is what the shipped setup shows. The switch replaces it with the adaptive coach.

## Source-training renderer seam

- Map id: `today.source-training-seam`
- How you get there: Any account whose plans or history use the source format
- Reachable: Nobody can reach it
- Source: [features/training/TrainingSlot.tsx](../src/features/training/TrainingSlot.tsx)
- States: unavailable notice (no renderer supplied)
- Note: The renderer prop is never supplied, so the seam shows an info notice instead.
