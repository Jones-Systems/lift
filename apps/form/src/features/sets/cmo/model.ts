// Turning parts of Form on and off: the parts, what each one does, and the rules all ten versions share.
// Sample data only. Nothing here is stored or sent.

export type PartId = 'coach' | 'community' | 'snacks' | 'body' | 'food' | 'reminders' | 'reports';
/** `quiet` keeps a part where it is and stops its notices. `off` takes it away and stops them too. */
export type Level = 'off' | 'quiet' | 'on';
export type Levels = Readonly<Record<PartId, Level>>;
export type Need = 'notices' | 'camera' | 'invite';
export type Answer = 'unasked' | 'yes' | 'no';

export type Part = Readonly<{
  id: PartId; name: string; /** The name inside a sentence. */ inline: string; /** The name reads as more than one: “Food notes are off”. */ many?: true;
  icon: 'message-circle' | 'users-round' | 'timer' | 'person-standing' | 'square-pen' | 'bell' | 'clipboard-list';
  /** What it does, in one plain line. */ does: string;
  /** Where it shows once it is on. */ place: 'tab' | 'today' | 'history' | 'unseen'; shows: string;
  /** The words of its piece on Today, or of its line where it lives. */ title: string; line: string; act: string;
  /** The most notices it sends in a week when it is on. */ notices: number;
  /** What is already saved there. */ kept: string;
  /** Someone looking for it might type these. */ words: readonly string[];
  need?: Need; /** Never suggested, and off to begin with. */ private?: true;
}>;

export const PARTS: readonly Part[] = [
  { id: 'coach', name: 'Coach', inline: 'Coach', icon: 'message-circle', place: 'tab', shows: 'A Coach tab, and an Ask button while you lift',
    does: 'Answers questions about your workout and changes it when you ask.', title: 'Coach', line: 'Ask about today’s workout', act: 'Ask',
    notices: 1, kept: '3 conversations', words: ['coach', 'ask', 'question', 'advice', 'answer', 'talk', 'explain'] },
  { id: 'community', name: 'Community', inline: 'Community', icon: 'users-round', place: 'tab', shows: 'A Community tab',
    does: 'A small group you join by invitation. You see who lifted this week.', title: 'Community', line: 'Tuesday group, five people', act: 'Open',
    notices: 3, kept: 'Your place in the Tuesday group', words: ['community', 'group', 'people', 'friend', 'friends', 'nobody', 'anyone', 'social', 'company', 'together', 'talk'], need: 'invite', private: true },
  { id: 'snacks', name: 'Exercise snacks', inline: 'Exercise snacks', many: true, icon: 'timer', place: 'today', shows: 'One line on Today',
    does: 'One small movement for a spare minute, on days between workouts.', title: 'A spare minute', line: 'Sit down and stand up slowly, eight times', act: 'Show me',
    notices: 5, kept: '6 you have done', words: ['snack', 'snacks', 'spare minute', 'small thing', 'break', 'between workouts', 'desk'] },
  { id: 'body', name: 'Body and alignment', inline: 'Body and alignment', icon: 'person-standing', place: 'today', shows: 'One line on Today, twice a week',
    does: 'Small, slow work for how you stand and move, and for the smaller muscles.', title: 'Body and alignment', line: 'Shoulder blades, four minutes', act: 'Begin',
    notices: 2, kept: '2 check-ins', words: ['body', 'alignment', 'posture', 'stand', 'shoulder', 'stiff', 'balance', 'small muscles'], need: 'camera', private: true },
  { id: 'food', name: 'Food notes', inline: 'Food notes', many: true, icon: 'square-pen', place: 'today', shows: 'One line on Today',
    does: 'A place to write down what you ate, in your own words. No counting.', title: 'Food notes', line: 'Nothing written yet today', act: 'Write',
    notices: 0, kept: '14 notes', words: ['food', 'eat', 'ate', 'eating', 'meal', 'meals', 'lunch', 'dinner', 'breakfast', 'diet'] },
  { id: 'reminders', name: 'Reminders', inline: 'Reminders', many: true, icon: 'bell', place: 'unseen', shows: 'Nothing on screen. A notice on your lifting days',
    does: 'Tells you on the morning of a lifting day.', title: 'Reminders', line: 'Tuesday and Friday, 7:30 am', act: 'Change',
    notices: 2, kept: 'Tuesday and Friday, 7:30 am', words: ['remind', 'reminder', 'reminders', 'forget', 'notice', 'notices', 'notification', 'alarm', 'nudge'], need: 'notices' },
  { id: 'reports', name: 'Reports', inline: 'Reports', many: true, icon: 'clipboard-list', place: 'history', shows: 'A page at the top of History',
    does: 'One page each Sunday: what you lifted and what changed.', title: 'Your week', line: 'Two workouts, 22 sets', act: 'Read',
    notices: 1, kept: '9 weekly pages', words: ['report', 'reports', 'my week', 'summary', 'progress', 'review', 'results'] },
];
export const PART_IDS: readonly PartId[] = PARTS.map((p) => p.id);
const byId = Object.fromEntries(PARTS.map((p) => [p.id, p])) as Record<PartId, Part>;
export const part = (id: PartId): Part => byId[id];
/** “Coach is”, “Food notes are”, “Coach and Reports are”. */
export const many = (ids: readonly PartId[]) => ids.length > 1 || !!(ids[0] && part(ids[0]).many);
export const are = (ids: readonly PartId[]) => (many(ids) ? 'are' : 'is');

