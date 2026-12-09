# Voice coaching (standard, realtime and native drivers)

Area id: `voice-coaching`. Mounted in the shipped app: **no (dictation is reached only through the onboarding voice sheet)**. Evidence: **unverified (nothing renders)**.
Schema `lift-ui-surface-map/v0` (see [README](README.md)); overall completeness is `partial`.

## Purpose

The voice-coaching module is the controller layer for three voice modes: `dictation`, `standard` and `realtime`. It owns exclusive microphone leases, a fenced session controller, the standard turn consumer and wire codec, the realtime host and peer slot, and native drivers. At this revision **no coaching screen exists**: there is no Coach chat, no live-coaching surface and no voice settings screen. The only voice UI is the dictation sheet inside onboarding.

## Entry points

- Dictation: onboarding mic buttons open `a-voice-sheet` ([onboarding](onboarding.md)). This is the only user-visible voice path.
- Standard and realtime modes: no entry point. `FormRuntime` builds a shared voice host and passes it to the Activity boundary, which is itself unmounted ([activity, community and feature board](activity-community-board.md)).
- Settings **Privacy & data** shows the status line `a-voice-status`, "Voice answer availability hasn’t been verified on this iPhone." That text is the whole settings surface for voice.
- The Coach tab is a placeholder that says chat is unavailable ([today](today.md)).

## States and subviews

| State or subview | How it is reached | What is observable |
| --- | --- | --- |
| Dictation sheet states | Onboarding mic button. | checking, permission, listening, review, denied, unavailable, missed; documented in [onboarding](onboarding.md). |
| Voice status line | Settings > Privacy & data. | `a-voice-status` with the unverified-availability text. |
| Standard / realtime sessions | No entry point. | None. Controller states exist in code only. |

## Actions and observable outcomes

| Action | Control | Observable outcome |
| --- | --- | --- |
| Dictate an answer | Mic button on an onboarding field | Review text then **Use this**. |

## Stable selectors

| testID | What it identifies | Anchor |
| --- | --- | --- |
| `a-voice-status` | Voice availability status line in Privacy & data | `apps/form/src/settings/SettingsScreen.tsx:242` |
| `a-voice-sheet` | The dictation sheet (documented in the onboarding area) | `apps/form/src/features/onboarding/VoiceSheet.tsx:131` |

### Accessibility names

_None recorded beyond the visible text of each control._

## Shared components and consumers

- Contracts: `VoiceMode`, `VoiceFence`, `MicLease`, `TeardownReason` in `voice-coaching/contracts.ts`; `ExclusiveMicOwner` and `VoiceSessionController` in `session-controller.ts`.
- Standard host: `createStandardVoiceConsumer` (`standard/controller.ts`), wire codec and turn modules. Realtime: `realtime/host-controller.ts`, `realtime/peer-slot.ts`. Native drivers: `native/driver.ts`, `native/dictation-driver.ts`.
- Native modules (Swift): `apps/form/modules/form-voice` and `apps/form/modules/form-speech`. `FormRuntime` binds `FormSpeech` for dictation.
- Consumers: `FormRuntime` (shared voice host) and `OnboardingFlow` (dictation port through `SpeechPort`).

## Source anchors

- `apps/form/src/voice-coaching/contracts.ts:1` VoiceMode: dictation, standard, realtime
- `apps/form/src/voice-coaching/session-controller.ts:59` VoiceSessionController: fenced session control
- `apps/form/src/voice-coaching/standard/index.ts:1` createStandardVoiceConsumer: standard turn consumer
- `apps/form/src/voice-coaching/realtime/host-controller.ts:4` realtime host: realtime host controller
- `apps/form/src/native/speech.types.ts:3` SpeechPermission: granted, denied, restricted, undetermined, unknown
- `apps/form/src/FormRuntime.tsx:14` shared voice host: FormRuntime builds the host
- `apps/form/modules/form-voice/ios/FormVoiceModule.swift:12` FormVoice native module: iOS source
- `apps/form/modules/form-speech/ios/FormSpeechModule.swift:5` FormSpeech native module: iOS source

## Gotchas

- Do not write a journey or test against a "voice coaching" screen; none exists. The only voice screen is the dictation sheet.
- The Coach tab is not voice coaching. It is a placeholder status line.
- Source comments in this module reference design documents that live in a private repository. They are not linked here and cannot be followed from Lift.
- The dictation copy says audio is not stored and persistence is unverified; this map makes no stronger claim.

## Evidence status

Nothing renders for standard or realtime modes, so there is nothing to drive. Dictation is documented, but not driven, in [onboarding](onboarding.md). All entries `unverified` (or `n/a` for headless seams).
