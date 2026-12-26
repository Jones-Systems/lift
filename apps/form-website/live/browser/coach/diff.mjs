function project(items, operations) {
  let result = [...items];
  for (const op of operations) {
    const index = result.findIndex(item => item.id === op.itemId);
    switch (op.kind) {
      case 'update_minutes': break;
      case 'reorder_items': result = op.itemIds.map(id => result.find(item => item.id === id)); break;
      case 'add_item': result.splice(op.position ?? result.length, 0, op.item); break;
      case 'remove_item': result = result.filter(item => item.id !== op.itemId); break;
      case 'swap_exercise':
        result[index] = { ...result[index], id: op.newItemId ?? op.itemId, exerciseId: op.exerciseId, targetKg: 0 };
        break;
      case 'update_item': {
        const { kind, itemId, ...patch } = op;
        result[index] = { ...result[index], ...patch };
        break;
      }
      default: throw new Error('Unknown plan operation');
    }
  }
  return result;
}

export function computePlanDiff(currentPlan, proposal) {
  const { items, minutes } = currentPlan;
  const operations = proposal.operations ?? [];
  const next = proposal.previewItems ?? project(items, operations);
  const nextMinutes = operations.findLast(op => op.kind === 'update_minutes')?.minutes ?? minutes;
  const original = new Map(items.map((item, i) => [item.id, i]));
  const positions = new Map(next.map((item, i) => [item.id, i]));
  const removed = items.filter(item => !positions.has(item.id));
  // Compare ranks among surviving IDs so insertion/removal alone never implies a move.
  const survivors = items.filter(item => positions.has(item.id));
  const kept = [], changed = [], added = [], reordered = [];
  let rank = 0;
  next.forEach((after, to) => {
    if (!original.has(after.id)) { added.push(after); return; }
    const from = original.get(after.id), before = items[from];
    const fields = Object.keys({ ...before, ...after }).filter(key => before[key] !== after[key]);
    const moved = survivors[rank++].id !== after.id;
    if (moved) reordered.push({ item: after, from, to });
    if (fields.length) changed.push({ before, after, fields });
    else if (!moved) kept.push(after);
  });
  return { kept, changed, added, removed, reordered, next, minutesDelta: nextMinutes - minutes };
}