const levels = (on: readonly PartId[]): Levels => Object.fromEntries(PART_IDS.map((id) => [id, on.includes(id) ? 'on' : 'off'])) as Record<PartId, Level>;
/** How Form comes. The three that need something from you first (an invitation, the camera, notices) start off. */
export const NORMAL = levels(['coach', 'snacks', 'food', 'reports']);
export const NOTHING = levels([]);
export const EVERYTHING = levels(PART_IDS);
export { levels as levelsWith };

export type State = Readonly<{
  level: Levels; access: Readonly<Record<Need, Answer>>;
  /** Parts whose saved things were deleted, which only ever happens on its own page. */ deleted: readonly PartId[];
  /** The last change, for the Undo beside it. */ last: null | Readonly<{ text: string; parts: readonly PartId[]; level: Levels }>;
}>;
export const start = (level: Levels = NORMAL, access: Partial<State['access']> = {}): State =>
  ({ level, access: { notices: 'yes', camera: 'unasked', invite: 'unasked', ...access }, deleted: [], last: null });

export type Action =
  | { type: 'set'; part: PartId; level: Level; text?: string }
  | { type: 'all'; level: Levels; text: string }
  | { type: 'answer'; need: Need; answer: Answer }
  | { type: 'undo' } | { type: 'settle' }
  | { type: 'delete'; part: PartId } | { type: 'put-back'; part: PartId }
  | { type: 'load'; state: State };

/** Community needs an invitation before it can open. The others work without what they would like to have. */
export const blocked = (s: State, id: PartId) => part(id).need === 'invite' && s.access.invite !== 'yes';
/** What is saved in a part, if anything is. Nobody has a place in a group they have not joined. */
export const saved = (s: State, id: PartId): string | null => (s.deleted.includes(id) || blocked(s, id) ? null : part(id).kept);
export const isOn = (s: State, id: PartId) => s.level[id] !== 'off';
export const onParts = (s: State) => PARTS.filter((p) => isOn(s, p.id));
export const offParts = (s: State) => PARTS.filter((p) => !isOn(s, p.id));

