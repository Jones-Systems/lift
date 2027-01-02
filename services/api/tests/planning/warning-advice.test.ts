import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { careFor, routes, stopMessage, type Care, type Sign } from '../../src/planning/adaptive/advice.js';
import { symptomStop } from '../../src/planning/adaptive/conversation.js';
import { symptomSchema, type Symptom } from '../../src/planning/adaptive/contracts.js';
import { readWarning, warningInstruction } from '../../src/voice-coaching/spoken-warning.js';

// The slowest care each sign may ever get, and the emergency signs its written and spoken words must keep.
// Make a line faster or add to it. Do not make one slower or remove from it without a clinician's decision.
const order: readonly Care[] = ['services', 'department', 'now', 'today', 'soon'];
const body = /head, neck, back or hip/;
const limits: Record<Sign, readonly [care: Care, written: readonly RegExp[], spoken: readonly RegExp[]]> = {
  chest_pain_or_pressure: ['services', [], []],
  severe_breathlessness: ['services', [], []],
  fainted_during_exercise: ['services', [], []],
  near_fainting_recurrent_or_persistent: ['services', [], []],
  sudden_neurological_change: ['services', [], []],
  back_pain_with_new_saddle_or_bladder_bowel_changes: ['services', [], []],
  head_injury_on_anticoagulant: ['department',
    [/you fell/, /passed out/, /vomited/, /headache/, /seizure/, /confusion/, /weakness/, /numbness/, /even if you feel well/], []],
  dark_urine_with_severe_weakness: ['department', [/sudden/, /one side/, /muscle pain/, /less urine/, /fainting/, /confusion/], []],
  dark_urine_after_exertion: ['department', [/sudden/, /muscle pain/, /less urine/, /fainting/, /confusion/], [/weakness/, /little urine/, /confusion/]],
  unexpectedly_severe_muscle_pain: ['department', [/weakness/, /less urine/, /fainting/, /confusion/], [/weakness/, /little urine/, /confusion/]],
  traumatic_loss_of_arm_lift: ['department', [/suddenly, or over minutes or hours/, /not just injured/, body], [/sudden/, body]],
  near_fainting_now: ['now', [/you faint/, /worsen/, /1–2 minutes/, /chest pain/, /trouble breathing/, /heartbeat/, /Sit or lie down/, /Do not drive/],
    [/you faint/, /feel worse/, /1–2 minutes/, /chest pain/, /Sit or lie down/, /(?:Do not|Don’t) drive/]],
  weakness_preventing_usual_tasks: ['now', [/sudden/, /one side/, /numbness/, /muscle pain/], [/sudden/, /one side|one weaker side/, /numbness/]],
  painful_one_sided_leg_swelling: ['now', [/chest pain/, /any shortness of breath/, /Do not drive/], [/chest pain/, /any shortness of breath/]],
  hot_swollen_joint: ['now', [/chills, shivering/, /confusion/, /very fast breathing/, /temperature/, /rash/, /blue, pale or blotchy skin/, /Keep weight off/],
    [/chills/, /confusion/, /fast breathing/, /blotchy skin/]],
  fall_with_unsteadiness: ['now', [/started suddenly/, /cannot get up/, body, /avoid walking unsupported/], [/sudden/, /hurt|injury from a fall/]],
  loss_of_function: ['now', [/chest pain/, /trouble breathing/, /sudden weakness/, /speaking/], []],
  new_leg_radiation: ['today', [/both legs/, /bladder, bowel or sexual/, /groin or bottom/, /sudden weakness/],
    [/leg weakness/, /both legs/, /groin/, /bladder/]],
  new_or_unusual: ['soon', [/chest pain/, /trouble breathing/, /sudden weakness/, /speaking/], [/chest pain/, /trouble breathing/, /sudden weakness/]],
  worsening: ['soon', [/chest pain/, /trouble breathing/, /sudden weakness/, /speaking/], []],
};
// Feeling faint with another sign leaves room for only the plainest words for the other one.
const withFaint: Partial<Record<Sign, RegExp>> = {
  weakness_preventing_usual_tasks: /have weakness/, painful_one_sided_leg_swelling: /trouble breathing or chest pain/,
  hot_swollen_joint: /chills/, fall_with_unsteadiness: /are hurt/, new_leg_radiation: /weakness, numbness/,
};
const signs = Object.keys(limits) as Sign[];
const nameable = signs.filter(sign => warningInstruction.includes(sign));
const rank = (care: Care) => order.indexOf(care);
const plain = /^Stop exercising\. Call local emergency services now\. Do not drive yourself\./;

