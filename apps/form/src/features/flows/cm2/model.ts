// What this flow remembers and how each action changes it. Plain functions, so the main path can be checked without a screen.
import { GROUPS, ME, MOVES, suggestDay, type Attachment, type DayId, type Exercise, type GroupId, type Item, type Message, type Workout } from './data';

export type Draft = { text: string; attach: Exercise | Workout | null; replyTo: string | null; editing: string | null };
export type Logged = { reps: number; weight: number | null };
export type Attempt = { items: readonly Item[]; at: number; /** Sets done, for each exercise. */ sets: readonly (readonly Logged[])[]; done: boolean };
export type MuteLength = 'hour' | 'morning' | 'always';
export type Notify = 'all' | 'replies' | 'none';
export type Flow = {
  group: GroupId; /** Sets just cleared, kept so they can come back. */ cleared: Record<string, Attempt>;
  messages: Record<GroupId, readonly Message[]>;
  drafts: Record<GroupId, Draft>;
  /** Shared things that went into the person's own plan, by message. */ added: Record<string, { day: DayId; items: readonly Item[] }>;
  attempts: Record<string, Attempt>;
  /** Exercises left out of a shared workout, by message. */ leftOut: Record<string, readonly number[]>;
  openReplies: readonly string[];
  muted: Partial<Record<GroupId, MuteLength>>; notify: Record<GroupId, Notify>;
  hiddenPeople: readonly string[]; reported: Record<string, string>; /** Hidden messages the person chose to look at anyway. */ shown: readonly string[];
  removed: Record<string, true>; seen: readonly GroupId[]; left: readonly GroupId[]; count: number;
};
export type Action =
  | { do: 'open'; group: GroupId }
  | { do: 'draft'; patch: Partial<Draft> }
  | { do: 'send' } | { do: 'ask'; text: string; options: readonly string[]; about?: Item }
  | { do: 'answer'; id: string; option: number; who?: string }
  | { do: 'replies'; id: string; open?: boolean }
  | { do: 'add'; id: string; day?: DayId } | { do: 'unadd'; id: string }
  | { do: 'leaveOut'; id: string; index: number }
  | { do: 'start'; id: string } | { do: 'goto'; id: string; at: number } | { do: 'log'; id: string; set: Logged } | { do: 'unlog'; id: string } | { do: 'finish'; id: string } | { do: 'forget'; id: string } | { do: 'restore'; id: string }
  | { do: 'mute'; length: MuteLength | null } | { do: 'notify'; value: Notify }
  | { do: 'hidePerson'; who: string; hide: boolean } | { do: 'report'; id: string; reason: string | null } | { do: 'show'; id: string; show: boolean }
  | { do: 'remove'; id: string; removed: boolean } | { do: 'membership'; group: GroupId; left: boolean };

export const emptyDraft: Draft = { text: '', attach: null, replyTo: null, editing: null };
export const initialFlow: Flow = {
  group: 'morning', cleared: {},
  messages: Object.fromEntries(GROUPS.map((g) => [g.id, g.messages])) as Flow['messages'],
  drafts: { morning: emptyDraft, home: emptyDraft, back: emptyDraft },
  added: {}, attempts: {}, leftOut: {}, openReplies: [], muted: {}, notify: { morning: 'all', home: 'all', back: 'all' },
  hiddenPeople: [], reported: {}, shown: [], removed: {}, seen: [], left: [], count: 0,
};

const without = <T,>(map: Record<string, T>, id: string): Record<string, T> => Object.fromEntries(Object.entries(map).filter(([key]) => key !== id));
const toggle = <T,>(list: readonly T[], x: T, on: boolean): readonly T[] => (on ? (list.includes(x) ? list : [...list, x]) : list.filter((y) => y !== x));
export const findMessage = (s: Flow, id: string): Message | undefined => Object.values(s.messages).flat().find((m) => m.id === id);
/** What a shared exercise or workout asks you to do, without anything you left out. */
export function itemsOf(s: Flow, id: string): readonly Item[] {
  const a = findMessage(s, id)?.attach;
  if (a?.kind === 'exercise') return [{ move: a.move, sets: a.sets, reps: a.reps }];
  if (a?.kind === 'question') return a.about ? [a.about] : [];
  return a ? a.items.filter((_, i) => !s.leftOut[id]?.includes(i)) : [];
}
const change = (s: Flow, id: string, fn: (m: Message) => Message): Flow => ({ ...s, messages: Object.fromEntries(Object.entries(s.messages).map(([g, list]) => [g, list.map((m) => (m.id === id ? fn(m) : m))])) as Record<string, readonly Message[]> as Flow['messages'] });
const post = (s: Flow, text: string, attach?: Attachment): Flow => ({
  ...s, count: s.count + 1,
  messages: { ...s.messages, [s.group]: [...s.messages[s.group], { id: `me${s.count + 1}`, from: ME, day: 'Today', when: 'Now', text, attach, replies: [] }] },
});
export const canSend = (d: Draft) => d.text.trim().length > 0 || (d.attach !== null && !d.replyTo);

