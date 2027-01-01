const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { dirname, resolve } = require('node:path');
const ts = require('typescript');

// Transpile the actual TypeScript modules in memory; native modules are stubbed.
function loader(stubs = {}) {
  const cache = new Map();
  const load = file => {
    if (cache.has(file)) return cache.get(file).exports;
    const mod = { exports: {} }; cache.set(file, mod);
    const out = ts.transpileModule(readFileSync(file, 'utf8'), { fileName: file,
      compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText;
    const req = name => {
      if (Object.hasOwn(stubs, name)) return stubs[name];
      if (name.startsWith('.')) return load(resolve(dirname(file), name) + '.ts');
      throw new Error(`Unexpected import ${name} from ${file}`);
    };
    new Function('require', 'module', 'exports', out)(req, mod, mod.exports);
    return mod.exports;
  };
  return relative => load(resolve(__dirname, '..', relative));
}
const b = loader()('v3/bodyEntry.ts');

test('limits match the server schema and the unit limits sit inside them', () => {
  assert.deepEqual(b.BODY_LIMITS, { age: { min: 13, max: 120 }, heightCm: { min: 50, max: 260 }, weightKg: { min: 15, max: 500 } });
  assert.deepEqual(b.HEIGHT_IN_LIMITS, { min: 20, max: 102 });
  assert.deepEqual(b.WEIGHT_LB_LIMITS, { min: 34, max: 1102 });
  assert.ok(b.feetInchesToCm(0, b.HEIGHT_IN_LIMITS.min) >= b.BODY_LIMITS.heightCm.min);
  assert.ok(b.feetInchesToCm(0, b.HEIGHT_IN_LIMITS.max) <= b.BODY_LIMITS.heightCm.max);
  assert.ok(b.lbToKg(b.WEIGHT_LB_LIMITS.min) >= b.BODY_LIMITS.weightKg.min);
  assert.ok(b.lbToKg(b.WEIGHT_LB_LIMITS.max) <= b.BODY_LIMITS.weightKg.max);
});

test('seeds show a value in the person’s unit but an untouched sheet writes nothing', () => {
  assert.deepEqual(b.SEEDS, { age: 40, heightCm: 170, weightKg: 70 });
  assert.deepEqual(b.seedFor('age', null), { value: 40, text: '40' });
  assert.deepEqual(b.seedFor('height', 'cm'), { value: 170, text: '170' });
  assert.deepEqual(b.seedFor('height', 'ft-in'), { value: 170, text: '5′ 7″' });
  assert.deepEqual(b.seedFor('weight', 'kg'), { value: 70, text: '70' });
  assert.deepEqual(b.seedFor('weight', 'lb'), { value: 70, text: '154' });
  assert.equal(b.isSeedUntouched(''), true);
  assert.equal(b.isSeedUntouched('   '), true);
  assert.equal(b.isSeedUntouched('40'), false, 'typing the seed value is an answer');
});

test('default units follow the device region: only a US region starts imperial', () => {
  assert.deepEqual(b.defaultUnits('en-US'), { heightUnit: 'ft-in', loadUnit: 'lb' });
  assert.deepEqual(b.defaultUnits('es_US'), { heightUnit: 'ft-in', loadUnit: 'lb' });
  assert.deepEqual(b.defaultUnits('en-GB'), { heightUnit: 'cm', loadUnit: 'kg' });
  assert.deepEqual(b.defaultUnits('en'), { heightUnit: 'cm', loadUnit: 'kg' });
  assert.deepEqual(b.defaultUnits('fr-CA'), { heightUnit: 'cm', loadUnit: 'kg' });
});

test('conversions stay canonical and round predictably', () => {
  assert.deepEqual(b.cmToFeetInches(170), { feet: 5, inches: 7 });
  assert.deepEqual(b.cmToFeetInches(182.9), { feet: 6, inches: 0 });
  assert.equal(b.feetInchesToCm(5, 7), 170.2);
  assert.equal(b.kgToLb(70), 154);
  assert.equal(b.lbToKg(154), 69.9);
  assert.equal(b.roundHalfKg(70.26), 70.5);
  assert.equal(b.roundHalfKg(70.24), 70);
});

test('clampBody moves an out-of-range number to the edge and says which edge', () => {
  assert.deepEqual(b.clampBody('age', 5), { value: 13, clamped: true, edge: 'min' });
  assert.deepEqual(b.clampBody('age', 150), { value: 120, clamped: true, edge: 'max' });
  assert.deepEqual(b.clampBody('age', 40), { value: 40, clamped: false, edge: null });
  assert.deepEqual(b.clampBody('heightCm', 300), { value: 260, clamped: true, edge: 'max' });
  assert.deepEqual(b.clampBody('weightKg', 10), { value: 15, clamped: true, edge: 'min' });
  assert.equal(b.clampAnnouncement('120', 'max'), 'Set to 120, the most allowed.');
  assert.equal(b.clampAnnouncement('13', 'min'), 'Set to 13, the least allowed.');
});

test('range text is shown in the unit on the sheet', () => {
  assert.equal(b.rangeText('age', null), 'Between 13 and 120');
  assert.equal(b.rangeText('height', 'cm'), 'Between 50 and 260 cm');
  assert.equal(b.rangeText('height', 'ft-in'), 'Between 1′ 8″ and 8′ 6″');
  assert.equal(b.rangeText('weight', 'kg'), 'Between 15 and 500 kg');
  assert.equal(b.rangeText('weight', 'lb'), 'Between 34 and 1102 lb');
});

test('tiles show Add for unanswered, Not shared for a skip, and the value in the chosen unit', () => {
  assert.deepEqual(b.tileValue('age', undefined, null), { value: 'Add', unit: '' });
  assert.deepEqual(b.tileValue('age', null, null), { value: 'Not shared', unit: '' });
  assert.deepEqual(b.tileValue('age', 52, null), { value: '52', unit: 'years' });
  assert.deepEqual(b.tileValue('height', 170, 'cm'), { value: '170', unit: 'cm' });
  assert.deepEqual(b.tileValue('height', 170, 'ft-in'), { value: '5′ 7″', unit: '' });
  assert.deepEqual(b.tileValue('weight', 70.2, 'kg'), { value: '70', unit: 'kg' });
  assert.deepEqual(b.tileValue('weight', 70, 'lb'), { value: '154', unit: 'lb' });
});

test('spoken tiles read naturally for VoiceOver', () => {
  assert.equal(b.tileSpoken('age', undefined, null), 'not added');
  assert.equal(b.tileSpoken('age', null, null), 'not shared');
  assert.equal(b.tileSpoken('age', 52, null), '52 years');
  assert.equal(b.tileSpoken('height', 170, 'ft-in'), '5 feet 7 inches');
  assert.equal(b.tileSpoken('height', 170, 'cm'), '170 centimetres');
  assert.equal(b.tileSpoken('weight', 70, 'lb'), '154 pounds');
  assert.equal(b.tileSpoken('weight', 70, 'kg'), '70 kilograms');
});

test('parseNumberText accepts digits with a point or comma and nothing else', () => {
  assert.equal(b.parseNumberText('52'), 52);
  assert.equal(b.parseNumberText(' 70.26 ', 1), 70.3);
  assert.equal(b.parseNumberText('70,5', 1), 70.5);
  assert.equal(b.parseNumberText('7e2'), null);
  assert.equal(b.parseNumberText('-5'), null);
  assert.equal(b.parseNumberText(''), null);
  assert.equal(b.parseNumberText('abc'), null);
});
