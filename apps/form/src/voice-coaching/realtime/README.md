# Live voice binding (unmounted)

The host in `sharedVoice` is the only microphone entry point. Supply the existing
authenticated Form transport, a current foreground account scope and a qualified
native binding. Start with a fresh UUID and an abort signal. Subscribe to state
before connecting. Keep the safety text visible until the person dismisses it.
After local speech completes they can explicitly resume with a new question.
Destroy the host on navigation or account change. No screen is installed.

## Native qualification still required

The candidate is [react-native-webrtc 155.0.2](https://github.com/react-native-webrtc/react-native-webrtc/releases/tag/155.0.2)
(MIT, maintained, unified plan, iOS and Android). The
[Expo plugin matrix](https://github.com/expo/config-plugins/tree/main/packages/react-native-webrtc)
stops at SDK 56 with WebRTC 124.0.7. A broad peer range does not prove support
for this app's Expo 57, React Native 0.86.3 and New Architecture. No native
dependency or permission changes ship here.

On both platforms verify native builds, microphone permission, route changes,
speaker and Bluetooth playback, physical interruptions and lock/background.
Bind the native peer factory and lease to the same audio session. Guarantee
synchronous local silence including queued samples, microphone disablement,
remote speech activity independent of mic noise, and interruption callbacks.
The separate on-device speech channel must read the exact server text, report
completion or failure, and survive WebRTC teardown. Measure whether old advice
can leak on resume and whether model speech precedes a safety match.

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
