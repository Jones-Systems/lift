# Body assessment (manual, session-only)

Area id: `body`. Mounted in the shipped app: **yes (the default Body renderer)**. Evidence: **unverified**.
Schema `lift-ui-surface-map/v0` (see [README](README.md)); overall completeness is `partial`.

## Purpose

`BodyFlow` is a self-contained, memory-only flow for entering manual body measurements. Nothing is saved or uploaded; entries are cleared when the user leaves, when the account changes and when the app reaches the background. Camera capture, automatic estimates, anatomical assessment and any retained storage are shown as unavailable with a reason; the capability module states that none can be raised by a flag or app mode.

## Entry points

- Today row **Body assessment** (`a-entry-body`): shell route `body`, flow starts on `overview`.
- Settings and Account row **Body assessment** (`a-row-body-assessment`): same route. Privacy & data (Settings) lists the body capability rows (`a-body-<row>`).
- The `FormRuntime` default renderer mounts `BodyFlow` whenever the caller passes no `renderBody`; the shipped app passes none.
- E2E: journey `07-body-session-only` (helpers `body-setup`, `body-measurement`; see the README).
- Flow entry value `choices` (jump straight to the privacy page) exists in the model, but the shell does not pass it, so the shipped app always starts on `overview`.

## States and subviews

| State or subview | How it is reached | What is observable |
| --- | --- | --- |
| overview | Entry, or Back from purpose or limits. | `body-overview`: what is available (manual session, checklist), what is not (camera, estimates, anatomical assessment, retained measurements), and **Continue** (`body-continue`) or **Not now**. |
| purpose | Continue from overview. | `body-purpose`: an explicit "session only" choice (`body-session-only`); **Continue** (`body-purpose-continue`) is disabled until chosen. Unavailable options show `body-choice-<id>` rows. |
| protocol | Continue from purpose. | `body-protocol`: front or side view (`body-view`), a checklist (`body-check-<id>`, multi-select) and **Enter** (`body-protocol-enter`). |
| measure | Enter from protocol. | `body-measure`: pick a construct (`body-construct-<id>`), side (`body-side-<side>`), value (`body-value`), unit cm or mm (`body-unit`), measured by (`body-by-<by>`), tool (`body-tool-<tool>`); **Add** or **Save** (`body-measure-commit`); **Remove** (`body-remove`); added rows (`body-added-<id>`). |
| measure: draft error | Commit with an invalid draft. | Error notice `body-draft-error` listing the problems. |
| results | Back from measure with entries, or commit. | `body-results`: measurement rows (`body-result-<id>`), derived ratios (`body-ratio-<id>`), the ephemeral notice (`body-ephemeral`) and **Done** (`body-done`). |
| choices | Privacy choices page. | `body-choices`: capability rows `body-privacy-<id>`, all unavailable. |
| limits | Limits action on overview. | `body-limits-page`: what the flow cannot do. |
| covered | The app is not in front (inactive). | `body-covered` cover with the text "Hidden while Form isn’t in front."; values are not rendered. |
| cleared notice | The app went to the background while entries or processing were held. | `body-cleared` info notice, "Form cleared your entries from these screens when it went to the background." |
| Account changed | The account id changes mid-flow. | Renders an empty cover until the session resets; nothing from the previous account is shown. |
| Basic vs Advanced | App mode. | Advanced shows each capability's status label next to its row; Basic shows plain "Not available". |

## Actions and observable outcomes

| Action | Control | Observable outcome |
| --- | --- | --- |
| Continue / Not now | `body-continue` and the secondary footer | Continue goes to purpose; Not now closes and clears. |
| Choose session only | `body-session-only` | Marks the explicit choice that enables Continue. |
| Enter measuring | `body-protocol-enter` | Navigates to measure. |
| Add or save a measurement | `body-measure-commit` | Commits the draft; results can then be opened. |
| Remove a measurement | `body-remove` | Deletes the draft measurement being edited. |
| Done | `body-done` | Clears the session and closes (reason `done`). |
| Close | `body-close` (overview only, right side of the nav) | Clears and closes. |
| Back | `a-back` ("Back to ..." names per route), or the hardware back button | Follows `previousRoute`: overview closes, purpose and limits return to overview, protocol to purpose, measure to results or protocol, results to measure. |

