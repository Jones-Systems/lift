// Independent entry point, never imported by index.ts or the app.
import { registerRootComponent } from 'expo';
import { File, Paths } from 'expo-file-system';
import { AppState, Platform } from 'react-native';
import { mediaDevices, RTCPeerConnection } from 'react-native-webrtc';
import { bindFormNativeModule } from '../../src/native/runtime';
import type { FormVoiceNative } from '../../src/voice-coaching/native/contracts';
import { createIOSLiveMedia } from '../../src/voice-coaching/realtime/ios-media';
import { openLivePeer } from '../../src/voice-coaching/realtime/live-peer';

type Native = NonNullable<Awaited<ReturnType<typeof createIOSLiveMedia>>>;
const checks: string[] = [];
const receipt = new File(Paths.document, 'local-voice-probe.json');
const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
function record(stage: string) {
  checks.push(stage);
  receipt.write(JSON.stringify({ checks, rn: Platform.constants.reactNativeVersion }));
}
async function until(check: () => boolean, label: string) {
  const deadline = performance.now() + 12000;
  while (!check()) {
    if (performance.now() > deadline) throw new Error(label);
    await wait(50);
  }
}

async function round(native: Native, generation: number, text: string) {
  const fence = { accountId: 'fixture', authSessionId: 'fixture-session', generation, accountEpoch: 1 };
  const abort = new AbortController();
  record('acquiring-' + generation);
  const lease = await native.acquire({ mode: 'realtime', fence, signal: abort.signal });
  let broken = false, started = false, pong = false;
  const subscription = native.subscribe(() => { broken = true; });
  const b = new RTCPeerConnection({ iceServers: [] });
  const other = await mediaDevices.getUserMedia({ audio: true, video: false });
  const second = other.getAudioTracks()[0];
  second.enabled = false;
  b.addTrack(second, other);
  b.addEventListener('track', ({ track }) => { if (track) track.enabled = false; });
  let events: ReturnType<typeof b.createDataChannel> | undefined;
  b.addEventListener('datachannel', ({ channel }) => {
    if (channel.label === 'oai-events') events = channel;
    else channel.addEventListener('message', ({ data }) => { if (data === 'ping') channel.send('pong'); });
  });
  record('opening-' + generation);
  const opened = native.open(fence);
  const { peer: a, microphone } = opened;
  const reply = a.createDataChannel('local-echo');
  reply.addEventListener('message', ({ data }) => { pong = data === 'pong'; });
  const link = openLivePeer({ ...native, open: () => opened }, fence, abort.signal,
    type => { started = type === 'session.started'; }, () => { broken = true; });
  try {
    record('negotiating-' + generation);
    await link.offer();
    await until(() => a.iceGatheringState === 'complete', 'offer-ice');
    await b.setRemoteDescription(a.localDescription!);
    await b.setLocalDescription(await b.createAnswer());
    await until(() => b.iceGatheringState === 'complete', 'answer-ice');
    await link.apply(b.localDescription!.sdp);
    await until(() => events?.readyState === 'open' && reply.readyState === 'open' &&
      a.connectionState === 'connected' && b.connectionState === 'connected', 'connect');
    events!.send(JSON.stringify({ type: 'session.started' }));
    reply.send('ping');
    await until(() => started && pong, 'channel');
    record('connected-duplex-' + generation);
    const remote = a.getReceivers()[0]?.track;
    if (!remote || remote.enabled) throw new Error('initial-gate');
    link.mute(false);
    if (!microphone.enabled || !remote.enabled) throw new Error('unmute');
    link.mute(true);
    if (microphone.enabled || remote.enabled) throw new Error('mute');
    link.mute(false);
    if (!microphone.enabled || !remote.enabled) throw new Error('resume');
    record('tracks-' + generation);
    // Keep the audio unit up, with all four tracks silenced, for the in-call speech check.
    microphone.enabled = false;
    native.muteOutput(fence, true);
    if (generation === 1) {
      record('speaking');
      await native.speakSafety(text);
      record('speech-finished');
    }
    if (broken || a.connectionState !== 'connected') throw new Error('interrupted');
    link.mute(true);
  } finally {
    link.close();
    b.close();
    other.release();
    subscription.remove();
    lease.stopCapture();
    lease.stopPlayback();
    await lease.deactivateAudio();
    await lease.release();
  }
  await until(() => a.connectionState === 'closed' && b.connectionState === 'closed', 'close');
  record('released-' + generation);
}

async function run(text: string) {
  await until(() => AppState.currentState === 'active', 'foreground');
  if (!(globalThis as { RN$Bridgeless?: boolean }).RN$Bridgeless) throw new Error('architecture');
  record('bridgeless');
  const audio = bindFormNativeModule<FormVoiceNative>('FormVoice').module;
  if (!audio || await audio.requestPermission() !== 'granted') throw new Error('permission');
  await until(() => AppState.currentState === 'active', 'permission-dismissal');
  const native = await createIOSLiveMedia();
  if (!native) throw new Error('binding');
  await round(native, 1, text);
  await round(native, 2, text);
  if (!(await audio.availability()).available) throw new Error('lease');
  record('passed');
}

export function probe(text: string) {
  registerRootComponent(() => null);
  record('started');
  void run(text).catch(error => {
    const reason = error instanceof Error ? error.message : '';
    record('failed-' + (/^[a-z-]{1,28}$/.test(reason) ? reason : 'native'));
  });
}
