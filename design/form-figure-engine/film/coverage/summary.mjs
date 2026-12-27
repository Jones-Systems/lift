// Summarize only complete development panels. Do not silently drop fit failures.
import { readFileSync } from 'node:fs';
import { conditions, panel, tasks } from './panel.mjs';

const rows = readFileSync(0, 'utf8').trim().split('\n').map(line => JSON.parse(line));
const expected = new Set(panel.flatMap(p => tasks.flatMap(t => conditions.map(c => [p.id, t, c].join('/')))));
for (const r of rows) {
  const key = [r.profile.id, r.task, r.condition].join('/');
  if (r.failed || !expected.delete(key)) throw Error(key + ' ' + (r.failed ?? 'duplicate or unexpected'));
}
if (expected.size) throw Error('Incomplete panel, missing ' + expected.size);
const metrics = ['core', 'film', 'pattern', 'lift', 'live', 'offline', 'drift', 'speed',
  'knee', 'bend', 'lean', 'thigh', 'elbow', 'heel', 'ankle', 'guidance'];
const tally = (group, metric) => {
  const counts = { R: 0, W: 0, '?': 0 };
  for (const { scores } of group) {
    const value = scores[metric];
    if (value === undefined) continue; // e.g. elbow is scored only for presses
    if (!Object.hasOwn(counts, value)) throw Error('Invalid verdict');
    counts[value]++;
  }
  return Object.values(counts);
};
const line = values => console.log('| ' + values.join(' | ') + ' |');
const table = (label, groups) => {
  line([label, ...metrics]);
  line([label, ...metrics].map(() => '---'));
  for (const [name, group] of groups) {
    line([name, ...metrics.map(k => {
      const counts = tally(group, k);
      return counts.some(Boolean) ? counts.join('/') : '–';
    })]);
  }
  console.log();
};
const by = (values, match) => values.map(v => [v, rows.filter(r => match(r, v))]);
const profiles = by(panel.map(p => p.id), (r, id) => r.profile.id === id);
console.log('Each cell gives right / wrong / unsure. A dash means outside the task.\n');
table('Panel', [['Pooled', rows], ...by(conditions, (r, c) => r.condition === c)]);
table('Task', by(tasks, (r, task) => r.task === task));
table('Template', by(['men', 'women'], (r, group) => r.profile.group === group));
table('Contrast', by([...new Set(panel.map(p => p.name))], (r, name) => r.profile.name === name));
table('Profile', profiles);
console.log('Leave one profile out. Each range gives the minimum and maximum counts over 36 omissions.\n');
line(['Metric', 'Right', 'Wrong', 'Unsure', 'Profiles with any wrong']);
line(['---', '---', '---', '---', '---']);
for (const k of metrics) {
  const total = tally(rows, k);
  const singles = profiles.map(([, group]) => tally(group, k));
  line([k, ...total.map((n, i) => {
    const values = singles.map(counts => n - counts[i]);
    return Math.min(...values) + '–' + Math.max(...values);
  }), singles.filter(counts => counts[1] > 0).length + '/' + profiles.length]);
}
