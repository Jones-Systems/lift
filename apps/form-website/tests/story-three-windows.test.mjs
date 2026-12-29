import test from 'node:test';
import assert from 'node:assert/strict';
import {scenes, lengths, movements, threeWindowsPages} from '../src/story-three-windows.mjs';

const [record] = threeWindowsPages();
const html = record.html;
const text = html.replace(/<[^>]+>/g, ' ');

test('the page is one static record with relative links only, so it works from a subfolder', () => {
  assert.equal(record.path, 'variations/three-windows/index.html');
  assert.match(html, /^<!doctype html>/i);
  const links = [...html.matchAll(/(?:href|src|data-clip)="([^"]*)"/g)].map(match => match[1]);
  assert.ok(links.length > 10);
  const {findings, note} = scenes.find(scene => scene.id === 's8');
  const sources = new Set([...findings, ...note].flatMap(item => item.href ?? []));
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
  for (const item of findings) {
    assert.ok(html.includes(`href="${item.href}"`));
    assert.match(item.source, /et al\., \d{4}$/);
  }
});

test('each sample session adds up to the time it promises', () => {
  for (const length of lengths) {
    assert.equal(movements.reduce((sum, move) => sum + move.plan[length][0], 0), length);
    for (const {id, plan} of movements) assert.equal(plan[length][0] > 0, plan[length][1] > 0, `${id} ${length}`);
  }
  assert.ok(movements.every(move => move.swaps.length));
});
