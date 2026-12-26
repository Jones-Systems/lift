# Live voice binding (unmounted)

The host in `sharedVoice` is the only microphone entry point. Supply the existing
authenticated Form transport, a current foreground account scope and a qualified
native binding. Start with a fresh UUID and an abort signal. Subscribe to state
before connecting. Keep the safety text visible until the person dismisses it.
After local speech completes they can explicitly resume with a new question.
Destroy the host on navigation or account change. No screen is installed.

Live needs [Expo's default streaming fetch](https://docs.expo.dev/versions/v57.0.0/sdk/expo/#expofetch-api) for bounded replies. Leave `EXPO_PUBLIC_USE_RN_FETCH` unset.

## iOS binding (disabled)

After microphone permission, pass the result of `createIOSLiveMedia()` from
`ios-media.ts` as the live native driver only in an authorized iOS composition.
It uses [react-native-webrtc 155.0.2](https://github.com/react-native-webrtc/react-native-webrtc/releases/tag/155.0.2)
(MIT, unified plan) and the existing FormVoice lease and interruption observers.
The [plugin table](https://github.com/expo/config-plugins/tree/main/packages/react-native-webrtc)
stops at SDK 56 with 124.0.7. Test this pair on each Expo/RN upgrade.
The plugin keeps existing iOS permissions. Android autolinking is excluded.
There is no Android binding. No screen or background mode is added.

The app silences remote tracks for interruption. For safety and lost control it
also disables the microphone and shuts down WebRTC's audio unit. Route changes,
backgrounding and calls invalidate the lease. Local speech uses an independent
AVSpeechSynthesizer. A completion callback does not prove acoustic output.
Check speaker and Bluetooth routes, physical calls, echo, stale samples on
resume, noise, audio levels and warning audibility on a real phone before use.
Review the existing dictation-only microphone explanation before activation.

## Local simulator probe

Build the API and install locked app dependencies. Extract the exact-head
unsigned simulator artifact. From `apps/form`, run
`node tests/live-loopback/bundle.mjs INPUT.app NEW.app`. Only a fresh copy
of a simulator binary gets the separate JS entry and a different identifier.
Install that copy on a disposable simulator and launch
`org.example.form.voiceprobe`. Allow the test microphone prompt. Use a quiet
test environment. The two local peers have no ICE servers. Do not use personal
speech. The probe plays the shared fixed safety message aloud.

Inspect `Documents/local-voice-probe.json` for bridgeless mode, two complete
rounds of signaling, data and track checks, speech start and finish, lease
release and the final `passed` marker. A partial receipt is inconclusive.
No SDP, microphone samples or transcript are written. No runtime option
loads the probe from the shipping entry point.

See the [server guide](../../../../../services/api/live-voice.md) for the
control protocol, remaining risks, real-key checks and shutdown sequence.

## Supervision

The authenticated control request has a three-second deadline. Each response
also carries the latest input and output timeline positions seen by the server.
Allow ten seconds for a position observed on the data channel to reach the
server. Independently stop after 15 accumulated seconds of native remote speech
without an output transcript. Measure remote speech before the local mute.
These are conservative detection windows to qualify on hardware. Mic volume
alone never starts either timer. Without speech or delivered transcript events,
silence and a missing fragment can be indistinguishable.
