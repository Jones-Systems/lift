import test from 'node:test';
import assert from 'node:assert/strict';
import { createGroundingRetriever, type GroundingResult, type SourceObservation } from '../../src/grounding/index.js';
import { fillerWords, subjectGroups, topicGroups, weakWords } from '../../src/grounding/vocabulary.js';
import { syntheticFixture, syntheticRecord } from './fixture.js';

// Invented entries: no real study, corpus record or evaluation question appears here.
const entries: Record<string, Partial<SourceObservation>> = {
  'SYN-S1': { title: 'Synthetic creatine supplementation and bench press strength', summary: 'Synthetic adults took creatine or placebo for six weeks before bench press testing.' },
  'SYN-S2': { title: 'Synthetic caffeine timing and sprint cycling power', summary: 'Synthetic cyclists took caffeine before repeated bike sprints; peak power was recorded.' },
  'SYN-S3': { title: 'Synthetic sleep restriction and grip strength', summary: 'Synthetic adults slept four hours a night; handgrip strength was measured each morning.' },
  'SYN-S4': { title: 'Synthetic foam rolling and hamstring flexibility', summary: 'Synthetic runners foam rolled for two minutes; range of motion was measured afterwards.' },
  'SYN-S5': { title: 'Synthetic hamstring stretching and flexibility', summary: 'Synthetic adults stretched daily for four weeks; range of motion was measured.' },
  'SYN-S6': { title: 'Synthetic knee sleeves during the squat', summary: 'Synthetic lifters squatted with and without knee sleeves; bar speed was recorded.',
    applicability: 'Synthetic lifters only; no effect of lifting belts on blood pressure was studied.' },
  'SYN-S7': { title: 'Synthetic water intake and heart rate in the heat', summary: 'Synthetic adults walked in a hot room with or without drinking water.', access_level: 'full', topic_ids: ['SYN-A2'] },
  'SYN-S8': { title: 'Synthetic rest intervals and quadriceps hypertrophy', summary: 'Synthetic adults rested one or three minutes between sets of leg extensions.' },
};
const records = Object.entries(entries).map(([id, fields]) => syntheticRecord(id, fields));
function retrieverFor(corpus = records) {
  const { projection, binding } = syntheticFixture(corpus);
  return createGroundingRetriever(projection, binding);
}
const ids = (result: GroundingResult): string[] => result.observations.map(entry => entry.record.id);
const ask = (query: string, corpus = records): string[] => ids(retrieverFor(corpus).retrieve({ query }));

test('typed, spoken and everyday phrasings reach the entry about the same topic', () => {
  const questions: Record<string, readonly string[]> = {
    'SYN-S1': ['Does creatine increase bench press strength?', "um so i've been taking creatine and i was wondering does it actually make you stronger on bench", 'will creatine help me get stronger benching'],
    'SYN-S2': ['Does caffeine improve cycling power?', 'so if i have a coffee before i get on the bike do i really get more power out of it', 'does coffee make your bike sprints more powerful'],
    'SYN-S3': ['Does poor sleep reduce grip strength?', "okay so when i haven't slept much is my grip actually weaker or is it just me"],
    'SYN-S6': ['Do knee sleeves change squat velocity?', 'do those knee sleeve things make you any faster when you squat'],
    'SYN-S8': ['How long should rest intervals be for quadriceps growth?', 'how much rest between sets if i want my quads to grow'],
  };
  for (const [id, list] of Object.entries(questions)) for (const query of list) assert.deepEqual(ask(query), [id], query);
});

test('the exact question is recorded and the result contract is unchanged', () => {
  const query = '  Does CREATINE really increase bench-press strength??  ';
  const result = retrieverFor().retrieve({ query });
  assert.equal(result.status, 'observations');
  assert.equal(result.query, query);
  assert.deepEqual(result.observations[0]?.record, records[0]);
  assert.equal(result.totalMatches, 1);
  assert.equal(result.truncated, false);
  assert.deepEqual(Object.keys(result).sort(), Object.keys(retrieverFor().retrieve({ query: 'creatine' })).sort());
});

test('an entry that never mentions a named subject cannot answer, however much else it shares', () => {
  for (const query of [
    'Does magnesium increase bench press strength?', 'Does creatine help grip strength after bad sleep?',
    'my hamstring hurts when i stretch what should i do', 'Are knee sleeves safe to squat in while pregnant?',
    'Does a lifting belt change squat bar speed?',
  ]) {
    const result = retrieverFor().retrieve({ query });
    assert.equal(result.status, 'gap', query);
    assert.deepEqual(result.observations, []);
    assert.equal(result.totalMatches, 0);
  }
});

