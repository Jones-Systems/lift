'use strict';
// Drift check for the UI surface map in this directory (see README.md, "Drift check").
// Dependency-free: node:test, node:assert, node:fs and node:path only.
// Run from apps/form:  node --test ui-map/check.test.cjs
//
// It proves the map still points at real code. It does not prove the described behaviour is true.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { render } = require('./render.cjs');

const MAP_DIR = __dirname;
const ROOT = path.resolve(MAP_DIR, '..', '..', '..'); // repository root
const FORM = 'apps/form';
const map = JSON.parse(fs.readFileSync(path.join(MAP_DIR, 'surfaces.json'), 'utf8'));
const surfaces = map.surfaces;

const textCache = new Map();
function read(rel) {
  if (!textCache.has(rel)) {
    const file = path.join(ROOT, rel);
    textCache.set(rel, fs.existsSync(file) && fs.statSync(file).isFile() ? fs.readFileSync(file, 'utf8') : null);
  }
  return textCache.get(rel);
}
function walk(dirRel, accept, skip = new Set(['node_modules', 'dist', 'tests', '__tests__'])) {
  const out = [];
  const visit = (rel) => {
    for (const entry of fs.readdirSync(path.join(ROOT, rel), { withFileTypes: true })) {
      const child = `${rel}/${entry.name}`;
      if (entry.isDirectory()) { if (!skip.has(entry.name)) visit(child); } else if (accept(entry.name)) out.push(child);
    }
  };
  visit(dirRel);
  return out.sort();
}
const isTsx = (name) => /\.tsx$/.test(name) && !/\.test\.tsx$/.test(name);
const sourceFiles = () => [`${FORM}/App.tsx`, ...walk(`${FORM}/src`, (n) => /\.(tsx?)$/.test(n) && !/\.test\.tsx?$/.test(n))];
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const report = (problems, heading) => assert.equal(problems.length, 0, `${heading}\n  - ${problems.join('\n  - ')}`);

/* ---------------------------------------------------------------- header and shape */

test('header: schema, completeness and enums are well formed', () => {
  assert.equal(map.schema, 'lift-ui-surface-map/v0');
  assert.match(map.sourceRevision, /^[0-9a-f]{40}$/);
  assert.ok(['partial', 'complete', 'unknown'].includes(map.completeness), `completeness ${map.completeness}`);
  assert.ok(['current', 'stale', 'unknown'].includes(map.freshness), `freshness ${map.freshness}`);
  assert.ok(map.completenessReason, 'completeness needs a stated reason');
});

test('surfaces: required fields, enums and unique ids', () => {
  const kinds = ['surface', 'feature', 'action', 'component', 'resource', 'state', 'transition', 'fixture'];
  const required = ['id', 'kind', 'title', 'area', 'sourceAnchors', 'selectors', 'entryPoints', 'states', 'variants', 'mounted', 'evidence', 'doc'];
  const areaIds = new Set(map.areas.map((a) => a.id));
  const seen = new Set();
  const problems = [];
  for (const s of surfaces) {
    for (const key of required) if (!(key in s)) problems.push(`${s.id || '(no id)'}: missing field ${key}`);
    if (seen.has(s.id)) problems.push(`${s.id}: duplicate id`);
    seen.add(s.id);
    if (!kinds.includes(s.kind)) problems.push(`${s.id}: unknown kind ${s.kind}`);
    if (!areaIds.has(s.area)) problems.push(`${s.id}: unknown area ${s.area}`);
    if (!(s.mounted in map.mountedEnum)) problems.push(`${s.id}: unknown mounted value ${s.mounted}`);
    if ((s.mounted === 'switch') !== Boolean(s.switch)) problems.push(`${s.id}: \`switch\` must name the switch when mounted is "switch", and only then`);
    if (!map.evidenceEnum.includes(s.evidence)) problems.push(`${s.id}: unknown evidence value ${s.evidence}`);
    const v = s.variants || {};
    if (!map.variantsEnum.appMode.includes(v.appMode)) problems.push(`${s.id}: variants.appMode ${v.appMode}`);
    if (!map.variantsEnum.textSize.includes(v.textSize)) problems.push(`${s.id}: variants.textSize ${v.textSize}`);
    if (!map.variantsEnum.dynamicType.includes(v.dynamicType)) problems.push(`${s.id}: variants.dynamicType ${v.dynamicType}`);
    if (!Array.isArray(s.entryPoints) || s.entryPoints.length === 0) problems.push(`${s.id}: needs at least one entry point`);
    if (!Array.isArray(s.sourceAnchors) || s.sourceAnchors.length === 0) problems.push(`${s.id}: needs at least one source anchor`);
  }
  report(problems, 'surfaces.json has malformed entries:');
});

