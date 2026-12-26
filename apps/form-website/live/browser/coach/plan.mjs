import { computePlanDiff } from './diff.mjs';

export function planView(el, names, unit) {
  const name = item => item.exerciseName ?? names.get(item.exerciseId) ??
    (item.exerciseId.startsWith('cx_') ? 'Custom exercise' : item.exerciseId.replaceAll('-', ' '));

  function row(item, position) {
    const reps = item.repMin === item.repMax ? item.repMin : item.repMin + '–' + item.repMax;
    const load = unit === 'lb' ? Number((item.targetKg / 0.45359237).toFixed(2)) : item.targetKg;
    const line = el('li', '', 'fc-row');
    const details = el('div');
    const sets = item.setTarget + (item.setTarget === 1 ? ' set' : ' sets');
    const target = load ? load + ' ' + unit : 'No target load';
    details.append(el('strong', name(item)), el('p', sets + ' × ' + reps + ' reps · ' + target, 'fc-meta'));
    line.append(el('span', String(position + 1), 'fc-number'), details);
    return line;
  }

  function list(items) {
    const rows = el('ol', '', 'fc-list');
    items.forEach((item, index) => rows.append(row(item, index)));
    return rows;
  }

  function compare(card, plan, proposal) {
    const diff = computePlanDiff(plan, proposal);
    const kept = new Set(diff.kept.map(item => item.id));
    const sides = el('div', '', 'fc-compare');
    function side(label, minutes, items) {
      const column = el('section');
      column.append(el('h3', label), el('p', minutes + ' minutes', diff.minutesDelta ? 'fc-duration' : 'fc-meta'));
      const rows = el('ol', '', 'fc-list');
      items.forEach((item, index) => {
        if (kept.has(item.id)) return;
        const line = row(item, index);
        line.append(el('span', 'Changed', 'fc-badge'));
        rows.append(line);
      });
      column.append(rows);
      sides.append(column);
    }
    side('Before', plan.minutes, plan.items);
    side('After', plan.minutes + diff.minutesDelta, diff.next);
    card.append(el('strong', plan.name), sides);
    if (kept.size) {
      const fold = el('details');
      fold.append(el('summary', kept.size + (kept.size === 1 ? ' exercise stays' : ' exercises stay') + ' the same'),
        el('p', diff.kept.map(name).join(', '), 'fc-meta'));
      card.append(fold);
    }
    card.append(el('p', proposal.why));
  }
  return { name, list, compare };
}