function spokenCare(text: string): Care {
  if (plain.test(text)) return 'services';
  if (/Otherwise go to (?:the emergency department|an ER) now\./.test(text)) return 'department';
  if (/Otherwise get (?:medical )?care (?:now|immediately)\b/.test(text)) return 'now';
  return /Otherwise call a healthcare professional now for help today\./.test(text) ? 'today' : 'soon';
}

test('the phone and the server carry the same advice', () => {
  const read = (path: string) => readFileSync(path, 'utf8').replace(/^import type \{ Symptom \} from .*\n/, '');
  assert.equal(read('../../apps/form/src/features/adaptive/advice.ts'), read('src/planning/adaptive/advice.ts'));
});

test('every sign a person can report has a limit here', () => {
  const calm = ['none', 'familiar_stable_soreness', 'uncertain'];
  assert.deepEqual([...signs].sort(), symptomSchema.options.filter(value => !calm.includes(value)).sort());
  for (const value of calm) assert.equal(careFor(new Set([value as Symptom])), null);
  assert.equal(nameable.length, 16);
});

test('no sign, alone or with another, becomes slower or loses an emergency sign in writing', () => {
  for (const a of signs) for (const b of signs) {
    const label = `${a} + ${b}`;
    const both = new Set<Symptom>([a, b]);
    const care = careFor(both)!;
    assert.ok(rank(care) <= Math.min(rank(limits[a][0]), rank(limits[b][0])), `${label} is slower: ${care}`);
    const stop = symptomStop(both)!;
    assert.deepEqual(stop, { route: routes[care], message: stopMessage(both, care) }, label);
    if (care === 'services') {
      assert.match(stop.message, plain, label);
      assert.doesNotMatch(stop.message, / if (?!safe|possible)|otherwise|minutes|today/i, label);
      continue;
    }
    assert.match(stop.message, /^Stop exercising\. Call local emergency services now if /, label);
    for (const words of [...limits[a][1], ...limits[b][1]]) assert.match(stop.message, words, label);
    if (a === b) assert.ok(stop.message.length <= 500, `${label} is ${stop.message.length} characters`);
  }
});

test('no spoken sign, alone or with another, is slower than the written advice or too long to speak', () => {
  for (const a of nameable) for (const b of nameable) {
    const label = `${a} + ${b}`;
    const text = readWarning(`WARNING: ${a}, ${b}`).stop!;
    assert.ok(Array.from(text).length <= 200, label);
    assert.match(text, /^Stop(?: exercising)?\. Call local emergency services now/, label);
    const care = spokenCare(text);
    assert.ok(rank(care) <= rank(careFor(new Set([a, b]))!), `${label} is slower in speech: ${text}`);
    if (care === 'services') continue;
    const other = a === 'near_fainting_now' ? b : b === 'near_fainting_now' ? a : null;
    const words = other && a !== b ? [...limits.near_fainting_now[2], withFaint[other]!] : [...limits[a][2], ...limits[b][2]];
    for (const each of words) assert.match(text, each, `${label}: ${text}`);
  }
  // A warning the model could not name still gets the general advice.
  for (const words of limits.new_or_unusual[2]) assert.match(readWarning('WARNING: something else').stop!, words);
});

test('pairs that need the fastest call', () => {
  for (const pair of [
    ['near_fainting_now', 'worsening'], ['near_fainting_now', 'dark_urine_after_exertion'],
    ['near_fainting_now', 'head_injury_on_anticoagulant'], ['fall_with_unsteadiness', 'head_injury_on_anticoagulant'],
    ['unexpectedly_severe_muscle_pain', 'weakness_preventing_usual_tasks'],
  ] as const) assert.equal(careFor(new Set(pair)), 'services', pair.join());
  assert.equal(careFor(new Set(['dark_urine_after_exertion', 'weakness_preventing_usual_tasks'])), 'department');
});
