// Drag-to-reorder geometry for the Cues list, from each row's measured slot (its top and height in the list, including a
// "New wording requested" note under it). Pure and free of imports; the two worklet functions also run on the UI thread
// while a row is dragged, so the rows that make room and the drop that follows always agree.

export type Slot = { y: number; height: number };

/**
 * Where a row dragged `dy` points from slot `from` lands: the furthest slot whose midpoint the dragged row's centre has
 * passed. Measured heights, not a fixed row height, so wrapped and large-text cues land where they are dropped.
 */
export function dropIndex(slots: readonly Slot[], from: number, dy: number): number {
  'worklet';
  const self = slots[from];
  if (!self || !Number.isFinite(dy)) return from;
  const centre = self.y + self.height / 2 + dy;
  let to = from;
  if (dy > 0) {
    for (let i = from + 1; i < slots.length; i += 1) {
      const slot = slots[i]!;
      if (centre > slot.y + slot.height / 2) to = i;
      else break;
    }
  } else if (dy < 0) {
    for (let i = from - 1; i >= 0; i -= 1) {
      const slot = slots[i]!;
      if (centre < slot.y + slot.height / 2) to = i;
      else break;
    }
  }
  return to;
}

/** How far the row in slot `index` moves to make room while the row from `from` hovers over `to` (it is `height` tall). */
export function shiftFor(index: number, from: number, to: number, height: number): number {
  'worklet';
  if (from < 0 || to < 0 || index === from) return 0;
  if (from < to && index > from && index <= to) return -height;
  if (to < from && index >= to && index < from) return height;
  return 0;
}

/** The list with the item at `from` moved to `to` (clamped); the same list when nothing moves. */
export function moveItem<T>(list: readonly T[], from: number, to: number): readonly T[] {
  const target = Math.max(0, Math.min(list.length - 1, to));
  if (from < 0 || from >= list.length || target === from) return list;
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(target, 0, item!);
  return next;
}