## Stable selectors

Body pages use `body-*` ids rather than the `a-*` and `screen-*` convention used elsewhere. `*` marks a dynamic suffix.

| testID | What it identifies | Anchor |
| --- | --- | --- |
| `body-covered` | Inactive cover | `apps/form/src/body/BodyFlow.tsx:92` |
| `body-close` | Close control (overview nav) | `apps/form/src/body/BodyFlow.tsx:98` |
| `body-cleared` | Cleared-on-background notice | `apps/form/src/body/BodyFlow.tsx:101` |
| `body-title` | Page title (every page) | `apps/form/src/body/BodyFlow.tsx:129` |
| `body-overview` | Overview page root | `apps/form/src/body/BodyFlow.tsx:148` |
| `body-continue` | Overview continue | `apps/form/src/body/BodyFlow.tsx:149` |
| `body-unavailable-*` | Unavailable capability rows on overview; suffix is the capability id | `apps/form/src/body/BodyFlow.tsx:162` |
| `body-limits` | Open the limits page | `apps/form/src/body/BodyFlow.tsx:168` |
| `body-choice-*` | Unavailable choices on purpose; suffix is the capability id | `apps/form/src/body/BodyFlow.tsx:180` |
| `body-purpose` | Purpose page root | `apps/form/src/body/BodyFlow.tsx:188` |
| `body-purpose-continue` | Purpose continue | `apps/form/src/body/BodyFlow.tsx:189` |
| `body-session-only` | Session-only choice | `apps/form/src/body/BodyFlow.tsx:195` |
| `body-protocol` | Protocol page root | `apps/form/src/body/BodyFlow.tsx:217` |
| `body-protocol-enter` | Enter measuring | `apps/form/src/body/BodyFlow.tsx:218` |
| `body-view` | Front or side view segmented control | `apps/form/src/body/BodyFlow.tsx:223` |
| `body-check-*` | Checklist items; suffix is the item id | `apps/form/src/body/BodyFlow.tsx:227` |
| `body-measure` | Measure page root | `apps/form/src/body/BodyFlow.tsx:251` |
| `body-measure-commit` | Add or save the draft | `apps/form/src/body/BodyFlow.tsx:252` |
| `body-draft-error` | Draft validation errors | `apps/form/src/body/BodyFlow.tsx:259` |
| `body-construct-*` | Construct choices; suffix is the construct id | `apps/form/src/body/BodyFlow.tsx:273` |
| `body-side-*` | Side chips; suffix is the side | `apps/form/src/body/BodyFlow.tsx:284` |
| `body-value` | Value field wrapper | `apps/form/src/body/BodyFlow.tsx:291` |
| `body-value-input` | Value text input (derived from `body-value`) | `apps/form/src/body/BodyFlow.tsx:291` |
| `body-unit` | Unit segmented control (cm or mm) | `apps/form/src/body/BodyFlow.tsx:294` |
| `body-by-*` | Measured-by chips; suffix is the method | `apps/form/src/body/BodyFlow.tsx:301` |
| `body-tool-*` | Instrument chips; suffix is the tool | `apps/form/src/body/BodyFlow.tsx:310` |
| `body-remove` | Remove the draft measurement | `apps/form/src/body/BodyFlow.tsx:317` |
| `body-added-*` | Already-added rows; suffix is the measurement id | `apps/form/src/body/BodyFlow.tsx:324` |
| `body-results` | Results page root | `apps/form/src/body/BodyFlow.tsx:345` |
| `body-done` | Finish and clear | `apps/form/src/body/BodyFlow.tsx:346` |
| `body-result-*` | Measurement rows on results | `apps/form/src/body/BodyFlow.tsx:352` |
| `body-ratio-*` | Derived ratio rows on results | `apps/form/src/body/BodyFlow.tsx:369` |
| `body-ephemeral` | Not-saved notice | `apps/form/src/body/BodyFlow.tsx:374` |
| `body-choices` | Choices page root | `apps/form/src/body/BodyFlow.tsx:388` |
| `body-privacy-*` | Privacy capability rows; suffix is the capability id | `apps/form/src/body/BodyFlow.tsx:394` |
| `body-limits-page` | Limits page root | `apps/form/src/body/BodyFlow.tsx:411` |
| `a-entry-body` | Today entry row | `apps/form/src/features/training/TrainingSlot.tsx:301` |
| `a-row-body-assessment` | Settings row (only when the host supplies the Body opener) | `apps/form/src/settings/SettingsScreen.tsx:164` |
| `a-body-*` | Privacy & data body capability rows; suffix is the row id | `apps/form/src/settings/SettingsScreen.tsx:249` |
| `a-body-status` | Status line when the body summary is not ready | `apps/form/src/settings/SettingsScreen.tsx:255` |
| `a-row-body-assessment` | Account row (only when the shell has a Body renderer) | `apps/form/src/features/account/AccountScreens.tsx:77` |
| `a-back` | Back control | `apps/form/src/features/shared/ui.tsx:52` |