export function reduce(s: Flow, a: Action): Flow {
  const draft = s.drafts[s.group], withDraft = (d: Draft, from: Flow = s): Flow => ({ ...from, drafts: { ...from.drafts, [from.group]: d } });
  switch (a.do) {
    case 'open': return { ...s, group: a.group, seen: toggle(s.seen, s.group, true) };
    case 'draft': return withDraft({ ...draft, ...a.patch });
    case 'send': {
      if (!canSend(draft)) return s;
      const text = draft.text.trim();
      if (draft.editing) return withDraft(emptyDraft, change(s, draft.editing, (m) => ({ ...m, text, edited: true })));
      if (draft.replyTo) {
        const next = change(s, draft.replyTo, (m) => ({ ...m, replies: [...m.replies, { id: `r-me${s.count + 1}`, from: ME, when: 'Now', text }] }));
        return withDraft(emptyDraft, { ...next, count: s.count + 1, openReplies: toggle(s.openReplies, draft.replyTo, true) });
      }
      return withDraft(emptyDraft, post(s, text, draft.attach ?? undefined));
    }
    case 'ask': return post(s, a.text.trim(), { kind: 'question', options: a.options, answers: {}, about: a.about });
    case 'answer': return change(s, a.id, (m) => {
      if (m.attach?.kind !== 'question') return m;
      const who = a.who ?? ME, same = m.attach.answers[who] === a.option;
      return { ...m, attach: { ...m.attach, answers: same ? without(m.attach.answers, who) : { ...m.attach.answers, [who]: a.option } } };
    });
    case 'replies': return { ...s, openReplies: toggle(s.openReplies, a.id, a.open ?? !s.openReplies.includes(a.id)) };
    case 'add': {
      const attach = findMessage(s, a.id)?.attach; if (!attach) return s;
      const shared: Exercise | Workout | null = attach.kind === 'question' ? (attach.about ? { kind: 'exercise', ...attach.about } : null) : attach; if (!shared) return s;
      return { ...s, added: { ...s.added, [a.id]: { day: a.day ?? suggestDay(shared), items: itemsOf(s, a.id) } } };
    }
    case 'unadd': return { ...s, added: without(s.added, a.id) };
    case 'leaveOut': {
      const now = s.leftOut[a.id] ?? [], next = { ...s, leftOut: { ...s.leftOut, [a.id]: toggle(now, a.index, !now.includes(a.index)) } };
      // The last exercise stays: a workout with nothing in it cannot be added or started.
      if (!itemsOf(next, a.id).length) return s;
      return s.added[a.id] ? { ...next, added: { ...s.added, [a.id]: { ...s.added[a.id], items: itemsOf(next, a.id) } } } : next;
    }
    case 'start': {
      const old = s.attempts[a.id]; if (old && !old.done) return s;
      const items = itemsOf(s, a.id); return { ...s, cleared: without(s.cleared, a.id), attempts: { ...s.attempts, [a.id]: { items, at: 0, sets: items.map(() => []), done: false } } };
    }
    case 'goto': case 'log': case 'unlog': case 'finish': {
      const t = s.attempts[a.id]; if (!t) return s;
      const next: Attempt = a.do === 'goto' ? { ...t, at: a.at } : a.do === 'finish' ? { ...t, done: true }
        : { ...t, sets: t.sets.map((list, i) => (i !== t.at ? list : a.do === 'log' ? [...list, a.set] : list.slice(0, -1))) };
      return { ...s, attempts: { ...s.attempts, [a.id]: next } };
    }
    case 'forget': return s.attempts[a.id] ? { ...s, attempts: without(s.attempts, a.id), cleared: { ...s.cleared, [a.id]: s.attempts[a.id] } } : s;
    case 'restore': return s.cleared[a.id] ? { ...s, attempts: { ...s.attempts, [a.id]: s.cleared[a.id] }, cleared: without(s.cleared, a.id) } : s;
    case 'mute': { const muted = { ...s.muted }; if (a.length) muted[s.group] = a.length; else delete muted[s.group]; return { ...s, muted }; }
    case 'notify': return { ...s, notify: { ...s.notify, [s.group]: a.value } };
    case 'hidePerson': return { ...s, hiddenPeople: toggle(s.hiddenPeople, a.who, a.hide), shown: [] };
    case 'report': return { ...s, reported: a.reason ? { ...s.reported, [a.id]: a.reason } : without(s.reported, a.id), shown: toggle(s.shown, a.id, false) };
    case 'show': return { ...s, shown: toggle(s.shown, a.id, a.show) };
    case 'remove': return { ...s, removed: a.removed ? { ...s.removed, [a.id]: true } : without(s.removed, a.id) };
    case 'membership': return { ...s, left: toggle(s.left, a.group, a.left) };
  }
}

export const setsDone = (t: Attempt | undefined): number => t?.sets.reduce((n, list) => n + list.length, 0) ?? 0;
export const setsPlanned = (t: Attempt): number => t.items.reduce((n, i) => n + i.sets, 0);
/** The numbers to begin the next set with: your last set today, or your own last time. Never the other person's weight. */
export function nextSet(t: Attempt): Logged {
  const done = t.sets[t.at], last = done[done.length - 1], plan = t.items[t.at];
  return last ?? { reps: plan.reps, weight: MOVES[plan.move].last };
}
/** An exercise named in the text, so it can be attached without looking for it. */
export function mentioned(text: string) {
  const low = text.toLowerCase().replaceAll('-', ' ');
  return Object.values(MOVES).find((m) => low.includes(m.name.toLowerCase().replaceAll('-', ' '))) ?? null;
}
