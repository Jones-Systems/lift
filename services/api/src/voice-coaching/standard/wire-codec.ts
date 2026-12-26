export type StandardWireLimits = Readonly<{
  maxAudioBytes: number;
  maxEnvelopeBytes: number;
  /** UTF-16 code units per reason, transcript or reply; no normalization. */
  maxTextCharacters: number;
}>;
export type StandardWireAudio = Readonly<{ audio: Uint8Array; mediaType: 'audio/wav' }>;
export type StandardWireResult = Readonly<{
  outcome: Readonly<{ kind: 'succeeded'; value: StandardWireAudio }>
    | Readonly<{ kind: 'not_dispatched' | 'rejected' | 'unknown'; reason: string }>;
  /** `delivered`: the answer was sent and is being charged, but the charge was not confirmed when it left. */
  accounting: 'not_reserved' | 'replay' | 'released' | 'settled' | 'not_consumed' | 'unknown' | 'unresolved' | 'delivered';
  review?: Readonly<{ transcript: string; reply?: string }>;
}>;
export class StandardWireError extends Error {
  readonly tag = 'standard_wire_error';
  constructor(readonly code: 'limits' | 'size' | 'shape' | 'version' | 'media' | 'base64' | 'json') {
    super(`standard_wire_${code}`);
    this.name = 'StandardWireError';
  }
}
const bad = (code: StandardWireError['code']): never => { throw new StandardWireError(code); };
const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const sextets = new Int8Array(128).fill(-1);
for (let i = 0; i < alphabet.length; i++) sextets[alphabet.charCodeAt(i)] = i;
const accounting = ['not_reserved', 'replay', 'released', 'settled', 'not_consumed', 'unknown', 'unresolved', 'delivered'];
const owns = (value: object, key: string): boolean => Object.prototype.hasOwnProperty.call(value, key);
function shape(value: unknown, required: string[], optional: string[] = []): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return bad('shape');
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) return bad('shape');
  if (Reflect.ownKeys(value).some(key => typeof key !== 'string' || ![...required, ...optional].includes(key))
    || required.some(key => !owns(value, key))) return bad('shape');
  for (const descriptor of Object.values(Object.getOwnPropertyDescriptors(value))) {
    if (!owns(descriptor, 'value') || !descriptor.enumerable) return bad('shape');
  }
  return value as Record<string, unknown>;
}
function text(value: unknown, maximum: number): string {
  if (typeof value !== 'string') return bad('shape');
  if (value.length > maximum) return bad('size');
  return value;
}
// Count UTF-8 and JSON escaping before allocation/stringify, including lone surrogates.
function jsonStringBytes(value: string): number {
  let bytes = 2;
  for (let i = 0; i < value.length; i++) {
    const c = value.charCodeAt(i);
    if (c === 34 || c === 92) bytes += 2;
    else if (c < 32) bytes += [8, 9, 10, 12, 13].includes(c) ? 2 : 6;
    else if (c < 128) bytes++;
    else if (c < 2048) bytes += 2;
    else if (c >= 0xd800 && c <= 0xdbff && i + 1 < value.length
      && value.charCodeAt(i + 1) >= 0xdc00 && value.charCodeAt(i + 1) <= 0xdfff) { bytes += 4; i++; }
    else bytes += c >= 0xd800 && c <= 0xdfff ? 6 : 3;
  }
  return bytes;
}
function jsonBytes(value: unknown): number {
  if (typeof value === 'string') return jsonStringBytes(value);
  if (typeof value === 'number') return String(value).length;
  const entries = Object.entries(value as Record<string, unknown>);
  return 2 + Math.max(0, entries.length - 1) + entries.reduce((sum, [key, item]) => sum + jsonStringBytes(key) + 1 + jsonBytes(item), 0);
}
function encode64(bytes: Uint8Array): string {
  return Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength).toString('base64');
}
function decode64(value: unknown, maximum: number): Uint8Array {
  if (typeof value !== 'string' || !value.length || value.length % 4 !== 0) return bad('base64');
  const padding = value.endsWith('==') ? 2 : value.endsWith('=') ? 1 : 0;
  const length = value.length / 4 * 3 - padding;
  if (length < 1 || length > maximum) return bad('size');
  const end = value.length - padding;
  // Buffer accepts whitespace, URL-safe characters and noncanonical padding.
  for (let i = 0; i < end; i++) {
    const code = value.charCodeAt(i);
    if (code >= sextets.length || sextets[code]! < 0) return bad('base64');
  }
  const last = sextets[value.charCodeAt(end - 1)]!;
  if ((padding === 2 && (last & 15) !== 0) || (padding === 1 && (last & 3) !== 0)) return bad('base64');
  const decoded = Buffer.from(value, 'base64');
  // Preserve an exact-sized Uint8Array even when Node used a shared pool for a small decode.
  return decoded.buffer.byteLength === length ? new Uint8Array(decoded.buffer) : new Uint8Array(decoded);
}

