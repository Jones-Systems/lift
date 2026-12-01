# Onboarding

Area id: `onboarding`. Mounted in the shipped app: **yes (onboarding phase of the shipped app)**. Evidence: **unverified (needs an authenticated, not-yet-onboarded account)**.
Schema `lift-ui-surface-map/v0` (see [README](README.md)); overall completeness is `partial`.

## Purpose

`OnboardingFlow` collects the first-run answers (name, age, body details, goals, experience, injuries, coach style, week shape) and then builds the first plan. It keeps its own screen stack, saves each step to the server, resumes from the server step, and ends on a "ready" screen that hands back to the shell. `VoiceSheet` is the dictation sheet opened from the microphone buttons on the name, experience and injury fields.

## Entry points

- Shell phase `onboarding`: the account exists but `onboarding.status` is not `completed` (see [shell](shell-navigation.md)).
- Resume: `resumeScreen(step)` maps the saved server step to a screen (measurements to `age`, goals to `goals`, background to `experience`, injuries to `injury`, preferences to `coach`, review to `plan`; anything else to `name`). A completed account opens straight on `ready`.
- E2E: journey `01-account-first-plan` drives every screen with a fresh synthetic account, ending on `a-go-today` (see the README).
- Not reachable on web without a backend.

## States and subviews

| State or subview | How it is reached | What is observable |
| --- | --- | --- |
| name | First screen (question 1). | `screen-onboarding-name`, name field, optional mic. |
| age | Question 2; also the resume target for measurements. | `screen-onboarding-age`, age field. |
| body | Question 3. | `screen-onboarding-body`: units toggle, height and weight fields, **Skip**. |
| outcome-pain | Interstitial after body details. | `screen-onboarding-outcome-pain` with a statistic (`a-stat`) and headline (`a-question`). |
| goals | Question 4. | `screen-onboarding-goals`: up to three goal rows (`a-goal-<index>`). |
| outcome-plans | Interstitial after goals. | `screen-onboarding-outcome-plans` with an echo of the chosen goals (`a-echo`). |
| experience | Question 5. | `screen-onboarding-experience`: new, some or regular, plus an optional note with mic. |
| injury | Question 6. | `screen-onboarding-injury`: area chips (`a-area-<key>`), note with mic, **Skip**. |
| injury-check | After choosing an injury area. | `screen-onboarding-injury-check`: no, yes or not sure. |
| injury-pause | Answer was yes or not sure. | `screen-onboarding-injury-pause`: warning notice and **When to get urgent care**. |
| coach | Question 7. | `screen-onboarding-coach`: coach style rows and the workout-reminders toggle. |
| plan | Question 8; also the resume target for review. | `screen-onboarding-plan`: days, minutes, equipment chips and **Build my plan**. |
| ready | After the first plan is created, or on a completed account. | `screen-onboarding-ready`: title, the plan summary (`a-ready-plan`) when one exists, a saved confirmation, **Go to Today**. |
| Banner (error, info, retry) | Any save fails, is stale, has an unknown outcome, or an answer is too long. | `a-onboarding-notice` with a **Try again** action where a retry exists. A 401 signs out instead. |
| First plan unavailable | Server answers 501 `first_plan_unavailable` while building. | Banner; the flow continues to `ready` without a plan (title reads "You’re set up, <name>."). |
| Sources sheet | Sources link on a screen that cites evidence. | `a-sources-sheet` with a close control; each source offers **Open source**. |
| Urgent-care sheet | **When to get urgent care** on injury-pause. | `a-urgent-sheet` with a close control. |
| Voice: permission / checking | Mic button on a field; first open. | `a-voice-sheet` "Answer with your voice", **Allow microphone** (`a-voice-allow`), **Type instead** (`a-voice-type`). |
| Voice: listening | After microphone access. | Sheet "Listening", `a-voice-live`, live partial text (`a-voice-partial`), **Done**, **Cancel**. |
| Voice: review | After Done. | Sheet "Check what we heard" with an editable transcript (`a-voice-transcript`), **Use this**, **Try again**; an over-length error (`a-voice-error`). |
| Voice: denied | Microphone permission refused. | Sheet "Microphone is off" with **Open Settings** (`a-voice-settings`, only when the host supplies the callback) and **Type instead**. This is the permission-denied state. |
| Voice: unavailable / missed | No recogniser, or nothing was heard. | Sheet "Voice isn’t available" with **Type instead**, or "Listening" with an error notice and **Try again**. |