/* ---------------------------------------------------------------- anchors, selectors, names */

test('sourceAnchors: every path exists and every symbol is still in its file', () => {
  const problems = [];
  for (const s of surfaces) {
    for (const a of s.sourceAnchors) {
      const text = read(a.path);
      if (text === null) problems.push(`${s.id}: ${a.path} does not exist`);
      else if (a.symbol && !text.includes(a.symbol)) problems.push(`${s.id}: "${a.symbol}" is no longer in ${a.path}`);
    }
  }
  report(problems, 'Source anchors have drifted:');
});

function hasId(text, id) {
  if (id.endsWith('*')) {
    const base = id.slice(0, -1);
    return text.includes('`' + base + '${') || text.includes(base + '${') || text.includes(`'${base}'`) || text.includes(`"${base}"`);
  }
  return new RegExp(`(?<![\\w-])${escapeRe(id)}(?![\\w-])`).test(text);
}

test('selectors: every listed testID is still in its declared source file', (t) => {
  const problems = [];
  const listed = new Set();
  const listedPrefixes = [];
  for (const s of surfaces) for (const sel of s.selectors) (sel.testID.endsWith('*') ? listedPrefixes.push(sel.testID.slice(0, -1)) : listed.add(sel.testID));
  const literal = new Set();
  const unlisted = new Map();
  for (const f of sourceFiles()) {
    for (const m of (read(f) || '').matchAll(/\b(?:testID|captureId|retryID)=["']([A-Za-z0-9_-]+)["']/g)) {
      literal.add(m[1]);
      if (!listed.has(m[1]) && !listedPrefixes.some((p) => m[1].startsWith(p))) unlisted.set(m[1], f);
    }
  }
  const perFile = new Map();
  for (const f of unlisted.values()) perFile.set(f, (perFile.get(f) || 0) + 1);
  t.diagnostic(`${unlisted.size} of ${literal.size} literal test ids in source are not listed (report only): ${[...perFile].map(([f, n]) => `${path.posix.relative(FORM + '/src', f)} ${n}`).join(', ') || 'none'}`);
  const everything = new Map();
  const where = (probe, except) => {
    for (const f of sourceFiles()) {
      if (f === except) continue;
      if (!everything.has(f)) everything.set(f, read(f) || '');
      if (hasId(everything.get(f), probe)) return f;
    }
    return null;
  };
  for (const s of surfaces) {
    for (const sel of s.selectors) {
      const text = read(sel.file);
      if (text === null) { problems.push(`${s.id}: ${sel.testID}: ${sel.file} does not exist`); continue; }
      const probe = sel.parent || sel.testID;
      if (hasId(text, probe)) continue;
      const moved = where(probe, sel.file);
      problems.push(`${s.id}: ${sel.testID} (${probe}) is not in ${sel.file}${moved ? `; it now appears in ${moved}` : '; it no longer appears under apps/form'}`);
    }
  }
  report(problems, 'Selectors have drifted:');
});

test('accessibleNames: every listed name is still in its declared source file', () => {
  const problems = [];
  for (const s of surfaces) {
    for (const n of s.accessibleNames || []) {
      const text = read(n.file);
      const needle = n.name.endsWith('*') ? n.name.slice(0, -1) : n.name;
      if (text === null) problems.push(`${s.id}: ${n.file} does not exist`);
      else if (!text.includes(needle)) problems.push(`${s.id}: "${n.name}" is no longer in ${n.file}`);
    }
  }
  report(problems, 'Accessibility names have drifted:');
});

/* ---------------------------------------------------------------- docs and links */

const mdFiles = fs.readdirSync(MAP_DIR).filter((f) => f.endsWith('.md')).sort();

test('docs: every doc link in surfaces.json resolves, and the README links every area page', () => {
  const problems = [];
  const readme = fs.readFileSync(path.join(MAP_DIR, 'README.md'), 'utf8');
  for (const s of surfaces) if (read(s.doc) === null) problems.push(`${s.id}: doc ${s.doc} does not exist`);
  for (const a of map.areas) {
    if (read(a.doc) === null) problems.push(`area ${a.id}: ${a.doc} does not exist`);
    else if (!readme.includes(`](${path.posix.basename(a.doc)})`)) problems.push(`area ${a.id}: README.md does not link ${path.posix.basename(a.doc)}`);
  }
  for (const s of surfaces) if (!map.areas.some((a) => a.doc === s.doc)) problems.push(`${s.id}: doc ${s.doc} is not an area page`);
  report(problems, 'Doc links are broken:');
});

test('markdown: relative links resolve', () => {
  const problems = [];
  for (const file of mdFiles) {
    for (const m of fs.readFileSync(path.join(MAP_DIR, file), 'utf8').matchAll(/\]\(([^)\s]+)\)/g)) {
      const rel = m[1].split('#')[0];
      if (!rel || /^(https?:|mailto:)/.test(m[1])) continue;
      if (!fs.existsSync(path.resolve(MAP_DIR, rel))) problems.push(`${file}: link ${m[1]} does not resolve`);
    }
  }
  report(problems, 'Markdown links are broken:');
});