/** Version 1 is private in-memory JSON. Scope, session and authority never enter this envelope. */
export function createStandardWireCodec(configured: StandardWireLimits) {
  const limits = Object.freeze({ ...configured });
  for (const key of ['maxAudioBytes', 'maxEnvelopeBytes', 'maxTextCharacters'] as const) {
    if (!Number.isSafeInteger(limits[key]) || limits[key] <= 0 || limits[key] > 100_000_000) bad('limits');
  }
  function parse(wire: string, kind: 'request' | 'result'): Record<string, unknown> {
    if (typeof wire !== 'string') return bad('shape');
    if (wire.length > limits.maxEnvelopeBytes || Buffer.byteLength(wire, 'utf8') > limits.maxEnvelopeBytes) return bad('size');
    let value: unknown;
    try { value = JSON.parse(wire); } catch { return bad('json'); }
    const envelope = kind === 'request' ? shape(value, ['version', 'kind', 'audio'])
      : shape(value, ['version', 'kind', 'outcome', 'accounting'], ['review']);
    if (envelope.version !== 1) return bad('version');
    if (envelope.kind !== kind) return bad('shape');
    return envelope;
  }
  function prepareAudio(value: unknown) {
    const audio = shape(value, ['audio', 'mediaType']);
    if (audio.mediaType !== 'audio/wav') return bad('media');
    if (!(audio.audio instanceof Uint8Array)) return bad('shape');
    const payloadBytes = 4 * Math.ceil(audio.audio.byteLength / 3);
    if (!audio.audio.byteLength || audio.audio.byteLength > limits.maxAudioBytes || payloadBytes > limits.maxEnvelopeBytes) return bad('size');
    return { bytes: audio.audio, payloadBytes, wire: { mediaType: 'audio/wav' as const, base64: '' } };
  }
  function checkedEnvelope(envelope: object, audio?: ReturnType<typeof prepareAudio>) {
    // The empty base64 field includes its quotes. Padded base64 adds only unescaped ASCII.
    if (jsonBytes(envelope) + (audio?.payloadBytes ?? 0) > limits.maxEnvelopeBytes) return bad('size');
    return { envelope, audio };
  }
  function serialize({ envelope, audio }: ReturnType<typeof checkedEnvelope>): string {
    if (audio) audio.wire.base64 = encode64(audio.bytes);
    return JSON.stringify(envelope);
  }
  function decodedAudio(value: unknown): StandardWireAudio {
    const audio = shape(value, ['mediaType', 'base64']);
    if (audio.mediaType !== 'audio/wav') return bad('media');
    return Object.freeze({ mediaType: 'audio/wav', audio: decode64(audio.base64, limits.maxAudioBytes) });
  }
  function review(value: unknown): NonNullable<StandardWireResult['review']> {
    const item = shape(value, ['transcript'], ['reply']);
    return Object.freeze({ transcript: text(item.transcript, limits.maxTextCharacters),
      ...(owns(item, 'reply') ? { reply: text(item.reply, limits.maxTextCharacters) } : {}) });
  }
  function prepareResult(value: StandardWireResult) {
    const result = shape(value, ['outcome', 'accounting'], ['review']);
    if (typeof result.accounting !== 'string' || !accounting.includes(result.accounting)) return bad('shape');
    const outcome = shape(result.outcome, ['kind'], ['value', 'reason']);
    let audio: ReturnType<typeof prepareAudio> | undefined;
    let encoded;
    if (outcome.kind === 'succeeded') {
      shape(outcome, ['kind', 'value']);
      audio = prepareAudio(outcome.value);
      encoded = { kind: 'succeeded', value: audio.wire };
    } else {
      shape(outcome, ['kind', 'reason']);
      if (!['not_dispatched', 'rejected', 'unknown'].includes(outcome.kind as string)) return bad('shape');
      encoded = { kind: outcome.kind, reason: text(outcome.reason, limits.maxTextCharacters) };
    }
    return checkedEnvelope({ version: 1, kind: 'result', outcome: encoded, accounting: result.accounting,
      ...(owns(result, 'review') ? { review: review(result.review) } : {}) }, audio);
  }
  return Object.freeze({
    limits,
    encodeRequest(audio: StandardWireAudio): string {
      const prepared = prepareAudio(audio);
      return serialize(checkedEnvelope({ version: 1, kind: 'request', audio: prepared.wire }, prepared));
    },
    decodeRequest(wire: string): StandardWireAudio { return decodedAudio(parse(wire, 'request').audio); },
    canDeliver(value: StandardWireResult): boolean {
      try { prepareResult(value); return true; }
      catch (error) {
        if (error instanceof StandardWireError) return false;
        throw error;
      }
    },
    encodeResult(value: StandardWireResult): string { return serialize(prepareResult(value)); },
    decodeResult(wire: string): StandardWireResult {
      const result = parse(wire, 'result');
      if (typeof result.accounting !== 'string' || !accounting.includes(result.accounting)) return bad('shape');
      const outcome = shape(result.outcome, ['kind'], ['value', 'reason']);
      let decoded: StandardWireResult['outcome'];
      if (outcome.kind === 'succeeded') {
        shape(outcome, ['kind', 'value']);
        decoded = { kind: 'succeeded', value: decodedAudio(outcome.value) };
      } else {
        shape(outcome, ['kind', 'reason']);
        if (outcome.kind !== 'not_dispatched' && outcome.kind !== 'rejected' && outcome.kind !== 'unknown') return bad('shape');
        decoded = { kind: outcome.kind, reason: text(outcome.reason, limits.maxTextCharacters) };
      }
      return Object.freeze({ outcome: Object.freeze(decoded), accounting: result.accounting as StandardWireResult['accounting'],
        ...(owns(result, 'review') ? { review: review(result.review) } : {}) });
    },
  });
}
export type StandardWireCodec = ReturnType<typeof createStandardWireCodec>;