## Actions and observable outcomes

| Action | Control | Observable outcome |
| --- | --- | --- |
| Continue | `a-continue` (footer; a screen may relabel it) | Saves the screen's answers then pushes the next screen. Disabled until the screen is valid. |
| Back | `a-back` | Pops the onboarding stack. The ready screen has no back control. |
| Skip | `a-skip` (body, injury) | Skips the optional answer and advances. |
| Choose goals, experience, areas, style, days, minutes, equipment | Rows and chips listed under selectors | Updates the local draft; saved by the screen's Continue. |
| Build my plan | `a-build` | Saves the preferences, then calls the first-plan command; on success the stack moves to `ready`. |
| Go to Today | `a-go-today` | Calls `onDone`; the shell sets phase `ready`, resets routes to `home` and reloads. |
| Dictate an answer | Mic buttons `a-name-mic`, `a-injury-mic`, and the experience note mic (`a-mic`) | Opens `a-voice-sheet`; **Use this** writes the reviewed transcript into the field. |

## Stable selectors

Journeys use many of these ids; the helpers and the ids they rely on are in the README. `*` marks a dynamic suffix.

| testID | What it identifies | Anchor |
| --- | --- | --- |
| `screen-onboarding-*` | Screen root; the suffix is the screen name (`name`, `age`, `body`, `outcome-pain`, `goals`, `outcome-plans`, `experience`, `injury`, `injury-check`, `injury-pause`, `coach`, `plan`, `ready`) | `apps/form/src/features/onboarding/OnboardingFlow.tsx:681` |
| `a-onboarding-notice` | Error, info or retry banner | `apps/form/src/features/onboarding/OnboardingFlow.tsx:324` |
| `a-name-field` | Name field wrapper | `apps/form/src/features/onboarding/OnboardingFlow.tsx:355` |
| `a-name-field-input` | Name text input (derived from `a-name-field`) | `apps/form/src/features/onboarding/OnboardingFlow.tsx:355` |
| `a-name-mic` | Name field microphone | `apps/form/src/features/onboarding/OnboardingFlow.tsx:355` |
| `a-age-field` | Age field wrapper | `apps/form/src/features/onboarding/OnboardingFlow.tsx:374` |
| `a-skip` | Skip (body and injury screens) | `apps/form/src/features/onboarding/OnboardingFlow.tsx:394` |
| `a-units` | Units segmented control | `apps/form/src/features/onboarding/OnboardingFlow.tsx:398` |
| `a-units-*` | Units options, suffix is the option value (derived from `a-units`) | `apps/form/src/features/onboarding/OnboardingFlow.tsx:398` |
| `a-height-field` | Height field | `apps/form/src/features/onboarding/OnboardingFlow.tsx:402` |
| `a-weight-field` | Weight field | `apps/form/src/features/onboarding/OnboardingFlow.tsx:406` |
| `a-stat` | Outcome statistic | `apps/form/src/features/onboarding/OnboardingFlow.tsx:431` |
| `a-question` | Outcome headline (the default page-title id) | `apps/form/src/features/onboarding/OnboardingFlow.tsx:432` |
| `a-goal-*` | Goal rows, indexed from 0 (`a-goal-0` ...); journeys use `a-goal-1` | `apps/form/src/features/onboarding/OnboardingFlow.tsx:456` |
| `a-echo` | Echo of the chosen goals | `apps/form/src/features/onboarding/OnboardingFlow.tsx:476` |
| `a-exp-*` | Experience rows, suffix `new`, `some` or `regular` | `apps/form/src/features/onboarding/OnboardingFlow.tsx:499` |
| `a-exp-notes` | Experience note field | `apps/form/src/features/onboarding/OnboardingFlow.tsx:504` |
| `a-area-*` | Injury area chips, suffix is the area key (for example `knee`) | `apps/form/src/features/onboarding/OnboardingFlow.tsx:530` |
| `a-injury-note` | Injury note field | `apps/form/src/features/onboarding/OnboardingFlow.tsx:538` |
| `a-injury-mic` | Injury note microphone | `apps/form/src/features/onboarding/OnboardingFlow.tsx:538` |
| `a-check-no` | Injury check: no | `apps/form/src/features/onboarding/OnboardingFlow.tsx:567` |
| `a-check-yes` | Injury check: yes | `apps/form/src/features/onboarding/OnboardingFlow.tsx:568` |
| `a-check-unsure` | Injury check: not sure | `apps/form/src/features/onboarding/OnboardingFlow.tsx:569` |
| `a-pause-notice` | Check-first warning | `apps/form/src/features/onboarding/OnboardingFlow.tsx:588` |
| `a-urgent-care` | Opens the urgent-care sheet | `apps/form/src/features/onboarding/OnboardingFlow.tsx:591` |
| `a-style-*` | Coach style rows, suffix is the style id (for example `direct`) | `apps/form/src/features/onboarding/OnboardingFlow.tsx:609` |
| `a-reminders` | Workout reminders toggle | `apps/form/src/features/onboarding/OnboardingFlow.tsx:615` |
| `a-days-*` | Training days per week chips (`a-days-3`) | `apps/form/src/features/onboarding/OnboardingFlow.tsx:647` |
| `a-minutes-*` | Session minutes chips (`a-minutes-35`) | `apps/form/src/features/onboarding/OnboardingFlow.tsx:651` |
| `a-equipment-*` | Equipment chips, suffix is the equipment key (`dumbbells`) | `apps/form/src/features/onboarding/OnboardingFlow.tsx:658` |
| `a-build` | Build my plan | `apps/form/src/features/onboarding/OnboardingFlow.tsx:668` |
| `a-go-today` | Go to Today | `apps/form/src/features/onboarding/OnboardingFlow.tsx:676` |
| `a-ready-title` | Ready heading | `apps/form/src/features/onboarding/OnboardingFlow.tsx:724` |
| `a-ready-plan` | First plan summary (absent when no plan was built) | `apps/form/src/features/onboarding/OnboardingFlow.tsx:728` |
| `a-ready-saved` | Saved confirmation with the animated tick | `apps/form/src/features/onboarding/OnboardingFlow.tsx:733` |
| `a-sources-sheet` | Sources sheet | `apps/form/src/features/onboarding/OnboardingFlow.tsx:766` |
| `a-sources-close` | Sources sheet close | `apps/form/src/features/onboarding/OnboardingFlow.tsx:766` |
| `a-urgent-sheet` | Urgent-care sheet | `apps/form/src/features/onboarding/OnboardingFlow.tsx:788` |
| `a-urgent-close` | Urgent-care sheet close | `apps/form/src/features/onboarding/OnboardingFlow.tsx:788` |
| `a-voice-sheet` | Voice sheet | `apps/form/src/features/onboarding/VoiceSheet.tsx:131` |
| `a-voice-close` | Voice sheet close | `apps/form/src/features/onboarding/VoiceSheet.tsx:131` |
| `a-voice-live` | Listening indicator | `apps/form/src/features/onboarding/VoiceSheet.tsx:143` |
| `a-voice-partial` | Live partial transcript | `apps/form/src/features/onboarding/VoiceSheet.tsx:149` |
| `a-voice-transcript` | Editable final transcript | `apps/form/src/features/onboarding/VoiceSheet.tsx:154` |
| `a-voice-error` | Over-length or nothing-heard error | `apps/form/src/features/onboarding/VoiceSheet.tsx:159` |
| `a-voice-allow` | Allow microphone | `apps/form/src/features/onboarding/VoiceSheet.tsx:186` |
| `a-voice-type` | Type instead | `apps/form/src/features/onboarding/VoiceSheet.tsx:187` |
| `a-voice-done` | Done | `apps/form/src/features/onboarding/VoiceSheet.tsx:193` |
| `a-voice-cancel` | Cancel | `apps/form/src/features/onboarding/VoiceSheet.tsx:194` |
| `a-voice-use` | Use this | `apps/form/src/features/onboarding/VoiceSheet.tsx:200` |
| `a-voice-retry` | Try again | `apps/form/src/features/onboarding/VoiceSheet.tsx:201` |
| `a-voice-settings` | Open Settings (denied state) | `apps/form/src/features/onboarding/VoiceSheet.tsx:214` |
| `a-continue` | Default id of the footer primary action | `apps/form/src/features/shared/ui.tsx:97` |
| `a-footer` | Footer container | `apps/form/src/features/shared/ui.tsx:102` |
| `a-step` | Step meta line, "Question n of 8" | `apps/form/src/features/shared/ui.tsx:80` |
| `a-mic` | Default microphone id of a text field | `apps/form/src/features/shared/ui.tsx:154` |
| `a-source` | A single source line | `apps/form/src/features/shared/ui.tsx:362` |
| `a-sources` | Sources list | `apps/form/src/features/shared/ui.tsx:364` |
| `a-footer-secondary` | Secondary footer action | `apps/form/src/features/shared/ui.tsx:104` |

