const { test } = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { mkdtempSync, readFileSync, readdirSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { load } = require('./load.cjs');

const module_ = join(__dirname, '../../../../modules/form-photo-capture');
const read = name => readFileSync(join(module_, 'ios', name), 'utf8');
const limits = load('./limits');
const { SCAN_LIMITS } = load('../scan/bodyScan');
const { SAMPLE_DEVICE_MODEL } = load('./analysis');
const { parseReading } = load('./observation');
const constant = (source, name) => {
  const found = source.match(new RegExp(`static let ${name} = ([\\d_.* ]+)`));
  assert.ok(found, name);
  return found[1].replaceAll('_', '').split('*').reduce((product, part) => product * Number(part), 1);
};

test('both sides of the bridge use the same limits', t => {
  const frames = read('FormPhotoFrames.swift');
  assert.deepEqual({
    CAMERA_LIMIT_MS: constant(frames, 'cameraLimitMs'), PHOTO_LIMIT_MS: constant(frames, 'photoLimitMs'),
    BURST_FRAMES: constant(frames, 'burstFrames'), MAX_STANDS: constant(frames, 'maxStands'), MAX_HELD_BYTES: constant(frames, 'maxHeldBytes'),
  }, { CAMERA_LIMIT_MS: limits.CAMERA_LIMIT_MS, PHOTO_LIMIT_MS: limits.PHOTO_LIMIT_MS, BURST_FRAMES: limits.BURST_FRAMES,
    MAX_STANDS: limits.MAX_STANDS, MAX_HELD_BYTES: limits.MAX_HELD_BYTES });
  // Bounds a person was promised. Raising one is a decision, not a refactor.
  assert.ok(limits.CAMERA_LIMIT_MS <= 5 * 60_000 && limits.PHOTO_LIMIT_MS <= 3 * 60_000 && limits.MAX_HELD_BYTES <= 96 * 1024 * 1024);
  // The crop must leave the body inside the estimator's accepted range, with room for error at the small end.
  const share = constant(frames, 'bodyShare');
  assert.ok(share >= SCAN_LIMITS.minBodySpan + 0.02 && share <= SCAN_LIMITS.maxBodySpan - 0.05, `body share ${share}`);
  assert.equal(constant(frames, 'shortEdge'), SCAN_LIMITS.minShortEdgePx);
  // A reading the estimator would refuse is the one worth trying again with its shadows lifted.
  assert.equal(constant(frames, 'weakScore'), SCAN_LIMITS.minScore);
  if (process.platform !== 'darwin') t.diagnostic('The native frame code runs only on a Mac, so it was not run here.');
});

test('the drawn figure cannot exist in a device build, and starts only when asked for', () => {
  const feed = read('FormPhotoSyntheticFeed.swift');
  const code = feed.split('\n').filter(line => line.trim() && !line.startsWith('//'));
  assert.equal(code[0], '#if targetEnvironment(simulator)');
  assert.equal(code.at(-1), '#endif');
  assert.equal(code.filter(line => line.startsWith('#')).length, 2, 'the guard is never reopened');
  assert.match(feed, new RegExp(`"deviceModel": "${SAMPLE_DEVICE_MODEL}"`));
  // Every use elsewhere is inside a simulator-only block.
  for (const name of readdirSync(join(module_, 'ios')).filter(file => file.endsWith('.swift') && file !== 'FormPhotoSyntheticFeed.swift')) {
    let simulator = false;
    for (const line of read(name).split('\n')) {
      if (/^\s*#if targetEnvironment\(simulator\)/.test(line)) simulator = true;
      else if (/^\s*#(else|endif)/.test(line)) simulator = false;
      else if (/PhotoSynthetic|FORM_SYNTHETIC|\.known\b/.test(line)) assert.ok(simulator, `${name}: ${line.trim()}`);
    }
  }
  assert.match(read('FormPhotoLeaseEngine.swift'), /return PhotoSyntheticSource\.isRequested \? PhotoSyntheticSource\(\) : nil\n\s*#else/);
});

test('the native source never writes, uploads, logs or saves a photo', () => {
  for (const name of readdirSync(join(module_, 'ios')).filter(file => file.endsWith('.swift'))) {
    assert.doesNotMatch(read(name), /FileManager|\.write\(|PHPhotoLibrary|UIImageWriteTo|URLSession|NSLog|os_log|Logger\(|\bprint\(|UserDefaults|jpegData|pngData/, name);
  }
});

// A skipped test would read as covered on the Linux checks, so it is registered only where Swift and Vision exist.
if (process.platform === 'darwin') test('the native frame code passes its own checks and speaks this side’s language', { timeout: 120_000 }, () => {
  const out = mkdtempSync(join(tmpdir(), 'form-photo-native-'));
  try {
    const binary = join(out, 'checks');
    const built = spawnSync('xcrun', ['swiftc', '-O', '-swift-version', '5', '-o', binary, join(module_, 'ios/FormPhotoFrames.swift'),
      join(module_, 'ios/FormPhotoVision.swift'), join(module_, 'tests/main.swift')], { encoding: 'utf8' });
    assert.equal(built.status, 0, built.stderr);
    const ran = spawnSync(binary, { encoding: 'utf8', timeout: 60_000 });
    assert.equal(ran.status, 0, ran.stdout + ran.stderr);
    const { observation } = JSON.parse(ran.stdout.trim().split('\n').at(-1));
    const owner = { leaseId: 'lease', operationId: 'operation' };
    const reading = parseReading({ ...owner, view: 'front', sequence: 1, held: false, observation }, owner, 'front');
    assert.ok(reading, 'a native reading passes the strict parser');
    assert.equal(reading.observation.capture.widthPx, reading.observation.capture.heightPx);
    assert.ok(reading.observation.capture.intrinsics.fx > 0);
  } finally { rmSync(out, { recursive: true, force: true }); }
});
