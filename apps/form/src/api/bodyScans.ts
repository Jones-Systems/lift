// Account-scoped derived Body Scan results. Only derived ratios, ranges, lengths with the height that scaled
// them, confidence, a capture summary and the consent time cross this boundary. Photos, landmarks and device identifiers never do.
import {
  BODY_SCAN_METHOD, BODY_SCAN_SCHEMA, SCAN_LENGTH_LIMITS, SCAN_LENGTHS_METHOD, SCAN_RATIO_IDS, savedBodyProportions,
  type BodyScanSaveInput, type SavedBodyProportions, type SavedBodyScan, type SavedLength, type SavedLengths, type SavedRange,
  type ScanLengthId,
} from '../body/scan/proportions';
import { replyFields } from './replyFields';
import { ApiError } from './transport';

export type BodyScanRequest = (path: string, method?: string, body?: unknown, key?: string) => Promise<unknown>;
export interface BodyScanStore {
  latest(): Promise<SavedBodyScan | null>;
  list(): Promise<readonly SavedBodyScan[]>;
  save(input: BodyScanSaveInput, key: string): Promise<SavedBodyScan>;
  remove(id: string, key: string): Promise<void>;
  /** Normalized proportions from the latest saved scan, for programmatic form critique. */
  latestProportions(): Promise<SavedBodyProportions | null>;
}

const invalid = () => new ApiError(502, 'invalid_response', 'The saved Body Scan could not be read.');
type Asked = Readonly<Record<string, unknown>>;
function fields(value: unknown, required: readonly string[], asked?: Asked, optional?: readonly string[]): Record<string, unknown> {
  const row = replyFields(value, required, { asked, optional });
  if (!row) throw invalid();
  return row;
}
const ratio = (value: unknown): number => {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0 || value >= 5) throw invalid();
  return value;
};
const score = (value: unknown): number => {
  if (typeof value !== 'number' || !(value >= 0 && value <= 1)) throw invalid();
  return value;
};
const instant = (value: unknown): string => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T/.test(value) || !Number.isFinite(Date.parse(value))) throw invalid();
  return value;
};
function range(value: unknown): SavedRange {
  const row = fields(value, ['value', 'low', 'high']);
  const result = { value: ratio(row.value), low: ratio(row.low), high: ratio(row.high) };
  if (!(result.low <= result.value && result.value <= result.high)) throw invalid();
  return Object.freeze(result);
}

const within = (value: unknown, min: number, max: number, whole = false): number => {
  if (typeof value !== 'number' || !(value >= min && value <= max) || (whole && !Number.isSafeInteger(value))) throw invalid();
  return value;
};
const LENGTH_IDS = Object.keys(SCAN_LENGTH_LIMITS) as ScanLengthId[];
function lengths(value: unknown): SavedLengths {
  const row = fields(value, ['method', 'heightCm', 'rounds', 'shotsPerView', 'depth', 'correction'], undefined, LENGTH_IDS);
  const correction = fields(row.correction, ['version', 'testedOn']);
  const found = LENGTH_IDS.filter(id => row[id] !== undefined).map((id): [ScanLengthId, SavedLength] => {
    const length = fields(row[id], ['cm', 'errorCm']), errorCm = within(length.errorCm, 0, 10), [min, max] = SCAN_LENGTH_LIMITS[id];
    if (errorCm === 0) throw invalid();
    return [id, Object.freeze({ cm: within(length.cm, min, max), errorCm })];
  });
  if (!found.length || row.method !== SCAN_LENGTHS_METHOD || (row.depth !== 'none' && row.depth !== 'lidar')
    || typeof correction.version !== 'string' || !/^[A-Za-z0-9._-]{1,32}$/.test(correction.version)
    || (correction.testedOn !== 'public_data' && correction.testedOn !== 'people_with_iphones')) throw invalid();
  return Object.freeze({
    method: SCAN_LENGTHS_METHOD, heightCm: within(row.heightCm, 50, 260), ...Object.fromEntries(found),
    rounds: within(row.rounds, 1, 3, true), shotsPerView: within(row.shotsPerView, 1, 60, true), depth: row.depth,
    correction: Object.freeze({ version: correction.version, testedOn: correction.testedOn }),
  });
}

