<!-- Generated from surfaces.json by render.cjs. Edit surfaces.json, then run: node ui-map/render.cjs -->

# Adaptive coach (behind a switch)

The adaptive coach replaces the Coach placeholder only in a build with the switch on. All of its screens use the id `screen-coach`, so tell them apart by their text. A spoken-coaching panel for this tab is built, but the app supplies no transport for it.

All screens: [screens.md](screens.md). About this map: [README](README.md).

## Coach: check-in questions and "Check your answers"

- Map id: `coach.check-in`
- How you get there: Tab Coach; Coach options > Correct answers
- Reachable: Switch: build switch `EXPO_PUBLIC_FORM_ADAPTIVE_COACH=1`
- Source: [features/adaptive/CheckIn.tsx](../src/features/adaptive/CheckIn.tsx)
- States: questions; uncertain; review
- Test ids: `screen-coach` `coach-minutes`

## Coach: waiting for options

- Map id: `coach.pending`
- How you get there: Coach check-in > confirm the answers
- Reachable: Switch: build switch `EXPO_PUBLIC_FORM_ADAPTIVE_COACH=1`
- Source: [features/adaptive/AdaptiveCoach.tsx](../src/features/adaptive/AdaptiveCoach.tsx)
- Test ids: `screen-coach`

## Coach: today's options

- Map id: `coach.home`
- How you get there: Automatic once the check-in is answered
- Reachable: Switch: build switch `EXPO_PUBLIC_FORM_ADAPTIVE_COACH=1`
- Source: [features/adaptive/AdaptiveCoach.tsx](../src/features/adaptive/AdaptiveCoach.tsx)
- States: options; chosen; declined; unavailable; follow-up question; error
- Test ids: `screen-coach`

## Coach: safety stop

- Map id: `coach.safety-stop`
- How you get there: Automatic when an answer or a tapped warning calls for stopping
- Reachable: Switch: build switch `EXPO_PUBLIC_FORM_ADAPTIVE_COACH=1`
- Source: [features/adaptive/AdaptiveCoach.tsx](../src/features/adaptive/AdaptiveCoach.tsx)
- States: seek help now; question; pause
- Test ids: `screen-coach`

## Coach: session check-in unavailable

- Map id: `coach.unavailable`
- How you get there: Tab Coach with a workout in progress or no usable plan
- Reachable: Switch: build switch `EXPO_PUBLIC_FORM_ADAPTIVE_COACH=1`
- Source: [features/adaptive/AdaptiveCoach.tsx](../src/features/adaptive/AdaptiveCoach.tsx)
- Test ids: `screen-coach`

## Coach: spoken coaching panel

- Map id: `coach.spoken`
- How you get there: Nothing: App.tsx supplies no spoken-coaching transport
- Reachable: Nobody can reach it
- Source: [features/adaptive/StandardCoach.tsx](../src/features/adaptive/StandardCoach.tsx), [features/shared/AiPermissions.tsx](../src/features/shared/AiPermissions.tsx), [FormRuntime.tsx](../src/FormRuntime.tsx)
- States: idle; first-use AI sharing choice, refused or unavailable; listening; waiting; answering; notice
- Test ids: `screen-coach` `a-coach-spoken`
- Note: With a transport it would still stay hidden until the device can record and `/v1/usage` says coaching limits are on.

## Coach: review plan changes

- Map id: `coach.plan-review`
- How you get there: Today's options > choose an option
- Reachable: Switch: build switch `EXPO_PUBLIC_FORM_ADAPTIVE_COACH=1` and `EXPO_PUBLIC_FORM_ADAPTIVE_CHANGES=1`
- Source: [features/adaptive/PlanChange.tsx](../src/features/adaptive/PlanChange.tsx)
- Test ids: `screen-coach`

## Coach: plan change result and undo

- Map id: `coach.plan-receipt`
- How you get there: Review plan changes > Apply changes
- Reachable: Switch: build switch `EXPO_PUBLIC_FORM_ADAPTIVE_COACH=1` and `EXPO_PUBLIC_FORM_ADAPTIVE_CHANGES=1`
- Source: [features/adaptive/PlanChange.tsx](../src/features/adaptive/PlanChange.tsx)
- States: pending; applied; undone; stale or blocked
- Test ids: `screen-coach`