/** What a part sends in a week: nothing when it is off or quiet, and no notice at all if the phone said no. */
export function noticesFrom(s: State, id: PartId): number { return s.level[id] === 'on' && s.access.notices === 'yes' ? part(id).notices : 0; }
export const noticesAWeek = (s: State) => PART_IDS.reduce((n, id) => n + noticesFrom(s, id), 0);
export type Tab = 'today' | 'workout' | 'history' | 'coach' | 'community';
/** Today, Workout and History never move. Coach and Community come after them. */
export const tabsOf = (level: Levels): readonly Tab[] => ['today', 'workout', 'history', ...(level.coach !== 'off' ? ['coach' as const] : []), ...(level.community !== 'off' ? ['community' as const] : [])];
export const piecesOf = (level: Levels) => PARTS.filter((p) => p.place === 'today' && level[p.id] !== 'off');
export const changed = (a: Levels, b: Levels) => PART_IDS.filter((id) => a[id] !== b[id]);

export function reduce(s: State, a: Action): State {
  switch (a.type) {
    case 'set': {
      if (s.level[a.part] === a.level || (a.level !== 'off' && blocked(s, a.part))) return s;
      const p = part(a.part), word = `${are([a.part])} ${a.level}`;
      return { ...s, level: { ...s.level, [a.part]: a.level }, last: { text: a.text ?? `${p.name} ${word}.`, parts: [a.part], level: s.level } };
    }
    case 'all': {
      const next = Object.fromEntries(PART_IDS.map((id) => [id, a.level[id] !== 'off' && blocked(s, id) ? s.level[id] : a.level[id]])) as Record<PartId, Level>;
      const parts = changed(s.level, next);
      return parts.length ? { ...s, level: next, last: { text: a.text, parts, level: s.level } } : s;
    }
    // A yes or a no is only about the phone or the group. It never switches a part.
    case 'answer': return { ...s, access: { ...s.access, [a.need]: a.answer } };
    case 'undo': return s.last ? { ...s, level: s.last.level, last: null } : s;
    case 'settle': return s.last ? { ...s, last: null } : s;
    case 'delete': return s.deleted.includes(a.part) ? s : { ...s, deleted: [...s.deleted, a.part] };
    case 'put-back': return { ...s, deleted: s.deleted.filter((id) => id !== a.part) };
    case 'load': return a.state;
  }
}

/* ---------------- a sentence about how you use Form (version 4) ---------------- */

export type Heard = Readonly<{ part: PartId; level: Level; because: string }>;
const AWAY = /\b(no|not|nobody|never|none|without|don['’]?t|stop|hide|away|off|less|enough of|tired of)\b/i;
const ONLY = /\b(only|just|nothing but|the rest away|rest off)\b/i;

/** Reads a sentence for words that belong to a part. It works from plain words on the phone and says which word it used. */
export function hear(sentence: string): readonly Heard[] {
  const found = new Map<PartId, Heard>();
  const clauses = sentence.toLowerCase().split(/[.,;]|\band\b|\bbut\b/).map((c) => c.trim()).filter(Boolean);
  for (const clause of clauses) {
    const away = AWAY.test(clause);
    for (const p of PARTS) {
      const word = p.words.find((w) => new RegExp(`\\b${w}\\b`).test(clause));
      if (word) found.set(p.id, { part: p.id, level: away ? 'off' : 'on', because: word });
    }
  }
  if (ONLY.test(sentence)) for (const p of PARTS) if (!found.has(p.id)) found.set(p.id, { part: p.id, level: 'off', because: 'only' });
  return PARTS.flatMap((p) => found.get(p.id) ?? []);
}
/** Parts whose words match what someone types when they look for something. */
export function find(text: string): readonly Part[] {
  const words = text.toLowerCase().split(/[^a-z]+/).filter((w) => w.length > 1);
  return words.length ? PARTS.filter((p) => words.some((w) => p.name.toLowerCase().includes(w) || p.words.some((x) => x.split(' ').some((y) => y.startsWith(w))))) : PARTS;
}

export const listed = (names: readonly string[]) => names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