### Accessibility names

| Accessible name or label | Control | Anchor |
| --- | --- | --- |
| `Back to ` | Back control; the label names the previous route | `apps/form/src/features/shared/ui.tsx:45` |

## Shared components and consumers

- `Screen`, `Nav`, `StepFooter`, `AccountRow`, `RowGroup`, `ChoiceRow`, `ChipChoice`, `Segmented`, `TextAnswer`, `Notice`, `PlainAction`, `Title`, `Subtitle`, `Eyebrow` from `shared/ui.tsx` ([shared components](shared-components.md)).
- Pure model modules `body/session.ts` (reducer, routes) and `body/capabilities.ts` (capability table) have no React imports and are tested without a renderer.
- Consumers: `FormRuntime` (default Body renderer) wired through route `body` of the shell; row entries come from [today](today.md) and [settings and account](settings-account.md).

## Source anchors

- `apps/form/src/body/BodyFlow.tsx:45` BodyFlow: flow, background clearing, back handler
- `apps/form/src/body/BodyFlow.tsx:106` route switch: one page per route
- `apps/form/src/body/session.ts:217` BodyRoute: seven routes
- `apps/form/src/body/session.ts:333` previousRoute: back rules
- `apps/form/src/body/capabilities.ts:33` BODY_CAPABILITIES: what is and is not available
- `apps/form/src/FormRuntime.tsx:199` default Body renderer: used when no renderBody is passed
- `apps/form/src/features/training/TrainingSlot.tsx:301` Body entry row: Today entry

## Gotchas

- Only `manualSession` is usable and it is `implemented_unverified`. Camera, estimates and anatomical assessment are `unsupported`; retained measurements and photos are `unconfigured`. The module states no runtime flag can raise these.
- Entries are cleared on Done, Close, Back out of overview, account change and background. A test that backgrounds the app must expect `body-cleared`, not the previous values.
- While the app is inactive the page content is replaced by `body-covered`; a screenshot taken then shows the cover, not the page.
- The privacy copy is scoped to these screens: no save or upload from here. Native and OS persistence are not claimed.
- Page roots are `body-overview`, `body-purpose`, ... not `screen-*`. The drift check lists them as selectors, not as screen ids.
- The hardware back button on Android is bound to the flow's `back`.

## Evidence status

Not driven. Journey `07-body-session-only` exercises the flow on a hosted simulator but was not run here. All entries `unverified`.
