import { median, range, tolerance } from './read.mjs';

function rates(rows, limit) {
  const answered = rows.filter(r => Number.isFinite(r.error));
  const errors = answered.map(r => Math.abs(r.error)).sort((a, b) => a - b);
  const correct = errors.filter(e => e <= limit).length;
  return {
    n: rows.length, answers: answered.length, correct,
    yield: correct / rows.length, accuracy: correct / answered.length,
    abstain: 1 - answered.length / rows.length,
    median: median(errors), p90: errors[Math.ceil(0.9 * errors.length) - 1],
    over3: answered.filter(r => r.error > 3).length,
  };
}

const mean = xs => xs.reduce((a, b) => a + b, 0) / xs.length;
function counts(rows, limit) {
  const groups = new Map();
  for (const row of rows) {
    if (!groups.has(row.id)) groups.set(row.id, []);
    groups.get(row.id).push(row);
  }
  const all = [...groups.values()].map(g => rates(g, limit));
  const answering = all.filter(r => r.answers);
  const people = {
    n: all.length, answering: answering.length,
    yield: mean(all.map(r => r.yield)), accuracy: mean(answering.map(r => r.accuracy)),
    abstain: mean(all.map(r => r.abstain)), median: mean(answering.map(r => r.median)),
    yieldMet: all.filter(r => r.yield >= 0.8).length,
    accuracyMet: all.filter(r => r.accuracy >= 0.9).length,
    abstainMet: all.filter(r => r.abstain <= 0.2).length,
    joint: all.filter(r => r.yield >= 0.8 && r.accuracy >= 0.9 && r.abstain <= 0.2).length,
  };
  return { ...rates(rows, limit), people };
}

function evaluate(rows, key) {
  const limit = tolerance[key];
  const errors = rows.map(({ id, truth, reading }) => ({ id, error: reading[key] - truth[key] }));
  const sorted = errors.filter(r => Number.isFinite(r.error)).sort((a, b) => Math.abs(a.error) - Math.abs(b.error));
  const radii = new Map();
  let covered = 0;
  const bounded = rows.map(({ id, truth, reading }) => {
    if (!radii.has(id)) {
      const other = sorted.filter(r => r.id !== id);
      const q = other[Math.ceil(0.95 * other.length) - 1];
      const enough = new Set(other.map(r => r.id)).size >= 60;
      radii.set(id, enough ? Math.ceil(Math.abs(q.error) * 100) / 100 : NaN);
    }
    const interval = range(reading[key], key, radii.get(id));
    if (interval && interval[0] <= truth[key] && truth[key] <= interval[1]) covered++;
    return { id, error: interval ? reading[key] - truth[key] : NaN };
  });
  const valid = [...radii.values()].filter(Number.isFinite);
  const raw = counts(errors, limit);
  const band = counts(bounded, limit);
  const met = r => r.yield >= 0.8 && r.accuracy >= 0.9 && r.abstain <= 0.2;
  const pass = met(band) && met(band.people) && band.people.joint >= 0.8 * band.people.n
    && covered >= 0.9 * band.answers && (key !== 'shin' ||
      (band.median <= 3 && band.people.median <= 3 && band.over3 <= 0.05 * band.answers));
  return { raw, band, covered, radius: valid.length ? [Math.min(...valid), Math.max(...valid)] : null, pass };
}

export function summarize(rows) {
  return Object.fromEntries(Object.keys(tolerance).map(key => [key, evaluate(rows, key)]));
}