test('thin overlap abstains: one shared topic, common words, unknown words or filler alone', () => {
  for (const query of [
    'how do i get stronger', 'how do i get my quads to show', 'what training program should i do each week',
    'Does trampolining on a slackline improve hamstring proprioception?', 'so um what do you think about that',
    'Does grip strength predict shoulder health or ankle balance?',
  ]) assert.equal(retrieverFor().retrieve({ query }).status, 'gap', query);
});

test('a summary supports a match but cannot carry one whose title is about something else', () => {
  assert.deepEqual(ask('Was creatine tested with a placebo?'), ['SYN-S1']);
  assert.deepEqual(ask('how can i speed up the bar'), []);
});

test('only titles and summaries answer a question; stated limits and provenance do not', () => {
  assert.deepEqual(ask('Does a belt raise blood pressure when lifting?'), []);
  assert.deepEqual(ask('belts blood pressure'), ['SYN-S6'], 'a literal keyword lookup still searches every field');
});

test('close neighbours rank by the topic that separates them', () => {
  assert.deepEqual(ask('Does foam rolling improve hamstring flexibility?'), ['SYN-S4']);
  assert.deepEqual(ask('Does stretching the hamstrings improve flexibility?'), ['SYN-S5'], 'the weaker neighbour is dropped');
});

test('ranking is repeatable, ignores corpus input order and breaks ties by ID', () => {
  const twins = [...records, syntheticRecord('SYN-S20', entries['SYN-S1']), syntheticRecord('SYN-S10', entries['SYN-S1'])];
  const query = 'Does creatine make you stronger on the bench press?';
  const expected = ['SYN-S1', 'SYN-S10', 'SYN-S20'];
  const retriever = retrieverFor(twins);
  for (let run = 0; run < 3; run += 1) assert.deepEqual(ids(retriever.retrieve({ query })), expected);
  assert.deepEqual(ask(query, [...twins].reverse()), expected);
  const page = retriever.retrieve({ query, limit: 2 });
  assert.deepEqual(ids(page), expected.slice(0, 2));
  assert.equal(page.totalMatches, 3);
  assert.equal(page.truncated, true);
});

test('topic and access filters apply to ranked questions', () => {
  const retriever = retrieverFor();
  const query = 'Does drinking water lower your heart rate in hot weather?';
  assert.deepEqual(ids(retriever.retrieve({ query })), ['SYN-S7']);
  assert.deepEqual(ids(retriever.retrieve({ query, topic: 'SYN-A2', access: 'full' })), ['SYN-S7']);
  assert.equal(retriever.retrieve({ query, topic: 'SYN-A1' }).status, 'gap');
  assert.equal(retriever.retrieve({ query, access: 'abstract' }).status, 'gap');
});

test('a lookup whose words all occur in an entry keeps the previous matches, order and counts', () => {
  const tokenize = (text: string): string[] => text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  const previous = (query: string): string[] => records.filter(record => {
    const text = Object.values(record).flatMap(value => Array.isArray(value) ? value : typeof value === 'string' ? [value] : []).join('\n');
    const available = new Set(tokenize(text));
    return tokenize(query).every(term => available.has(term));
  }).map(record => record.id).sort();
  for (const query of ['strength', 'grip strength', 'hamstring flexibility', 'range of motion was measured', 'source_observation', 'SYN-S3', 'synthetic adults', 'belts']) {
    const expected = previous(query);
    assert.ok(expected.length > 0, query);
    const result = retrieverFor().retrieve({ query });
    assert.deepEqual(ids(result), expected, query);
    assert.equal(result.totalMatches, expected.length);
  }
});

test('vocabulary lists are frozen, lowercase, free of duplicates and do not overlap', () => {
  const groups = [...subjectGroups, ...topicGroups];
  for (const list of [fillerWords, weakWords, subjectGroups, topicGroups, ...groups]) {
    assert.ok(Object.isFrozen(list));
    assert.equal(new Set<unknown>(list).size, list.length);
  }
  for (const word of [...fillerWords, ...weakWords]) assert.match(word, /^[a-z]+$/);
  for (const member of groups.flat()) assert.match(member, /^[a-z0-9]+(?: [a-z0-9]+)*$/);
  const filler = new Set(fillerWords);
  for (const word of [...weakWords, ...groups.flat()]) assert.equal(filler.has(word), false, word);
});
