<!-- Generated from surfaces.json by render.cjs. Edit surfaces.json, then run: node ui-map/render.cjs -->

# Voice answers and voice coaching

The only voice screen a person can reach is the answer sheet in onboarding. Spoken coaching has a panel ([Coach](coach.md)) that nothing wires up, and realtime coaching has no screen.

All screens: [screens.md](screens.md). About this map: [README](README.md).

## Dictation (via the onboarding voice sheet)

- Map id: `voice.dictation-entry`
- How you get there: Onboarding mic buttons
- Reachable: Shipped
- Source: [features/onboarding/VoiceSheet.tsx](../src/features/onboarding/VoiceSheet.tsx), [FormRuntime.tsx](../src/FormRuntime.tsx)
- States: see onboarding.voice-sheet
- Test ids: `a-voice-sheet`

## Voice answers explanation on Privacy & data

- Map id: `voice.status-line`
- How you get there: Settings > Privacy & data
- Reachable: Shipped
- Source: [settings/SettingsScreen.tsx](../src/settings/SettingsScreen.tsx)
- States: explanation text
- Test ids: `a-voice-status`

## Standard and realtime voice coaching engines

- Map id: `voice.standard-realtime`
- How you get there: none
- Reachable: Nobody can reach it
- Source: [voice-coaching/session-controller.ts](../src/voice-coaching/session-controller.ts), [voice-coaching/standard/index.ts](../src/voice-coaching/standard/index.ts), [voice-coaching/realtime/live.ts](../src/voice-coaching/realtime/live.ts)
- States: no screen of their own
- Note: The standard engine’s panel is `coach.spoken`, which nothing wires up. GPT-Live has no native binding or screen. Its host exposes time, control and safety state only when configured.
