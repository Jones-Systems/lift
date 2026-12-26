import { throwIfAborted } from '../../api/abort';
import type { VoiceFence } from '../contracts';

/** Bind to a native WebRTC implementation only after device qualification. */
export interface LiveTrack { enabled: boolean; stop(): void }
export interface LiveChannel {
  onmessage: ((event: { data: string }) => void) | null;
  onclose: (() => void) | null;
  onerror: (() => void) | null;
  close(): void;
}
export interface LiveConnection {
  connectionState: string;
  onconnectionstatechange: (() => void) | null;
  ontrack: ((event: { track: LiveTrack }) => void) | null;
  addTrack(track: LiveTrack): void;
  createDataChannel(label: string): LiveChannel;
  createOffer(): Promise<{ type: 'offer'; sdp: string }>;
  setLocalDescription(description: { type: 'offer'; sdp: string }): Promise<void>;
  setRemoteDescription(description: { type: 'answer'; sdp: string }): Promise<void>;
  close(): void;
}
export interface LiveMedia {
  /** The track belongs to the shared lease. The native output gate starts closed. */
  open(fence: VoiceFence): { connection: LiveConnection; microphone: LiveTrack };
  muteOutput(fence: VoiceFence, muted: boolean): void;
  clearPlayback(fence: VoiceFence): void;
  remoteSpeaking(fence: VoiceFence): boolean;
}

export function openLivePeer(media: LiveMedia, fence: VoiceFence, signal: AbortSignal,
  event: (type: string, endMs: number) => void, lost: () => void) {
  const { connection, microphone } = media.open(fence);
  let channel: LiveChannel | undefined;
  let muted = true, closed = false;
  const remote = new Set<LiveTrack>();
  function mute(value: boolean) {
    if (closed) return;
    if (value) media.muteOutput(fence, true);
    muted = value;
    microphone.enabled = !value;
    for (const track of remote) track.enabled = !value;
    if (value) media.clearPlayback(fence);
    else media.muteOutput(fence, false);
  }
  function close() {
    if (closed) return;
    closed = true;
    signal.removeEventListener('abort', abort);
    connection.ontrack = connection.onconnectionstatechange = null;
    if (channel) channel.onclose = channel.onerror = channel.onmessage = null;
    let failed = false;
    for (const step of [() => media.muteOutput(fence, true), () => { microphone.enabled = false; },
      ...[...remote].map(track => () => track.stop()), () => channel?.close(), () => connection.close()]) {
      try { step(); } catch { failed = true; }
    }
    if (failed) throw new Error('live_peer_cleanup_incomplete');
  }
  const abort = () => { try { mute(true); } catch { /* Close retries silence and reports failure. */ } };
  try {
    throwIfAborted(signal);
    signal.addEventListener('abort', abort, { once: true });
    mute(true);
    connection.ontrack = ({ track }) => {
      try { track.enabled = !closed && !muted; remote.add(track); } catch { lost(); }
    };
    connection.onconnectionstatechange = () => {
      if (['closed', 'failed', 'disconnected'].includes(connection.connectionState)) lost();
    };
    connection.addTrack(microphone);
    channel = connection.createDataChannel('oai-events');
    channel.onerror = channel.onclose = lost;
    channel.onmessage = ({ data }) => {
      try {
        const message = JSON.parse(data);
        switch (message.type) {
          case 'session.started':
          case 'session.closed': event(message.type, 0); break;
          case 'session.input_transcript.delta':
          case 'session.output_transcript.delta':
            if (!Number.isSafeInteger(message.end_ms) || message.end_ms < 0 || typeof message.delta !== 'string') return lost();
            event(message.type, message.end_ms);
            break;
          default: lost();
        }
      } catch { lost(); }
    };
    return {
      async offer() {
        const local = await connection.createOffer();
        throwIfAborted(signal);
        await connection.setLocalDescription(local);
        throwIfAborted(signal);
        return local.sdp;
      },
      async apply(sdp: string) {
        // Speech wakes inference from standby. Never play remote audio before session.started and server supervision.
        microphone.enabled = true;
        await connection.setRemoteDescription({ type: 'answer', sdp });
      },
      mute, close,
      speaking: () => media.remoteSpeaking(fence),
      stopPlayback() { if (!closed) media.muteOutput(fence, true); },
      clearPlayback() { if (!closed) media.clearPlayback(fence); },
      // Live is full duplex. User speech interrupts natively. There is no Realtime response.cancel here.
      cancelResponse() {},
    };
  } catch (error) { close(); throw error; }
}
