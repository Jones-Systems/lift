// The live asset tree is rooted at /assets. Source tests use the original public module.
async function loadOwner() {
  return import.meta.url.startsWith('file:') ? import('../../../public/voice/mic-owner.mjs') :
    import('../voice/mic-owner.mjs');
}

const seconds = 60;
const byteLimit = 2 * 1024 * 1024;

export function encodeMonoPcm16Wav(samples, inputSampleRate, targetSampleRate = 16000) {
  if (!(samples instanceof Float32Array) || !samples.length ||
      ![inputSampleRate, targetSampleRate].every(rate => Number.isSafeInteger(rate) && rate > 0 && rate <= 0x7fffffff))
    throw new TypeError('Invalid PCM input');
  if (samples.length > seconds * inputSampleRate) throw new RangeError('Recording exceeds 60 seconds');
  const stride = inputSampleRate / targetSampleRate;
  const count = Math.ceil(samples.length * targetSampleRate / inputSampleRate);
  if (44 + count * 2 > byteLimit) throw new RangeError('Recording exceeds 2 MiB');
  const bytes = new Uint8Array(44 + count * 2);
  const view = new DataView(bytes.buffer);
  const label = (offset, value) => bytes.set(new TextEncoder().encode(value), offset);
  const u32 = (offset, value) => view.setUint32(offset, value, true);
  const u16 = (offset, value) => view.setUint16(offset, value, true);
  label(0, 'RIFF'); u32(4, bytes.length - 8); label(8, 'WAVE');
  label(12, 'fmt '); u32(16, 16); u16(20, 1); u16(22, 1);
  u32(24, targetSampleRate); u32(28, targetSampleRate * 2); u16(32, 2); u16(34, 16);
  label(36, 'data'); u32(40, count * 2);
  // Integrate over each output interval, including fractional edges at e.g. 44.1 kHz.
  for (let i = 0; i < count; i++) {
    const start = i * stride, end = Math.min(samples.length, (i + 1) * stride);
    let sum = 0;
    for (let j = Math.floor(start); j < end; j++)
      sum += samples[j] * (Math.min(end, j + 1) - Math.max(start, j));
    const sample = Math.max(-1, Math.min(1, sum / (end - start)));
    view.setInt16(44 + i * 2, Math.round(sample * (sample < 0 ? 32768 : 32767)), true);
  }
  return bytes;
}

// Load this same module in the audio thread, without inline workers or blob URLs.
if (typeof registerProcessor === 'function') {
  registerProcessor('form-coach', class extends AudioWorkletProcessor {
    process(inputs) {
      const channel = inputs[0]?.[0];
      if (channel) this.port.postMessage(channel);
      return true;
    }
  });
}

const owners = new WeakMap();
let generation = 0;
export function createVoiceCaptureSession({
  mediaDevices = globalThis.navigator?.mediaDevices, AudioContextCtor = globalThis.AudioContext,
  WorkletNode = globalThis.AudioWorkletNode, onLevel = () => {}, onStop = () => {},
  page = globalThis.window, doc = globalThis.document, signal, monitorOnly = false,
  micOwner, account = { accountId: 'coach', authSessionId: 'view', accountEpoch: 0 },
} = {}) {
  const controller = new AbortController();
  const fence = { accountId: account?.accountId ?? 'coach', authSessionId: account?.authSessionId ?? 'view',
    accountEpoch: account?.accountEpoch ?? 0, generation: ++generation };
  let lease, context, node, timer, samples, length = 0, ended = false, started = false;
  const cleanupFailed = () => onStop(null, 'cleanup');
  function finish(record, reason) {
    if (ended) return;
    ended = true;
    clearTimeout(timer);
    controller.abort(); // Synchronously stops all tracks, including revocation of pending grants.
    if (node) node.port.onmessage = null;
    const rate = context?.sampleRate;
    try { context?.close()?.catch(cleanupFailed); } catch { cleanupFailed(); }
    lease?.release(reason).catch(cleanupFailed);
    const audio = samples;
    samples = null;
    const wav = record && length ? encodeMonoPcm16Wav(audio.subarray(0, length), rate) : null;
    onStop(wav, reason);
    return wav;
  }
  const cancel = () => finish(false, 'cancel');
  const stop = () => finish(true, 'stop');
  async function start() {
    if (ended || started || signal?.aborted || doc?.hidden) throw new Error('voice_aborted');
    started = true;
    const options = { signal: controller.signal };
    for (const event of ['pagehide', 'popstate', 'hashchange', 'logout', 'accountchange', 'sessionexpired'])
      page?.addEventListener(event, cancel, options);
    doc?.addEventListener('visibilitychange', () => { if (doc.hidden) cancel(); }, options);
    signal?.addEventListener('abort', cancel, options);
    try {
      if (!micOwner) {
        const { createBrowserMicOwner } = await loadOwner();
        if (ended) return;
        if (!owners.has(mediaDevices)) owners.set(mediaDevices, createBrowserMicOwner({
          mediaDevices, secureContext: globalThis.isSecureContext !== false,
        }));
        micOwner = owners.get(mediaDevices);
      }
      lease = await micOwner.acquire({ fence, mode: 'dictation', signal: controller.signal });
      if (ended) { await lease.release('cancel'); return; }
      const stream = micOwner.streamFor(fence);
      const track = stream.getTracks().find(t => t.kind === 'audio');
      track.addEventListener?.('ended', cancel, options);
      if (monitorOnly && !AudioContextCtor) return track;
      context = new AudioContextCtor();
      await context.resume?.();
      if (ended) return;
      await context.audioWorklet.addModule(import.meta.url);
      if (ended) return;
      const rate = context.sampleRate;
      if (!monitorOnly) samples = new Float32Array(rate * seconds);
      node = new WorkletNode(context, 'form-coach', { channelCount: 1, channelCountMode: 'explicit' });
      node.onprocessorerror = cancel;
      node.port.onmessage = ({ data }) => {
        if (ended) return;
        let peak = 0;
        for (const value of data) peak = Math.max(peak, Math.abs(value));
        onLevel(peak);
        if (!samples) return;
        const chunk = data.subarray(0, samples.length - length);
        samples.set(chunk, length);
        length += chunk.length;
        if (length === samples.length) stop();
      };
      context.createMediaStreamSource(stream).connect(node);
      node.connect(context.destination); // Processor outputs silence.
      if (!monitorOnly) timer = setTimeout(stop, seconds * 1000);
      return track;
    } catch (error) {
      finish(false, 'error');
      throw error;
    }
  }
  return { start, stop, cancel, destroy: cancel };
}
