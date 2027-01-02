import { createVoiceCaptureSession } from './pcm-capture.mjs';

const uncertain = "We couldn't confirm that recording. It won't be sent again. Record again or type instead.";
const blocked = "Microphone is blocked. Allow it in your browser’s site settings, or type instead.";
const empty = "Didn't catch that. Try again, or type it.";
const reload = 'Reload the page to use voice again.';

export function createCoachSpeech({
  capabilities, request, onState, onTranscript, onLevel, onReading, signal,
  page = globalThis.window, doc = globalThis.document, micOwner, account,
}) {
  const Recognition = page?.SpeechRecognition || page?.webkitSpeechRecognition;
  const mediaDevices = page?.navigator?.mediaDevices;
  const AudioContextCtor = page?.AudioContext || page?.webkitAudioContext;
  const server = Boolean(mediaDevices?.getUserMedia && AudioContextCtor && page.AudioWorkletNode &&
    ['configured_unverified', 'configured'].includes(capabilities?.transcription?.grok?.status));
  const synthesis = page?.speechSynthesis;
  let active, reading, failed = false;
  const insecure = page?.isSecureContext === false;
  const available = !insecure && Boolean(server || Recognition);
  const unavailableReason = insecure
    ? 'Microphone access requires a secure https:// connection. You can still type here.'
    : 'Voice isn’t available in this browser. You can type instead.';
  function silence() {
    if (reading) {
      reading = null;
      synthesis.cancel();
      onReading(false);
    }
  }
  function speak(text) {
    silence();
    if (signal.aborted || active || doc.hidden || !synthesis) return;
    const utterance = reading = new page.SpeechSynthesisUtterance(text);
    utterance.onend = utterance.onerror = () => {
      if (reading === utterance) { reading = null; onReading(false); }
    };
    onReading(true);
    synthesis.speak(utterance);
  }
  function finish(session, message = '') {
    if (session !== active) return;
    active = null;
    clearTimeout(session.timeout);
    try { session.recognition?.abort(); } catch { failed = true; }
    session.capture?.cancel();
    onState('idle', failed ? reload : message);
  }
  function interrupt() {
    silence();
    if (active) finish(active, active.uploading ? uncertain : 'Listening stopped. Your words are still here.');
  }
  for (const event of ['pagehide', 'popstate', 'hashchange', 'accountchange', 'logout', 'sessionexpired'])
    page?.addEventListener(event, interrupt, { signal });
  doc.addEventListener('visibilitychange', () => { if (doc.hidden) interrupt(); }, { signal });
  signal.addEventListener('abort', interrupt, { once: true });

  async function recorded(session, wav, reason) {
    if (signal.aborted) return;
    if (reason === 'cleanup') {
      failed = true;
      interrupt();
      if (!signal.aborted) onState('idle', reload);
      return;
    }
    if (active !== session || reason === 'error') return;
    if (!wav) return finish(session, reason === 'cancel' ? 'Listening stopped.' : empty);
    clearTimeout(session.timeout);
    session.uploading = true;
    onState('upload', 'Turning your words into text…');
    try {
      const result = await request('/v1/transcriptions', {
        method: 'POST', body: wav, headers: { 'Content-Type': 'audio/wav', 'Idempotency-Key': crypto.randomUUID() },
      });
      if (active !== session) return;
      if (result.status !== 'succeeded') return finish(session, uncertain);
      if (!result.text?.trim()) return finish(session, empty);
      onTranscript(result.text.trim());
      finish(session, 'Review your words before sending.');
    } catch { finish(session, uncertain); }
  }

  function recognize(session, track) {
    const recognition = session.recognition = new Recognition();
    recognition.continuous = session.handsFree;
    recognition.interimResults = true;
    recognition.onresult = event => {
      if (active !== session) return;
      const words = Array.from(event.results, result => result[0].transcript);
      onTranscript(words.join(' ').trim(), words);
      session.heard = true;
      clearTimeout(session.timeout);
      session.timeout = setTimeout(() => finish(session, 'Review your words before sending.'), 120000);
    };
    recognition.onerror = event => finish(session,
      ['not-allowed', 'service-not-allowed'].includes(event.error) ? blocked : empty);
    recognition.onend = () => finish(session, session.heard ? 'Review your words before sending.' : empty);
    if (track) recognition.start(track);
    else recognition.start();
    if (active !== session) return;
    session.timeout = setTimeout(() => finish(session, empty), 120000);
  }
  async function start(handsFree) {
    if (active || !available || signal.aborted || doc.hidden) return;
    if (failed) return onState('idle', reload);
    silence();
    const session = active = { handsFree };
    onState('asking', 'Your browser is asking to use the microphone.');
    try {
      let track;
      if (mediaDevices?.getUserMedia) {
        session.capture = createVoiceCaptureSession({
          page, doc, mediaDevices, micOwner, account, AudioContextCtor: page.AudioWorkletNode && AudioContextCtor,
          WorkletNode: page.AudioWorkletNode, monitorOnly: !server, signal,
          onLevel(peak) {
            if (active !== session) return;
            onLevel(peak);
            if (server && handsFree && peak > 0.035) {
              clearTimeout(session.timeout);
              session.timeout = setTimeout(() => session.capture.stop(), 2000);
            }
          },
          onStop: (wav, reason) => recorded(session, wav, reason),
        });
        track = await session.capture.start();
        if (active !== session) return;
      }
      if (!server) recognize(session, track);
      if (active === session) onState('listening', 'Listening');
    } catch (error) {
      finish(session, error.code === 'voice_microphone_busy' ? 'Voice is already in use. Stop it there first.' :
        error.code === 'voice_permission_denied' || error.name === 'NotAllowedError' ? blocked :
          'Microphone unavailable. You can type instead.');
    }
  }
  function stop() {
    if (!active || active.uploading) return;
    if (server) active.capture.stop();
    else finish(active, active.heard ? 'Review your words before sending.' : empty);
  }
  return { start, stop, interrupt, silence, speak, available, server, unavailableReason,
    playback: Boolean(synthesis && page.SpeechSynthesisUtterance) };
}
