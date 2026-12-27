<!-- Generated from surfaces.json by render.cjs. Edit surfaces.json, then run: node ui-map/render.cjs -->

# Onboarding

First-run questions, saved step by step, ending in a first plan. The sheets open from buttons inside those screens.

All screens: [screens.md](screens.md). About this map: [README](README.md).

## Watch out for

- Screen ids are built as `screen-onboarding-<name>`.
- The coach reminders toggle appears only when the host passes a notifications port; the app passes none.
- `features/onboarding/flow.ts`, `draft.ts` and `commit.ts` describe a newer flow that no screen uses yet, so it has no entry here.

## Onboarding frame (shared by every onboarding screen)

- Map id: `onboarding.flow`
- How you get there: Automatic for an account that has not finished onboarding
- Reachable: Shipped
- Source: [features/onboarding/OnboardingFlow.tsx](../src/features/onboarding/OnboardingFlow.tsx), [features/onboarding/model.ts](../src/features/onboarding/model.ts), [features/onboarding/questions.tsx](../src/features/onboarding/questions.tsx)
- States: name; age; body; outcome-pain; goals; outcome-plans; experience; injury; injury-check; injury-pause; coach; plan; ready; banner; first plan unavailable
- Test ids: `screen-onboarding-*` `a-onboarding-notice` `a-name-field` `a-name-field-input` `a-name-mic` `a-age-field` `a-skip` `a-units` `a-units-*` `a-height-field` `a-weight-field` `a-stat` `a-question` `a-goal-*` `a-echo` `a-exp-*` `a-exp-notes` `a-area-*` `a-injury-note` `a-injury-mic` `a-check-no` `a-check-yes` `a-check-unsure` `a-pause-notice` `a-urgent-care` `a-style-*` `a-reminders` `a-days-*` `a-minutes-*` `a-equipment-*` `a-build` `a-go-today` `a-ready-title` `a-ready-plan` `a-ready-saved` `a-continue` `a-footer` `a-step` `a-footer-secondary`

## Onboarding: name

- Map id: `onboarding.name`
- How you get there: First screen for a new account
- Reachable: Shipped
- Source: [features/onboarding/OnboardingFlow.tsx](../src/features/onboarding/OnboardingFlow.tsx)
- Test ids: `screen-onboarding-name`

## Onboarding: age

- Map id: `onboarding.age`
- How you get there: Continue from name
- Reachable: Shipped
- Source: [features/onboarding/OnboardingFlow.tsx](../src/features/onboarding/OnboardingFlow.tsx)
- Test ids: `screen-onboarding-age`

## Onboarding: height and weight

- Map id: `onboarding.body`
- How you get there: Continue from age
- Reachable: Shipped
- Source: [features/onboarding/OnboardingFlow.tsx](../src/features/onboarding/OnboardingFlow.tsx)
- Test ids: `screen-onboarding-body`

## Onboarding: why pain matters (with sources)

- Map id: `onboarding.outcome-pain`
- How you get there: Continue or Skip from height and weight
- Reachable: Shipped
- Source: [features/onboarding/OnboardingFlow.tsx](../src/features/onboarding/OnboardingFlow.tsx)
- Test ids: `screen-onboarding-outcome-pain`

## Onboarding: goals

- Map id: `onboarding.goals`
- How you get there: Continue from the pain screen
- Reachable: Shipped
- Source: [features/onboarding/OnboardingFlow.tsx](../src/features/onboarding/OnboardingFlow.tsx)
- Test ids: `screen-onboarding-goals`

## Onboarding: why plans matter (with sources)

- Map id: `onboarding.outcome-plans`
- How you get there: Continue from goals
- Reachable: Shipped
- Source: [features/onboarding/OnboardingFlow.tsx](../src/features/onboarding/OnboardingFlow.tsx)
- Test ids: `screen-onboarding-outcome-plans`

## Onboarding: training experience

- Map id: `onboarding.experience`
- How you get there: Continue from the plans screen
- Reachable: Shipped
- Source: [features/onboarding/OnboardingFlow.tsx](../src/features/onboarding/OnboardingFlow.tsx)
- Test ids: `screen-onboarding-experience`

## Onboarding: anything to work around

- Map id: `onboarding.injury`
- How you get there: Continue from experience; Leave a starting check that needs a fresh answer
- Reachable: Shipped
- Source: [features/onboarding/OnboardingFlow.tsx](../src/features/onboarding/OnboardingFlow.tsx)
- States: initial answer; reconfirm after an interruption; follow up on reported pain or a warning
- Test ids: `screen-onboarding-injury` `a-injury-none`
- Note: After an interrupted start with no concern recorded, choose Nothing to work around or give details before continuing. Skip saves a separate answer.

