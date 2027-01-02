import assert from 'node:assert/strict';
import test from 'node:test';
import { createGroundedCompletionPreparation } from '../../src/voice-coaching/grounded-preparation.js';
import { personWarning } from '../../src/coach/person-warning.js';
import { mostUrgent, safetyReply } from '../../src/coach/rules.js';
import { readWarning, spokenStop, warningInstruction } from '../../src/voice-coaching/spoken-warning.js';
import { aboutFamily, calm, cue, emergencies, sameDay, sameDayReply, sameDaySpoken, urgent } from './person-messages.js';

type Binding = NonNullable<Parameters<typeof createGroundedCompletionPreparation>[0]>;
const names = [...warningInstruction.matchAll(/\b[a-z]+(?:_[a-z]+)+\b/g)].map(match => match[0]);

test('every nameable warning has a fixed stop short enough to speak', () => {
  assert.equal(names.length, 16);
  for (const a of names) for (const b of names) {
    const stop = readWarning(`WARNING: ${a}, ${b}`).stop!.spoken;
    assert.match(stop, /^(?:Stop|Pause training)/);
    assert.ok(Array.from(stop).length <= 200, `${a} ${b}`);
  }
  assert.match(readWarning('warning: something else').stop!.spoken, /healthcare professional/);
  for (const text of ['**WARNING:** fainted_during_exercise', 'WARNING fainted_during_exercise', 'fainted_during_exercise'])
    assert.match(readWarning(text).stop!.spoken, /emergency services now/, text);
  for (const text of ['NONE', 'WARNING: NONE', '**Warning:** no signs.', 'WARNING:'])
    assert.deepEqual(readWarning(text), { stop: null, coaching: false }, text);
  for (const text of ['Nice work. Rest a minute.', 'No, keep the same weight.']) assert.deepEqual(readWarning(text), { stop: null, coaching: true }, text);
});

test('the fallback catches common wording and leaves ordinary training talk alone', () => {
  for (const text of ['My chest hurts', 'I can’t catch my breath', 'I just passed out', 'My urine is really dark, like cola'])
    assert.ok(spokenStop(text), text);
  for (const text of ['Chest is sore from the presses', 'No chest pain or anything', 'My dad had chest pain years ago',
    'I passed out on the couch after work', 'That left me puffed']) assert.equal(spokenStop(text), null, text);
});

test('a transcript with no matching research is prepared for screening only, under the same disclosure check', async () => {
  let disclosed = 0;
  const actor = { accountId: 'a', authUserId: 'u', sessionId: 's', epoch: 1 };
  const scope = { actor, signal: new AbortController().signal, assertCurrent() {} };
  const binding = { scope, request: { retrieval: { query: 'q' }, context: { revision: '1', facts: [], supersedesRevision: null } },
    host: { configured: true, answer: () => ({ status: 'gap' }) }, maxTextCharacters: 8000, maxProviderTextBytes: 32000,
    assertAuthorized() {}, assertDisclosureAllowed() { disclosed++; } } as unknown as Binding;
  const prepared = await createGroundedCompletionPreparation(binding)!(scope, { transcript: 'My chest hurts' });
  assert.equal(prepared.screenOnly, true); assert.match(prepared.text, /do not coach[^]*"My chest hurts"/); assert.equal(disclosed, 2);
  const refused = createGroundedCompletionPreparation({ ...binding, assertDisclosureAllowed() { throw new Error('refused'); } })!;
  await assert.rejects(refused(scope, { transcript: 'My chest hurts' }), /refused/);
});

test('a person is screened by both checks and hears the most urgent result', () => {
  for (const text of emergencies) assert.equal(personWarning(text)?.urgency, 'emergency', text);
  for (const text of urgent) assert.equal(personWarning(text)?.urgency, 'prompt', text);
  for (const text of [...emergencies, ...urgent]) assert.equal(safetyReply(text), null, text);
  assert.equal(spokenStop(aboutFamily), null); assert.equal(personWarning(aboutFamily)?.reply, safetyReply('My chest hurts'));
  assert.deepEqual(personWarning(sameDay), { urgency: 'prompt', reply: sameDayReply, spoken: sameDaySpoken });
  for (const text of calm) assert.equal(personWarning(text), null, text);
  // The wider check must never hear the coach.
  assert.equal(personWarning(cue)?.urgency, 'emergency'); assert.equal(safetyReply(cue), null);
});

test('urgency decides between warnings in any order, and every spoken form fits the speech limit', () => {
  const ranked = ['I am pregnant', 'My knee hurts', sameDay, 'My chest hurts'].map(text => personWarning(text)!);
  assert.deepEqual(ranked.map(warning => warning.urgency), ['medical', 'injury', 'prompt', 'emergency']);
  for (const [a, lower] of ranked.entries()) {
    assert.ok(Array.from(lower.spoken).length <= 200, lower.urgency);
    for (const higher of ranked.slice(a + 1)) for (const pair of [[lower, higher], [higher, lower]]) assert.equal(mostUrgent(pair), higher);
    assert.equal(mostUrgent([null, lower, { ...lower }]), lower, 'an equal warning never replaces the first');
  }
  assert.equal(mostUrgent([]), null);
  // The injury reply is too long to speak, so its own opening sentences are spoken.
  const injury = personWarning('My knee hurts')!;
  assert.ok(Array.from(injury.reply).length > 200); assert.ok(injury.reply.startsWith(injury.spoken + ' '));
  assert.match(injury.spoken, /Stop exercising.*call emergency services now\.$/);
});
