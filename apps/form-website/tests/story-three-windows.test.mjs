import test from 'node:test';
import assert from 'node:assert/strict';
import {scenes, realPeople, lengths, movements, threeWindowsPages} from '../src/story-three-windows.mjs';

const [record] = threeWindowsPages();
const html = record.html;
const text = html.replace(/<[^>]+>/g, ' ');

test('the page is one static record with relative links only, so it works from a subfolder', () => {
  assert.equal(record.path, 'variations/three-windows/index.html');
  assert.match(html, /^<!doctype html>/i);
  const links = [...html.matchAll(/(?:href|src|data-clip)="([^"]*)"/g)].map(match => match[1]);
  assert.ok(links.length > 10);
  const {findings} = scenes.find(scene => scene.id === 's8');
  const sources = new Set([...findings, ...realPeople.results].flatMap(item => item.href ?? []));
  for (const source of sources) assert.match(source, /^https:\/\//);
  for (const link of links) assert.ok(/^(?:#|\.\.\/\.\.\/)/.test(link) || sources.has(link), link);
  for (const [, set] of html.matchAll(/srcset="([^"]*)"/g)) for (const part of set.split(', ')) assert.match(part, /^\.\.\/\.\.\/assets\//);
});

test('every picture has a full description and every scene has real words', () => {
  const pictures = [...html.matchAll(/<figure[\s\S]*?<\/figure>/g)].map(match => match[0]);
  assert.equal(pictures.length, scenes.reduce((sum, scene) => sum + (scene.alt?.length ?? 0), 0));
  for (const picture of pictures) assert.match(picture, /(?:alt|aria-label)="[^"]{25,}\."/);
  for (const scene of scenes) assert.ok(text.includes(scene.words), scene.id);
  assert.equal(html.match(/<h1/g).length, 1);
  for (const id of [...scenes.map(scene => scene.id), 'what', 'end']) assert.equal(html.split(` id="${id}"`).length, 2, id);
});

test('the words stay calm and each finding carries its own source', () => {
  assert.ok(!/!/.test(text));
  const {findings} = scenes.find(scene => scene.id === 's8');
  assert.deepEqual(findings.map(item => item.age), ['40', '60', '80']);
  // An age may stand on its own; anything that states a result must name and link its study.
  assert.equal(findings.filter(item => item.text).length, 2);
  for (const item of findings) {
    if (!item.text) { assert.deepEqual(Object.keys(item), ['age']); continue; }
    assert.ok(html.includes(`href="${item.href}"`));
    assert.match(item.source, /et al\., \d{4}$/);
  }
  assert.ok(text.includes('Supervised studies, not results from form.'));
  // Real people stay out of the story, away from its fictional pictures: each result is a link in the footer.
  const [before, foot] = html.split('<footer');
  for (const {text: result, href} of realPeople.results) {
    assert.ok(!before.includes(result));
    assert.ok(foot.includes(`<a href="${href}">${result}</a>`));
  }
  assert.ok(foot.includes('None of them is pictured here or connected with form.'));
});

test('each sample session adds up to the time it promises', () => {
  for (const length of lengths) {
    assert.equal(movements.reduce((sum, move) => sum + move.plan[length][0], 0), length);
    for (const {id, plan} of movements) assert.equal(plan[length][0] > 0, plan[length][1] > 0, `${id} ${length}`);
  }
  assert.ok(movements.every(move => move.swaps.length));
  // Every movement says how much: an amount for each set, or done once for about its minutes.
  for (const move of movements) assert.ok(move.each || Object.values(move.plan).every(([, sets]) => sets < 2), move.id);
});

test('the page ends on the working sample with one name for the app', () => {
  assert.ok(html.indexOf('id="end"') > html.indexOf('id="what"') && html.indexOf('id="end"') < html.indexOf('id="sample"'));
  assert.ok(text.includes('Start where you are.'));
  assert.ok(!/\bForm\b/.test(html));
});