## Onboarding: injury follow-up

- Map id: `onboarding.injury-check`
- How you get there: After the injury answer, when it needs a follow-up; Reopen setup after saving details without a worsening answer
- Reachable: Shipped
- Source: [features/onboarding/OnboardingFlow.tsx](../src/features/onboarding/OnboardingFlow.tsx)
- Test ids: `screen-onboarding-injury-check`

## Onboarding: pause for care

- Map id: `onboarding.injury-pause`
- How you get there: After the injury answers, when they point to care first
- Reachable: Shipped
- Source: [features/onboarding/OnboardingFlow.tsx](../src/features/onboarding/OnboardingFlow.tsx)
- Test ids: `screen-onboarding-injury-pause`

## Onboarding: coach style

- Map id: `onboarding.coach`
- How you get there: After the injury questions
- Reachable: Shipped
- Source: [features/onboarding/OnboardingFlow.tsx](../src/features/onboarding/OnboardingFlow.tsx)
- Test ids: `screen-onboarding-coach`

## Onboarding: starting check (optional)

- Map id: `onboarding.baseline`
- How you get there: Continue from coach style, unless an injury needs checking first; Settings > Starting check
- Reachable: Shipped
- Source: [features/baseline/BaselineFlow.tsx](../src/features/baseline/BaselineFlow.tsx), [features/onboarding/OnboardingFlow.tsx](../src/features/onboarding/OnboardingFlow.tsx), [features/shell/FormAccountApp.tsx](../src/features/shell/FormAccountApp.tsx)
- States: loading; start; setup; timer or counter; answers; feeling unwell; stopped by a warning sign; ended for today with or without notes; follow-up pending before a first plan; notes; camera prompt offered, waiting for permission or refused; symptom questions and manual count after the live attempt ends or the sheet closes after Stop, with a message if the camera result cannot be used; notes not saved
- Test ids: `screen-baseline-*` `a-captions` `a-way-*` `a-begin` `a-stop` `a-add-one` `a-amount` `a-unwell` `a-note-*` `a-easier` `a-delete-notes`

## Onboarding: first plan

- Map id: `onboarding.plan`
- How you get there: Continue from the starting check, or from coach style when an injury needs checking first
- Reachable: Shipped
- Source: [features/onboarding/OnboardingFlow.tsx](../src/features/onboarding/OnboardingFlow.tsx)
- States: default; setup finished elsewhere: check the saved details
- Test ids: `screen-onboarding-plan` `a-latest-*`

## Onboarding: ready

- Map id: `onboarding.ready`
- How you get there: Last screen; Go to Today
- Reachable: Shipped
- Source: [features/onboarding/OnboardingFlow.tsx](../src/features/onboarding/OnboardingFlow.tsx)
- States: default; plan save unconfirmed
- Test ids: `screen-onboarding-ready`

## Resume from saved server step

- Map id: `onboarding.resume`
- How you get there: Shell phase `onboarding` with a saved step
- Reachable: Shipped
- Source: [features/onboarding/model.ts](../src/features/onboarding/model.ts), [features/onboarding/OnboardingFlow.tsx](../src/features/onboarding/OnboardingFlow.tsx)
- States: measurements to age; goals; background to experience; injuries to injury; preferences to coach; review to plan

## Sources sheet

- Map id: `onboarding.sources-sheet`
- How you get there: "Sources" link on either "why it matters" screen
- Reachable: Shipped
- Source: [features/onboarding/OnboardingFlow.tsx](../src/features/onboarding/OnboardingFlow.tsx)
- States: open; closed
- Test ids: `a-sources-sheet` `a-sources-close` `a-source` `a-sources`

## Urgent-care sheet

- Map id: `onboarding.urgent-sheet`
- How you get there: Pause-for-care screen > When to get urgent care
- Reachable: Shipped
- Source: [features/onboarding/OnboardingFlow.tsx](../src/features/onboarding/OnboardingFlow.tsx)
- States: open; closed
- Test ids: `a-urgent-sheet` `a-urgent-close` `a-urgent-care`

## Voice dictation sheet

- Map id: `onboarding.voice-sheet`
- How you get there: Microphone button on the name, experience and injury text fields
- Reachable: Shipped
- Source: [features/onboarding/VoiceSheet.tsx](../src/features/onboarding/VoiceSheet.tsx)
- States: checking; permission; listening; review; denied; restricted; unavailable; missed
- Test ids: `a-voice-sheet` `a-voice-close` `a-voice-live` `a-voice-partial` `a-voice-transcript` `a-voice-error` `a-voice-allow` `a-voice-type` `a-voice-done` `a-voice-cancel` `a-voice-use` `a-voice-retry` `a-voice-settings` `a-voice-off-copy`
