import test from 'node:test';
import assert from 'node:assert/strict';
import { createVoiceCaptureSession, encodeMonoPcm16Wav } from '../../live/browser/coach/pcm-capture.mjs';

test('48 kHz mono downmix averages sample intervals, clamps and writes exact little-endian RIFF', () => {
  const bytes = encodeMonoPcm16Wav(Float32Array.of(-2,-2,-2, 1,0,-1, 2,2,2), 48000);
  const view = new DataView(bytes.buffer);
  assert.equal(bytes.length, 50);
  for (const [offset, text] of [[0, 'RIFF'], [8, 'WAVE'], [12, 'fmt '], [36, 'data']])
    assert.equal(new TextDecoder().decode(bytes.slice(offset, offset + 4)), text);
  assert.deepEqual([4,16,24,28,40].map(i => view.getUint32(i, true)), [42,16,16000,32000,6]);
  assert.deepEqual([20,22,32,34].map(i => view.getUint16(i, true)), [1,1,2,16]);
  assert.deepEqual([44,46,48].map(i => view.getInt16(i, true)), [-32768,0,32767]);
  assert.equal(encodeMonoPcm16Wav(new Float32Array(44100), 44100).length, 32044);
});
test('limits include header, allow exactly 60 seconds and reject excessive duration before resampling', () => {
  assert.equal(encodeMonoPcm16Wav(new Float32Array(960000), 16000).length, 1920044);
  assert.throws(() => encodeMonoPcm16Wav(new Float32Array(960001), 16000), /60 seconds/);
  assert.throws(() => encodeMonoPcm16Wav(new Float32Array(524288), 16000, 32000), /2 MiB/);
  assert.throws(() => encodeMonoPcm16Wav(new Float32Array(1), 0), TypeError);
});

function fixture() {
  const doc = new EventTarget(), page = new EventTarget();
  const stops = [0, 0], recordings = [];
  let closed = 0, port;
  const stream = { getTracks: () => stops.map((_, i) => ({ kind: 'audio', stop() { stops[i]++; } })) };
  const mediaDevices = { getUserMedia: async () => stream };
  class Context {
    sampleRate = 48000;
    audioWorklet = { addModule: async () => {} };
    createMediaStreamSource() { return { connect() {} }; }
    async close() { closed++; }
  }
  class WorkletNode {
    port = port = {};
    connect() {}
  }
  const session = () => createVoiceCaptureSession({ page, doc, mediaDevices, AudioContextCtor: Context,
    WorkletNode, onStop: wav => recordings.push(wav) });
  return { doc, page, mediaDevices, stream, session, recordings,
    feed: () => port.onmessage({ data: Float32Array.of(1,1,1) }),
    verify() { assert.deepEqual(stops, [1, 1]); assert.equal(closed, 1); } };
}
for (const event of ['stop','cancel','visibilitychange','pagehide','popstate','logout','accountchange','sessionexpired']) {
  test(event + ' stops every track and closes the audio context immediately and exactly once', async () => {
    const f = fixture(), capture = f.session();
    await capture.start();
    f.feed();
    if (event === 'stop' || event === 'cancel') capture[event]();
    else if (event === 'visibilitychange') { f.doc.hidden = true; f.doc.dispatchEvent(new Event(event)); }
    else f.page.dispatchEvent(new Event(event));
    capture.destroy();
    f.verify();
    assert.equal(f.recordings.length, 1);
    assert.equal(f.recordings[0]?.length, event === 'stop' ? 46 : undefined);
  });
}
test('exclusive lease rejects racing capture and revokes a late permission grant', async () => {
  const f = fixture(), session = f.session();
  let resolve, stopped = 0;
  f.mediaDevices.getUserMedia = () => new Promise(done => { resolve = done; });
  const pending = session.start();
  await assert.rejects(f.session().start(), /voice_microphone_busy/);
  session.cancel();
  resolve({ getTracks: () => [{ kind: 'audio', stop() { stopped++; } }] });
  await pending;
  assert.equal(stopped, 1);
});