test('generated pages: screens.md and the area pages match surfaces.json', () => {
  const pages = render(map);
  const problems = [];
  for (const [name, text] of Object.entries(pages)) {
    const file = path.join(MAP_DIR, name);
    if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== text) problems.push(`${name}: out of date`);
  }
  for (const file of mdFiles) if (file !== 'README.md' && !(file in pages)) problems.push(`${file}: no area in surfaces.json writes it`);
  report(problems, 'Run `node ui-map/render.cjs` from apps/form:');
});

/* ---------------------------------------------------------------- inventories against source */

function region(rel, startRe, endRe) {
  const text = read(rel);
  assert.notEqual(text, null, `${rel} does not exist`);
  const start = startRe.exec(text);
  assert.ok(start, `${rel}: cannot find ${startRe}`);
  const rest = text.slice(start.index);
  const end = endRe.exec(rest.slice(1));
  return end ? rest.slice(0, end.index + 1) : rest;
}
const quoted = (s) => [...s.matchAll(/'([^']+)'/g)].map((m) => m[1]);
const unionNames = (rel, typeName) => quoted(region(rel, new RegExp(`type ${typeName} =`), /;\s*\n/));
const members = (key) => (rel, typeName) => [...region(rel, new RegExp(`type ${typeName} =`), /;\s*\n/)
  .matchAll(new RegExp(`\\b${key}:\\s*((?:'[^']+'(?:\\s*\\|\\s*)?)+)`, 'g'))].flatMap((m) => quoted(m[1]));
