// The plan editor's draft: name, length and movements, the rules around them, and the geometry of a drag. Pure: type-only
// imports, so a unit test loads this file as it is. Nothing here sends a request; the editor decides when a save happens.
import type { Plan, PlanItem } from '../../api/domain';

export type PlanDraft = { name: string; minutes: number; items: PlanItem[] };

export const NAME_MAX = 100;
export const MINUTES_MIN = 5;
export const MINUTES_MAX = 180;
export const MINUTES_STEP = 5;
export const LENGTH_PRESETS = [20, 30, 45, 60] as const;
export const NEW_PLAN_NAME = 'New plan';

const clampMinutes = (minutes: number) => Math.min(MINUTES_MAX, Math.max(MINUTES_MIN, Math.round(minutes)));

/** An existing plan is shown exactly as saved. A new one starts as "New plan" at the default length, kept in range. */
export function draftFrom(plan: Plan | null, defaultMinutes: number): PlanDraft {
  if (plan) return { name: plan.name, minutes: plan.minutes, items: [...plan.items] };
  return { name: NEW_PLAN_NAME, minutes: clampMinutes(defaultMinutes), items: [] };
}

export function nameError(name: string): 'name_missing' | null {
  return name.trim().length === 0 ? 'name_missing' : null;
}

/** One step on the 5-minute grid. A length off the grid (32) snaps to the next grid line in that direction (35, 30). */
export function stepMinutes(minutes: number, delta: -1 | 1): number {
  const next = delta > 0
    ? (Math.floor(minutes / MINUTES_STEP) + 1) * MINUTES_STEP
    : (Math.ceil(minutes / MINUTES_STEP) - 1) * MINUTES_STEP;
  return Math.min(MINUTES_MAX, Math.max(MINUTES_MIN, next));
}

/** Moves one movement to a new position, clamped to the list. The same array comes back when nothing moves. */
export function moveItem(items: PlanItem[], from: number, to: number): PlanItem[] {
  if (!Number.isInteger(from) || from < 0 || from >= items.length) return items;
  const target = Math.min(items.length - 1, Math.max(0, Math.round(to)));
  if (target === from) return items;
  const next = [...items];
  const [moved] = next.splice(from, 1);
  next.splice(target, 0, moved);
  return next;
}

/**
 * Puts another movement in the same position with a new id. Sets and reps stay; the weight stays only for the same
 * movement, because a target for one lift says nothing about another.
 */
export function swapItem(items: PlanItem[], itemId: string, exerciseId: string, newId: string): PlanItem[] {
  return items.map((item) => (item.id === itemId
    ? { ...item, id: newId, exerciseId, targetKg: item.exerciseId === exerciseId ? item.targetKg : 0 }
    : item));
}

const sameItems = (a: readonly PlanItem[], b: readonly PlanItem[]) => JSON.stringify(a) === JSON.stringify(b);

/** Unsaved changes. A new plan counts only once it has a movement, so leaving an empty one asks nothing. */
export function isDirty(original: Plan | null, draft: PlanDraft): boolean {
  if (!original) return draft.items.length >= 1;
  return draft.name.trim() !== original.name || draft.minutes !== original.minutes || !sameItems(original.items, draft.items);
}

/** Only what changed, so a field the person never touched is never sent. The name is trimmed. */
export function planPatch(original: Plan, draft: PlanDraft): Partial<Pick<Plan, 'name' | 'minutes' | 'items'>> {
  const patch: Partial<Pick<Plan, 'name' | 'minutes' | 'items'>> = {};
  const name = draft.name.trim();
  if (name !== original.name) patch.name = name;
  if (draft.minutes !== original.minutes) patch.minutes = draft.minutes;
  if (!sameItems(original.items, draft.items)) patch.items = draft.items.map((item) => ({ ...item }));
  return patch;
}

/** Everything a new plan is created with. The name is trimmed. */
export function createFields(draft: PlanDraft): Pick<Plan, 'name' | 'minutes' | 'items'> {
  return { name: draft.name.trim(), minutes: draft.minutes, items: draft.items.map((item) => ({ ...item })) };
}

/** Puts a removed movement back where it was, or last if the list is now shorter. Nothing changes if it is already there. */
export function restoreItem(items: PlanItem[], item: PlanItem, index: number): PlanItem[] {
  if (items.some((entry) => entry.id === item.id)) return items;
  const at = Math.min(items.length, Math.max(0, Math.round(Number.isFinite(index) ? index : items.length)));
  return [...items.slice(0, at), item, ...items.slice(at)];
}

export type DraftChanges = { name: string | null; minutes: number | null; added: number; removed: number; edited: number; reordered: boolean };

const sameItem = (a: PlanItem, b: PlanItem) => a.exerciseId === b.exerciseId && a.setTarget === b.setTarget
  && a.repMin === b.repMin && a.repMax === b.repMax && a.targetKg === b.targetKg;

/**
 * What a discard would throw away: a new name or length, and how many movements were added, removed or edited, and
 * whether the ones that stayed were put in another order. A swap is a removal and an addition (it has a new id).
 */
