import { throwIfAborted } from '../../api/abort';
import { randomUUID } from 'expo-crypto';
import { AppState } from 'react-native';
import { mediaDevices, RTCPeerConnection, type MediaStream, type MediaStreamTrack } from 'react-native-webrtc';
import { bindFormNativeModule } from '../../native/runtime';
import type { VoiceFence } from '../contracts';
import type { FormVoiceNative } from '../native/contracts';
import { sameVoiceFence } from '../session-controller';
import type { LiveConfiguration } from './live';
import type { LiveChannel, LiveConnection } from './live-peer';

type Audio = FormVoiceNative & {
  openLiveLease(id: string, fence: VoiceFence): Promise<void>;
  setLiveAudio(id: string, enabled: boolean): void;
  speakSafety(text: string): Promise<void>;
};
type Lease = {
  id: string;
  fence: VoiceFence;
  stream: MediaStream;
  microphone: MediaStreamTrack;
  peer?: RTCPeerConnection;
  muted: boolean;
  lastSample?: number;
  lastSpeech?: number;
  timer?: ReturnType<typeof setInterval>;
};

function connect(lease: Lease, invalidate: () => void) {
  const pc = lease.peer = new RTCPeerConnection({ iceServers: [] });
  const connection: LiveConnection = {
    get connectionState() { return pc.connectionState; },
    onconnectionstatechange: null, ontrack: null,
    addTrack(track) {
      if (track !== lease.microphone) throw new Error('live_wrong_track');
      pc.addTrack(lease.microphone, lease.stream);
    },
    createDataChannel(label) {
      const channel = pc.createDataChannel(label);
      const port: LiveChannel = {
        onclose: null, onerror: null, onmessage: null,
        close() { channel.close(); },
      };
      channel.addEventListener('message', ({ data }) => {
        if (typeof data === 'string') port.onmessage?.({ data });
        else port.onerror?.();
      });
      channel.addEventListener('error', () => port.onerror?.());
      channel.addEventListener('close', () => port.onclose?.());
      return port;
    },
    createOffer: () => pc.createOffer(),
    setLocalDescription: offer => pc.setLocalDescription(offer),
    setRemoteDescription: answer => pc.setRemoteDescription(answer),
    close() {
      clearInterval(lease.timer);
      if (lease.peer === pc) delete lease.peer;
      pc.close();
    },
  };
  pc.addEventListener('connectionstatechange', () => connection.onconnectionstatechange?.());
  pc.addEventListener('track', ({ track }) => {
    if (!track || track.kind !== 'audio' || lease.peer !== pc) { track?.stop(); invalidate(); return; }
    track.enabled = !lease.muted;
    connection.ontrack?.({ track });
  });
  // Measure decoded inbound audio, never mic volume. Missing or stalled stats
  // cannot establish silence after an interruption.
  let pending = false, sampled = performance.now();
  lease.timer = setInterval(async () => {
    if (pc.connectionState !== 'connected') { sampled = performance.now(); return; }
    if (performance.now() - sampled > 5000) { invalidate(); return; }
    if (pending) return;
    pending = true;
    try {
      const reports: Map<string, Record<string, unknown>> = await pc.getStats();
      if (lease.peer !== pc) return;
      // Standby may have no inbound packets. A running receiver must expose levels.
      for (const stat of reports.values()) {
        if (stat.type !== 'inbound-rtp' || (stat.kind ?? stat.mediaType) !== 'audio' || !stat.packetsReceived) continue;
        if (typeof stat.audioLevel !== 'number' || !Number.isFinite(stat.audioLevel)) return invalidate();
        if (stat.audioLevel > 0.01) lease.lastSpeech = performance.now();
      }
      lease.lastSample = sampled = performance.now();
    } catch { if (lease.peer === pc) invalidate(); }
    finally { pending = false; }
  }, 200);
  return { connection, microphone: lease.microphone, peer: pc };
}

// Import only from an explicitly configured iOS composition. Permission is a
// foreground user action before admission. The adapter never requests it here.
export async function createIOSLiveMedia() {
  const audio = bindFormNativeModule<Audio>('FormVoice').module;
  if (!audio || !(await audio.availability()).available) return undefined;
  return binding(audio);
}

function binding(audio: Audio) {
  let active: Lease | undefined;
  const listeners = new Set<(reason: 'background' | 'interruption') => void>();
  const notify = (reason: 'background' | 'interruption') => { for (const listener of listeners) listener(reason); };
  const owned = (fence: VoiceFence) => {
    if (!active || !sameVoiceFence(active.fence, fence)) throw new Error('live_stale_lease');
    return active;
  };
  return {
    ready: () => AppState.currentState === 'active' && !active,
    subscribe(listener) {
      listeners.add(listener);
      const app = AppState.addEventListener('change', state => { if (state !== 'active') listener('background'); });
      const invalidated = audio.addListener('onInvalidated', event => {
        if (event.leaseId === active?.id) listener(event.reason === 'background' ? 'background' : 'interruption');
      });
      return { remove() { listeners.delete(listener); app.remove(); invalidated.remove(); } };
    },
    async acquire({ mode, fence, signal }) {
      throwIfAborted(signal);
      if (active || mode !== 'realtime') throw new Error('live_lease_busy');
      const id = randomUUID();
      await audio.openLiveLease(id, fence);
      let stream: MediaStream | undefined;
      try {
        throwIfAborted(signal);
        stream = await mediaDevices.getUserMedia({ audio: true, video: false });
        throwIfAborted(signal);
        const [microphone] = stream.getAudioTracks();
        if (!microphone) throw new Error('live_no_audio');
        microphone.enabled = false;
        const lease: Lease = active = { id, fence, stream, microphone, muted: true };
        return {
          fence,
          stopCapture() { microphone.enabled = false; },
          stopPlayback() { audio.setLiveAudio(id, false); },
          async deactivateAudio() { await audio.deactivateAudio(id); },
          async release() {
            clearInterval(lease.timer);
            lease.peer?.close();
            lease.stream.release();
            await audio.release(id);
            if (active === lease) active = undefined;
          },
        };
      } catch (error) {
        try { stream?.release(); } finally { await audio.release(id); }
        throw error;
      }
    },
    open(fence) {
      const lease = owned(fence);
      if (lease.peer) throw new Error('live_duplicate_peer');
      return connect(lease, () => { if (lease === active) notify('interruption'); });
    },
    muteOutput(fence, muted) {
      const lease = owned(fence);
      lease.muted = muted;
      for (const { track } of lease.peer?.getReceivers() ?? []) if (track) track.enabled = !muted;
      if (!muted) audio.setLiveAudio(lease.id, true);
    },
    clearPlayback(fence) {
      const lease = owned(fence);
      // Safety/control loss disables the mic too. Stop the entire WebRTC
      // audio unit. During ordinary barge-in leave capture running.
      if (!lease.microphone.enabled) audio.setLiveAudio(lease.id, false);
    },
    remoteSpeaking(fence) {
      const lease = owned(fence);
      const now = performance.now();
      return !lease.lastSample || now - lease.lastSample > 1000 ||
        (lease.lastSpeech !== undefined && now - lease.lastSpeech < 400);
    },
    speakSafety: (text: string) => audio.speakSafety(text),
  } satisfies LiveConfiguration['native'];
}
