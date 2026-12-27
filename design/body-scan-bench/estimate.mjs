// Runs the app's own estimator over one set of read photos, exactly as the app would call it.
// usage: node estimate.mjs <set folder> <out.jsonl> [--source bodyScan.ts] [--reading whole|crop|mirror]... [--rescue] [--first] [--no-lens] [--depth sensor.json]
//
// Without --source it uses the estimator in this checkout. --first gives it one frame per view. --no-lens hides the lens data.
// --rescue reads a photo from its copy with lifted shadows when the plain one lacks a point or scores too low.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

const { positionals: [folder, out], values: options } = parseArgs({ allowPositionals: true, options: {
  source: { type: 'string', default: fileURLToPath(new URL('../../apps/form/src/body/scan/bodyScan.ts', import.meta.url)) },
  reading: { type: 'string', multiple: true, default: ['crop'] }, first: { type: 'boolean' }, rescue: { type: 'boolean' },
  perfect: { type: 'boolean' }, 'no-lens': { type: 'boolean' }, depth: { type: 'string' } } });
const app = await import(pathToFileURL(resolve(options.source)));
// Only the follow-up supplies simulated surface depths. Never pass the synthetic body's true joint centres.
const depth = options.depth && JSON.parse(readFileSync(options.depth, 'utf8'));
const rows = prefix => readdirSync(folder).filter(name => name.startsWith(prefix) && name.endsWith('.jsonl')).sort()
  .flatMap(name => readFileSync(`${folder}/${name}`, 'utf8').split('\n').filter(Boolean).map(line => JSON.parse(line)));
const seen = new Map(rows('seen').map(row => [row.id, row]));

const weakest = reading => Math.min(...app.FRONT_JOINTS.map(name => reading?.joints?.[name]?.[2] ?? 0));

/** One reading as the native module reports it: everything in the coordinates of the image Vision was given. */
function observation(photo, reading) {
  const row = seen.get(photo.id), plain = row?.[reading] ?? (reading === 'crop' ? row?.whole : null);  // as the app does when it cannot frame the person
  const found = options.rescue && weakest(plain) < app.SCAN_LIMITS.minScore && weakest(row?.lift) > weakest(plain) ? row.lift : plain;
  if (!found) return null;
  const [x, y, width] = found.box, [widthPx, heightPx] = found.size, scale = widthPx / width;
  const intrinsics = { fx: photo.f * scale, fy: photo.f * scale, cx: (row.photo[0] / 2 - x) * scale, cy: (row.photo[1] / 2 - y) * scale };
  // In the same crop, substitute projected joint centres for Vision's points.
  const points = options.perfect ? Object.fromEntries(Object.entries(photo.truth).map(([name, [u, v]]) =>
    [name, [(u * row.photo[0] - x) / width, (v * row.photo[1] - y) / found.box[3], 1]])) : found.joints;
  const joints = Object.fromEntries(Object.entries(points ?? {}).map(([name, [px, py, score]]) =>
    [name, { x: px, y: py, confidence: score }]));
  return { view: photo.view, stand: photo.stand ?? 1, personCount: found.personCount, poseCount: found.poseCount,
    ...(depth?.[photo.id] ? { jointDepthM: depth[photo.id] } : {}),
    personAligned: found.personAligned ?? false, aspectRatio: widthPx / heightPx, joints,
    capture: { widthPx, heightPx, zoomFactor: 1, lensType: 'rear_wide', motion: 'measured', pitchDeg: photo.pitch, rollDeg: photo.roll,
      opticalCenter: { x: Math.min(Math.max(intrinsics.cx / widthPx, 0), 1), y: Math.min(Math.max(intrinsics.cy / heightPx, 0), 1) },
      visionRevision: found.revision, deviceModel: 'bench', ...(options['no-lens'] ? {} : { intrinsics }) } };
}

const lines = [];
function estimate(name, photos, heightCm) {
  const view = wanted => {
    const taken = photos.filter(photo => photo.view === wanted);
    return (options.first ? taken.slice(0, 1) : taken).flatMap(photo => options.reading.map(reading => observation(photo, reading)).filter(Boolean));
  };
  const front = view('front'), side = view('side');
  if (!app.estimateBodyScanFromFrames && !side.length) return;  // the original estimator needs both views
  const result = app.estimateBodyScanFromFrames ? app.estimateBodyScanFromFrames(front, side, 'vision', { heightCm })
    : app.estimateBodyScan(front[0], side[0], 'vision');
  const used = Object.fromEntries(['armSpan', 'hipToAnkle'].filter(id => result.lengths?.[id])
    .map(id => [id, app.usedLength(id, result.lengths[id], heightCm)]));
  lines.push(JSON.stringify({ scan: name, ...result, used }));
}
const scans = rows('scans');
for (const { scan, photos, heightCm } of scans) estimate(scan, photos, heightCm);
// Repeat visits of one session are also given together, as the app gives its rounds: r0, r0+r1, r0+r1+r2.
if (/rounds$/.test(resolve(folder))) {
  const people = Map.groupBy(scans, ({ scan }) => scan.replace(/r\d$/, ''));
  for (const [person, visits] of people) {
    for (let count = 2; count <= visits.length; count += 1) {
      estimate(`${person}x${count}`, visits.slice(0, count).flatMap(({ photos }, i) => photos.map(photo => ({ ...photo, stand: i + 1 }))), visits[0].heightCm);
    }
  }
}
writeFileSync(out, lines.map(line => line + '\n').join(''));
