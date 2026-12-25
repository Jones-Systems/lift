// The people the fit is tested on, and how a fitted lift is judged.
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { part } = require('./load-engine.cjs');

const { audit } = part('audit');
const { createBody } = part('body');
const { fitExercise, readStill } = part('fit/fit');
const { buildOf, usualFor } = part('fit/person');
const { factorsOf, FIGURE_HEIGHT, shapeBody } = part('fit/shape');
const { createClip, createStills } = part('motion');
const files = part('exercises/index').EXERCISE_FILES;

const header = JSON.parse(readFileSync(join(__dirname, '../../../../../assets/figure/anatomy.json'), 'utf8')), was = createBody(header), ids = Object.keys(files);
/** A person who is so many centimetres longer than usual in some parts. */
const person = (heightCm, more = {}, group = 'men') => ({ heightCm, group, readings: Object.fromEntries(Object.entries(more).map(([name, cm]) => [name, { cm: usualFor(name, heightCm, group) + cm, error: 0.1 }])) });
const shaped = p => shapeBody(header, factorsOf(buildOf(p), p.group)), bodyOf = p => shaped(p).body;
/** The corners: small and tall, with thighs and arms that pull the lifts apart. Few people of these heights are further out. */
const PEOPLE = {
  'as the figure': person(FIGURE_HEIGHT), 'small, long thighs': person(155, { thigh: 2.4 }), 'small, short thighs': person(155, { thigh: -2.4 }), 'tall, long thighs': person(192, { thigh: 2.4 }), 'tall, short thighs': person(192, { thigh: -2.4 }),
  'small, short arms': person(155, { upper: -1.6, fore: -1.6 }), 'tall, long arms': person(192, { upper: 1.6, fore: 1.6 }), 'small woman': person(152, {}, 'women'), 'very tall': person(200),
};
const bodies = Object.fromEntries(Object.entries(PEOPLE).map(([name, p]) => [name, bodyOf(p)]));
const run = (id, body, limits, setup) => { const { exercise, gave } = fitExercise(files[id], was, body, limits, setup), still = createStills(body, exercise, true); return { exercise, gave, top: readStill(body, still(0)), low: readStill(body, still(1)) }; };
/** Everything the audit finds wrong, and the deepest ankle bend of the whole rep. */
const judge = (body, exercise) => { const clip = createClip(body, exercise); let ankle = -90; for (let i = 0; i < 80; i += 1) ankle = Math.max(ankle, readStill(body, clip.pose(i / 80)).ankle); return { found: audit(body, exercise, clip).findings.map(f => f.detail), ankle }; };
module.exports = { bodies, bodyOf, files, header, ids, judge, PEOPLE, person, run, was };