const nameMembers = members('name');
const EXTRACTORS = {
  shellRoutes: (src) => [...region(src, /type Route =/, /\ntype Data/).matchAll(/name:\s*((?:'[^']+'(?:\s*\|\s*)?)+)/g)].flatMap((m) => quoted(m[1])),
  sessionPhases: (src) => unionNames(src, 'SessionPhase'),
  trainingTabs: (src) => unionNames(src, 'Tab'),
  progressRoutes: (src) => nameMembers(src, 'ProgressRoute'),
  bodyRoutes: (src) => unionNames(src, 'BodyRoute'),
  activityRoutes: (src) => unionNames(src, 'ActivityRoute'),
  onboardingScreens: (src) => unionNames(src, 'OnboardingScreen'),
  galleryPages: (src) => [...read(src).matchAll(/^\s*id:\s*'([^']+)'/gm)].map((m) => m[1]),
  galleryDirections: (src) => unionNames(src, 'DirectionId'),
  galleryScreens: (src) => unionNames(src, 'ScreenId'),
  authRoutes: (src) => nameMembers(src, 'Route'),
  movementSteps: (src) => nameMembers(src, 'Step'),
  photoSteps: (src) => members('step')(src, 'Page'),
  detailSheets: (src) => [...unionNames(src, 'OwnDetail'), ...unionNames(src, 'Detail')],
  accountSheets: (src) => unionNames(src, 'EditSheet'),
};
const SCREEN_FILE = /(Screens?|Flow|Slot|Sheet|Gallery|Shell|App|Runtime)\.tsx$/i;

const surfaceIds = new Set(surfaces.map((s) => s.id));
const asList = (v) => (Array.isArray(v) ? v : [v]);

function compare(name, discovered, inventory) {
  const mapped = Object.keys(inventory.mapped);
  const excluded = inventory.excluded.map((e) => e.name);
  const problems = [];
  for (const e of inventory.excluded) if (!e.reason || !String(e.reason).trim()) problems.push(`${e.name}: excluded without a reason`);
  for (const d of discovered) if (!mapped.includes(d) && !excluded.includes(d)) problems.push(`${d}: in source but not mapped or excluded`);
  for (const m of mapped) for (const id of asList(inventory.mapped[m])) if (!surfaceIds.has(id)) problems.push(`${m}: maps to unknown surface ${id}`);
  return { mapped, excluded, problems };
}

for (const [name, extract] of Object.entries(EXTRACTORS)) {
  test(`inventory ${name}: source names are all mapped, and nothing mapped is gone`, () => {
    const inv = map.inventories[name];
    assert.ok(inv, `surfaces.json has no inventory ${name}`);
    const discovered = [...new Set(extract(inv.source))];
    assert.ok(discovered.length > 0, `extracted no names from ${inv.source}`);
    const { mapped, excluded, problems } = compare(name, discovered, inv);
    for (const m of [...mapped, ...excluded]) if (!discovered.includes(m)) problems.push(`${m}: mapped but no longer in ${inv.source}`);
    report(problems, `Inventory ${name} has drifted from ${inv.source}:`);
  });
}

test('inventory screenFiles: every screen-like .tsx file is mapped to a surface that anchors it', () => {
  const inv = map.inventories.screenFiles;
  const discovered = sourceFiles().filter((f) => isTsx(path.posix.basename(f)) && SCREEN_FILE.test(f));
  const { mapped, problems } = compare('screenFiles', discovered, inv);
  const byId = new Map(surfaces.map((s) => [s.id, s]));
  for (const file of mapped) {
    if (read(file) === null) problems.push(`${file}: mapped but does not exist`);
    for (const id of asList(inv.mapped[file])) {
      const s = byId.get(id);
      if (s && !s.sourceAnchors.some((a) => a.path === file)) problems.push(`${file}: surface ${id} does not anchor it`);
    }
  }
  report(problems, 'Screen files are not covered by the map:');
});

test('inventory tsxFiles: every non-test .tsx file under apps/form/src is anchored or excluded with a reason', () => {
  const inv = map.inventories.tsxFiles;
  const anchored = new Set(surfaces.flatMap((s) => s.sourceAnchors.map((a) => a.path)));
  const files = sourceFiles().filter((f) => isTsx(path.posix.basename(f)));
  const problems = [];
  for (const e of inv.excluded) if (!e.reason || !String(e.reason).trim()) problems.push(`${e.name}: excluded without a reason`);
  const excluded = new Set(inv.excluded.map((e) => e.name));
  for (const f of files) if (!anchored.has(f) && !excluded.has(f)) problems.push(`${f}: not a source anchor of any surface and not excluded`);
  for (const e of excluded) if (!files.includes(e)) problems.push(`${e}: excluded but no longer a .tsx file under apps/form`);
  report(problems, 'Some .tsx files are not covered by the map:');
});

/* ---------------------------------------------------------------- every screen, sheet and modal */

// The rule that catches a new screen drawn inside a file the map already knows. The gallery variants draw with their
// own components and are covered by the gallery unions above.
const tagsIn = (rel) => [...read(rel).replace(/^\s*(\/\/|\*|\/\*|\{\/\*).*$/gm, '').matchAll(/(?<![\w$])<(Screen|Sheet|Modal)(?=[\s/>])/g)].length;

test('inventory screenTags: every <Screen>, <Sheet> and <Modal> in the app is listed with its surface', () => {
  const inv = map.inventories.screenTags;
  const byId = new Map(surfaces.map((s) => [s.id, s]));
  const files = sourceFiles().filter((f) => isTsx(path.posix.basename(f)) && !f.startsWith(`${FORM}/src/variants/`));
  const excluded = new Map(inv.excluded.map((e) => [e.name, e.reason]));
  const problems = [];
  for (const [name, reason] of excluded) if (!reason || !String(reason).trim()) problems.push(`${name}: excluded without a reason`);
  for (const file of new Set([...files, ...Object.keys(inv.mapped)])) {
    if (excluded.has(file)) continue;
    const found = files.includes(file) ? tagsIn(file) : 0;
    const listed = inv.mapped[file] || [];
    if (found !== listed.length) problems.push(`${file}: draws ${found}, the map lists ${listed.length}`);
    for (const id of listed) {
      const s = byId.get(id);
      if (!s) problems.push(`${file}: lists unknown surface ${id}`);
      else if (!s.sourceAnchors.some((a) => a.path === file)) problems.push(`${file}: surface ${id} does not anchor it`);
    }
  }
  report(problems, 'A screen, sheet or modal was added or removed. Add or remove its surface in surfaces.json and '
    + 'inventories.screenTags (one id per tag, in source order):');
});

/* ---------------------------------------------------------------- E2E selectors */

function expand(id) {
  const m = /\(([^()]+)\)/.exec(id);
  if (!m) return [id];
  const optional = id[m.index + m[0].length] === '?';
  const rest = id.slice(m.index + m[0].length + (optional ? 1 : 0));
  return [...m[1].split('|'), ...(optional ? [''] : [])].flatMap((alt) => expand(id.slice(0, m.index) + alt + rest));
}

test('e2e: every Maestro id: selector is covered by a mapped selector', () => {
  const exact = new Set();
  const prefixes = [];
  for (const s of surfaces) for (const sel of s.selectors) (sel.testID.endsWith('*') ? prefixes.push(sel.testID.slice(0, -1)) : exact.add(sel.testID));
  const covered = (id) => {
    const alts = expand(id);
    if (alts.length > 1 || alts[0] !== id) return alts.every(covered);
    let probe = id.replace(/\$\{[^}]+\}/g, '');
    if (exact.has(probe)) return true;
    const regexTail = /\.[+*]$/.test(probe);
    if (regexTail) probe = probe.replace(/\.[+*]$/, '');
    return prefixes.some((p) => probe.startsWith(p) || (regexTail && p.startsWith(probe)));
  };
  const ids = new Set();
  for (const file of walk(`${FORM}/e2e/maestro`, (n) => /\.ya?ml$/.test(n))) {
    for (const m of read(file).matchAll(/^\s*id:\s*"?([^"\n]+?)"?\s*$/gm)) ids.add(m[1]);
  }
  assert.ok(ids.size > 0, 'found no Maestro ids');
  report([...ids].filter((id) => !covered(id)).sort(), 'Maestro ids that no mapped selector covers:');
});