### Accessibility names

| Accessible name or label | Control | Anchor |
| --- | --- | --- |
| `Build my plan` | Footer on the plan screen | `apps/form/src/features/onboarding/OnboardingFlow.tsx:668` |
| `Go to Today` | Footer on the ready screen | `apps/form/src/features/onboarding/OnboardingFlow.tsx:676` |
| `When to get urgent care` | Opens the urgent-care sheet | `apps/form/src/features/onboarding/OnboardingFlow.tsx:591` |
| `Open source` | Opens a source link | `apps/form/src/features/onboarding/OnboardingFlow.tsx:770` |
| `Allow microphone` | Primary action in the permission state | `apps/form/src/features/onboarding/VoiceSheet.tsx:186` |
| `Type instead` | Closes the sheet and returns to typing | `apps/form/src/features/onboarding/VoiceSheet.tsx:187` |
| `Use this` | Applies the reviewed transcript | `apps/form/src/features/onboarding/VoiceSheet.tsx:200` |
| `Transcript` | Accessible label of the editable transcript | `apps/form/src/features/onboarding/VoiceSheet.tsx:154` |
| `Answer with your voice` | Microphone button label | `apps/form/src/features/shared/ui.tsx:184` |

## Shared components and consumers

- `StepFooter`, `TextAnswer`, `ChoiceRow`, `ChipChoice`, `ChipSet`, `Segmented`, `StepperField`, `Sheet`, `Notice`, `ToggleRow` from `shared/ui.tsx` ([shared components](shared-components.md)). `StepperField` and `TextAnswer` surface `FieldError` from `shared/inline.tsx`.
- `useAccessibilityPrefs` (Reduce Motion) drives the Ready animation; with Reduce Motion on, the tick and ring fade instead of drawing.
- Consumer of `OnboardingFlow`: only `FormAccountApp`. `VoiceSheet` is used only by `OnboardingFlow`; the headless voice-coaching modules are separate ([voice coaching](voice-coaching.md)).