export function decodeSavedBodyScan(value: unknown, asked?: Asked): SavedBodyScan {
  const row = fields(value, ['id', 'createdAt', 'schema', 'method', 'confidence', 'minimumConfidence', 'disagreement',
    'ranges', 'femurToTibiaRatio', 'capture', 'consentedAt'], asked, ['lengths']);
  if (typeof row.id !== 'string' || !/^[A-Za-z0-9-]{1,64}$/.test(row.id) || row.schema !== BODY_SCAN_SCHEMA
    || row.method !== BODY_SCAN_METHOD || (row.confidence !== 'medium' && row.confidence !== 'high')) throw invalid();
  const ranges = fields(row.ranges, SCAN_RATIO_IDS);
  const capture = fields(row.capture, ['motion', 'maxTiltDeg', 'shortEdgePx', 'lensType', 'zoomFactor', 'visionRevision']);
  if ((capture.motion === 'measured' ? typeof capture.maxTiltDeg !== 'number' || !(capture.maxTiltDeg >= 0 && capture.maxTiltDeg <= 3)
    : capture.motion !== 'unavailable' || capture.maxTiltDeg !== null)
    || !Number.isSafeInteger(capture.shortEdgePx) || (capture.shortEdgePx as number) < 720
    || capture.lensType !== 'rear_wide' || capture.zoomFactor !== 1
    || !Number.isSafeInteger(capture.visionRevision) || (capture.visionRevision as number) < 1) throw invalid();
  const disagreement = score(row.disagreement);
  if (disagreement > 0.1) throw invalid();
  return Object.freeze({
    id: row.id, createdAt: instant(row.createdAt), schema: BODY_SCAN_SCHEMA, method: BODY_SCAN_METHOD,
    confidence: row.confidence, minimumConfidence: score(row.minimumConfidence), disagreement,
    ranges: Object.freeze(Object.fromEntries(SCAN_RATIO_IDS.map(id => [id, range(ranges[id])]))) as SavedBodyScan['ranges'],
    femurToTibiaRatio: ratio(row.femurToTibiaRatio),
    ...(row.lengths === undefined ? {} : { lengths: lengths(row.lengths) }),
    capture: Object.freeze({ motion: capture.motion as 'measured' | 'unavailable', maxTiltDeg: capture.maxTiltDeg as number | null,
      shortEdgePx: capture.shortEdgePx as number, lensType: 'rear_wide', zoomFactor: 1,
      visionRevision: capture.visionRevision as number }),
    consentedAt: instant(row.consentedAt),
  });
}

const scanId = (id: string) => {
  if (typeof id !== 'string' || !/^[A-Za-z0-9-]{1,64}$/.test(id)) throw new ApiError(422, 'body_scan_invalid_input', 'Choose a saved scan.');
  return encodeURIComponent(id);
};

/**
 * Every response is checked against the original account session before it is returned, so a late result from
 * a previous sign-in can never surface in the current one.
 */
export function createBodyScanStore(request: BodyScanRequest, isCurrent: () => boolean, accountId: string): BodyScanStore {
  const changed = (write: boolean) => new ApiError(409, 'session_changed',
    'The account session changed. Check the original account before repeating a change.', false, write);
  const call = async (path: string, method = 'GET', body?: unknown, key?: string): Promise<unknown> => {
    if (!isCurrent()) throw changed(false);
    const result = await request(path, method, body, key);
    if (!isCurrent()) throw changed(method !== 'GET');
    return result;
  };
  // No reply about a saved scan says it was deleted.
  const asked = { accountId, deleted: false }, decode = (value: unknown) => decodeSavedBodyScan(value, asked);
  const store: BodyScanStore = {
    async latest() {
      const row = fields(await call('/v1/body/scans/latest'), ['scan'], asked);
      return row.scan === null ? null : decode(row.scan);
    },
    async list() {
      const row = fields(await call('/v1/body/scans'), ['items'], asked);
      if (!Array.isArray(row.items) || row.items.length > 100) throw invalid();
      return Object.freeze(row.items.map(decode));
    },
    async save(input, key) {
      const scan = decode(await call('/v1/body/scans', 'POST', input, key));
      // The scan that was sent, with the same measurements and consent.
      if (JSON.stringify(scan) !== JSON.stringify(decode({ ...input, id: scan.id, createdAt: scan.createdAt }))) throw invalid();
      return scan;
    },
    async remove(id, key) {
      fields(await call(`/v1/body/scans/${scanId(id)}`, 'DELETE', undefined, key), ['deleted', 'id'], { accountId, id, deleted: true });
    },
    async latestProportions() {
      const scan = await store.latest();
      return scan ? savedBodyProportions(scan) : null;
    },
  };
  return Object.freeze(store);
}