export function draftChanges(original: Plan | null, draft: PlanDraft): DraftChanges {
  const before = original?.items ?? [];
  const was = new Map(before.map((item) => [item.id, item]));
  const now = new Set(draft.items.map((item) => item.id));
  const kept = draft.items.filter((item) => was.has(item.id));
  const name = draft.name.trim();
  return {
    name: original && name !== original.name ? name : null,
    minutes: original && draft.minutes !== original.minutes ? draft.minutes : null,
    added: draft.items.length - kept.length,
    removed: before.filter((item) => !now.has(item.id)).length,
    edited: kept.filter((item) => !sameItem(was.get(item.id) as PlanItem, item)).length,
    reordered: before.filter((item) => now.has(item.id)).map((item) => item.id).join('\n') !== kept.map((item) => item.id).join('\n'),
  };
}

/* ---------------- drag geometry ----------------
 * A dragged row is compared with the rows it passes using their real, measured size, so a long name that wraps or
 * large text never throws the drop position off. Every function here is a worklet: the drag runs them on the UI
 * thread while the finger moves, and a unit test runs them as plain functions.
 */

/** A row's top within the list and its height, in points. */
export type RowBox = { readonly y: number; readonly height: number };

/** Layout can report edges a fraction of a point apart; closer than this counts as touching. */
const SUBPIXEL = 0.5;

function usable(box: RowBox | null | undefined): box is RowBox {
  'worklet';
  return !!box && Number.isFinite(box.y) && Number.isFinite(box.height) && box.height > 0;
}

/**
 * Where every row sits. When every row has been measured, in order, the measurements are used as they are. Otherwise
 * the rows are stacked from the top: a measured row keeps its height and the others take the average measured height,
 * or `fallback` when nothing has been measured yet.
 */
export function rowBounds(boxes: readonly (RowBox | null | undefined)[], count: number, fallback: number): RowBox[] {
  'worklet';
  const n = Math.max(0, Math.floor(count));
  let measured = 0;
  let total = 0;
  let ordered = true;
  for (let i = 0; i < n; i++) {
    const box = boxes[i];
    if (!usable(box)) continue;
    measured += 1;
    total += box.height;
    const previous = boxes[i - 1];
    if (i > 0 && usable(previous) && box.y + SUBPIXEL < previous.y + previous.height) ordered = false;
  }
  const out: RowBox[] = [];
  if (measured === n && ordered) {
    for (let i = 0; i < n; i++) {
      const box = boxes[i] as RowBox;
      out.push({ y: box.y, height: box.height });
    }
    return out;
  }
  const estimate = measured > 0 ? total / measured : fallback > 0 ? fallback : 1;
  let y = 0;
  for (let i = 0; i < n; i++) {
    const box = boxes[i];
    const height = usable(box) ? box.height : estimate;
    out.push({ y, height });
    y += height;
  }
  return out;
}

/**
 * Keeps a dragged row inside the list: its top no higher than the first row's top and its bottom no lower than the
 * last row's bottom.
 */
export function clampDrag(bounds: readonly RowBox[], from: number, dy: number): number {
  'worklet';
  const row = bounds[from];
  const first = bounds[0];
  const last = bounds[bounds.length - 1];
  if (!row || !first || !last || !Number.isFinite(dy)) return 0;
  const min = first.y - row.y;
  const max = last.y + last.height - (row.y + row.height);
  return Math.min(max, Math.max(min, dy));
}

/**
 * The position a dragged row takes if it is let go now. A row below steps up once the dragged row's bottom edge
 * passes its middle; a row above steps down once the dragged row's top edge passes its middle. For rows of one height
 * that is the nearest position; for rows of different heights it follows each row's real size.
 */
export function dropIndex(bounds: readonly RowBox[], from: number, dy: number): number {
  'worklet';
  const n = bounds.length;
  if (!Number.isInteger(from) || from < 0 || from >= n || !Number.isFinite(dy) || dy === 0) return from;
  const top = bounds[from].y + dy;
  const bottom = top + bounds[from].height;
  let to = from;
  if (dy > 0) {
    for (let i = from + 1; i < n && bottom > bounds[i].y + bounds[i].height / 2; i++) to = i;
  } else {
    for (let i = from - 1; i >= 0 && top < bounds[i].y + bounds[i].height / 2; i--) to = i;
  }
  return to;
}

/** The room a dragged row takes in the list: its height and the gap to the next row. */
export function slotPitch(bounds: readonly RowBox[], from: number): number {
  'worklet';
  const row = bounds[from];
  if (!row) return 0;
  const next = bounds[from + 1];
  const previous = bounds[from - 1];
  const gap = next ? next.y - (row.y + row.height) : previous ? row.y - (previous.y + previous.height) : 0;
  return row.height + Math.max(0, gap);
}

/** How far row `index` steps aside, up (negative) or down, while row `from` is held over position `to`. */
export function shiftFor(bounds: readonly RowBox[], index: number, from: number, to: number): number {
  'worklet';
  if (from < 0 || from >= bounds.length || index === from || to === from) return 0;
  if (from < to && index > from && index <= to) return -slotPitch(bounds, from);
  if (to < from && index >= to && index < from) return slotPitch(bounds, from);
  return 0;
}

/** How far from where it started a dragged row comes to rest when it is let go over position `to`. */
export function settleOffset(bounds: readonly RowBox[], from: number, to: number): number {
  'worklet';
  const row = bounds[from];
  const target = bounds[to];
  if (!row || !target || from === to) return 0;
  return to > from ? target.y + target.height - row.height - row.y : target.y - row.y;
}