## Source anchors

- `apps/form/src/features/onboarding/OnboardingFlow.tsx:41` OnboardingFlow: flow, stack and saves
- `apps/form/src/features/onboarding/OnboardingFlow.tsx:72` initial stack: resume entry
- `apps/form/src/features/onboarding/OnboardingFlow.tsx:348` screen switch: one case per screen
- `apps/form/src/features/onboarding/OnboardingFlow.tsx:694` Ready: first-plan result screen
- `apps/form/src/features/onboarding/OnboardingFlow.tsx:337` SourcesSheet: evidence sources
- `apps/form/src/features/onboarding/model.ts:4` OnboardingScreen: screen union
- `apps/form/src/features/onboarding/model.ts:19` resumeScreen: server step to screen
- `apps/form/src/features/onboarding/VoiceSheet.tsx:37` VoiceSheet: dictation states

## Gotchas

- The screen testID is built as `screen-onboarding-${screen}`; there is no `screen-onboarding` on its own. The drift check compares the screen names against the `OnboardingScreen` union.
- The question counter reads "Question n of 8" but the flow has 13 screens; interstitials and injury follow-ups share their question number.
- `a-goal-<i>` is zero-based (`a-goal-0`); journeys tap `a-goal-1`, the second goal.
- `a-reminders` also exists on Settings as a row. Same id, different file and role (toggle here, row there).
- A 401 anywhere in the flow calls `onUnauthenticated`, which signs the user out rather than showing a banner.
- Dictation copy states audio is not stored and "iPhone and iOS persistence remain unverified". Do not turn this into a claim.
- The mic buttons appear only for fields that pass `onMic`; the shared default id for a mic is `a-mic`.

## Evidence status

Nothing here was driven. The flow needs an authenticated account that has not finished onboarding, which the web export (no reachable API) cannot provide. The Maestro journey `01-account-first-plan` exercises these screens on a hosted simulator but was not run for this map. All entries `unverified`.
