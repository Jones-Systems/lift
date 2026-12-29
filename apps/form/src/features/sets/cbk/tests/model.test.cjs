const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const ts = require('typescript');

// The rules are plain TypeScript, compiled here in memory.
const loaded = new Map();
function load(name) {
  if (loaded.has(name)) return loaded.get(name).exports;
  const mod = { exports: {} }; loaded.set(name, mod);
  const code = ts.transpileModule(readFileSync(join(__dirname, '..', `${name}.ts`), 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText;
  new Function('require', 'module', 'exports', code)((path) => load(path.replace('./', '')), mod, mod.exports);
  return mod.exports;
}
const { apart, apply, at, differences, has, lostIn, MATCHED, meet, missing, NORMAL, pageOn, readAsk, restorePiece, same, STORY, takeBack, told, when } = load('model');
const { phone, tablet } = STORY.now;
const ids = (arr) => arr.today.map((x) => x.id);

test('the lost chart is found, and bringing it back changes nothing else', () => {
  const lost = lostIn(STORY.log, phone, 'squat');
  assert.equal(lost.day, 22);
  assert.equal(when(lost.day), 'last Tuesday');
  assert.equal(told(lost), 'You put your back squat chart away');
  const back = restorePiece(phone, lost.before, 'today', 'squat');
  assert.equal(at(back, 'today', 'squat'), 1);
  assert.deepEqual(ids(back).filter((id) => id !== 'squat'), ids(phone));
  assert.deepEqual(missing(STORY.log, phone).map((x) => x.id), ['squat'], 'older than two weeks is no longer a line on the page');
});

test('one change can be taken back while later ones stay', () => {
  const chart = STORY.log.find((e) => e.device === 'phone' && e.day === 22), next = takeBack(phone, chart);
  assert.ok(has(next, 'today', 'squat') && has(next, 'today', 'balance'));
  assert.equal(next.today.find((x) => x.id === 'walking').size, 'm');
});

test('a named day gives the page of that day, and the day before anything changed gives how it came', () => {
  assert.ok(has(pageOn(STORY.log, 21), 'today', 'squat'));
  assert.ok(!has(pageOn(STORY.log, 22), 'today', 'squat'));
  assert.ok(same(pageOn(STORY.log, 5), NORMAL));
  assert.deepEqual(readAsk('Make it like last Monday'), { t: 'day', day: 21 });
  assert.deepEqual(readAsk('make it like last Tuesday'), { t: 'day', day: 22 });
  assert.deepEqual(readAsk('Where did my chart go?'), { t: 'find', id: 'squat' });
  assert.deepEqual(readAsk('My tablet looks different from my phone. Which one is right?'), { t: 'tablet' });
  assert.equal(readAsk('purple elephants'), null);
});

test('when two devices meet, additions reach both and neither loses a piece because of the other', () => {
  const base = pageOn(STORY.log, MATCHED), onPhone = meet(base, phone, tablet), onTablet = meet(base, tablet, phone);
  assert.ok(has(onPhone, 'today', 'sleep') && has(onTablet, 'today', 'balance'));
  for (const id of ids(phone)) assert.ok(has(onPhone, 'today', id), id);
  for (const id of ids(tablet)) assert.ok(has(onTablet, 'today', id), id);
  assert.deepEqual(apart(base, phone, tablet).map((x) => x.id).sort(), ['balance', 'sleep', 'squat', 'walking']);
});

test('changes read as plain sentences, and today’s workout can never leave', () => {
  assert.deepEqual(differences(pageOn(STORY.log, 21), phone).map((d) => d.text), ['Back squat chart put away', 'Walking moved up to second and made larger', 'Balance added']);
  assert.equal(apply(NORMAL, { t: 'away', screen: 'today', id: 'workout' }), NORMAL);
  assert.deepEqual(differences(phone, phone), []);
});
