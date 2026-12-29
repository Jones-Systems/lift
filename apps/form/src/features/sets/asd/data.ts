// Sample account, plain facts and every rule for the ten "settings, your data, leaving" takes. Pure: no React, no clock, no network.
export type Unit = 'lb' | 'kg';
export type Voice = 'direct' | 'warm' | 'why';
export type Settings = {
  unit: Unit; /** 0 usual, 1 larger, 2 largest. */ text: 0 | 1 | 2; reminders: boolean; remindAt: string; voice: Voice;
  rest: 'sound' | 'buzz' | 'silent'; /** Body numbers, photos and conversations are covered until tapped. */ cover: boolean; /** Coach may use the Apple Health readings. */ coachHealth: boolean;
};
export type SettingKey = keyof Settings;
export const USUAL: Settings = { unit: 'lb', text: 0, reminders: true, remindAt: '7:30 AM', voice: 'why', rest: 'sound', cover: false, coachHealth: true };

export const TEXT_SCALE = [1, 1.18, 1.36] as const;
export const TIMES = ['7:30 AM', '12:00 PM', '5:30 PM'] as const;
export const DAYS = 'Tuesday, Thursday and Saturday';
export const OPTIONS: { [K in SettingKey]: readonly { value: Settings[K]; label: string }[] } = {
  unit: [{ value: 'lb', label: 'Pounds' }, { value: 'kg', label: 'Kilos' }],
  text: [{ value: 0, label: 'Usual' }, { value: 1, label: 'Larger' }, { value: 2, label: 'Largest' }],
  reminders: [{ value: true, label: 'On' }, { value: false, label: 'Off' }],
  remindAt: TIMES.map((value) => ({ value, label: value })),
  voice: [{ value: 'direct', label: 'Short and direct' }, { value: 'warm', label: 'Warm' }, { value: 'why', label: 'Explains why' }],
  rest: [{ value: 'sound', label: 'Sound' }, { value: 'buzz', label: 'Buzz' }, { value: 'silent', label: 'Silent' }],
  cover: [{ value: false, label: 'Showing' }, { value: true, label: 'Covered' }],
  coachHealth: [{ value: true, label: 'Yes' }, { value: false, label: 'No' }],
};
export const NAME: Record<SettingKey, string> = {
  unit: 'Weights', text: 'Text size', reminders: 'Workout reminders', remindAt: 'Reminder time', voice: 'How Coach talks', rest: 'End of rest', cover: 'Body numbers and photos', coachHealth: 'Coach uses Health readings',
};
export function label<K extends SettingKey>(key: K, value: Settings[K]): string { return OPTIONS[key].find((o) => o.value === value)?.label ?? String(value); }

/** The same label inside a sentence. Times keep their capitals. */
export const said = <K extends SettingKey>(key: K, value: Settings[K]): string => (key === 'remindAt' ? label(key, value) : label(key, value).toLowerCase());

/** One line from Coach about the same set, in each way of talking. It shows what the setting does. */
export const COACH_LINE: Record<Voice, (unit: Unit) => string> = {
  direct: (u) => `Goblet squat, ${load(11.34, u)}. Three sets of eight.`,
  warm: (u) => `You finished every set last time. Same ${load(11.34, u)} today, and no need to hurry.`,
  why: (u) => `Same ${load(11.34, u)} today. Two full sessions in a row is when it goes up, and this is the second.`,
};

/* ---------- weights ---------- */
const PER_KG = 2.20462;
/** Form stores kilograms and converts for display, so changing units never rewrites a workout. */
export function load(kg: number, unit: Unit): string {
  if (unit === 'lb') return `${Math.round(kg * PER_KG)} lb`;
  return `${Math.round(kg * 2) / 2} kg`;
}

/* ---------- what Form keeps ---------- */
export type GroupKey = 'workouts' | 'body' | 'photos' | 'coach' | 'health';
export type Place = 'phone' | 'account' | 'apple';
export type Item = { id: string; group: GroupKey; /** Days before today, for sorting and "last three months". */ ago: number; date: string; title: string; detail: (unit: Unit) => string; words: string; lines?: readonly Line[]; note?: string; pages?: number };
export type Line = { name: string; amount: string; kg: number | null };
export const GROUP_KEYS: readonly GroupKey[] = ['workouts', 'body', 'photos', 'coach', 'health'];
export const GROUPS: Record<GroupKey, { name: string; one: string; many: string; place: Place; where: string; use: string; gone: string }> = {
  workouts: { name: 'Workouts', one: 'workout', many: 'workouts', place: 'account', where: 'In your Form account', use: 'So Coach can pick the next weight.', gone: 'Coach starts from the plan alone, without your history.' },
  body: { name: 'Body measurements', one: 'measurement', many: 'measurements', place: 'account', where: 'In your Form account', use: 'So you can see change over time.', gone: 'The body chart in Progress is empty.' },
  photos: { name: 'Photos', one: 'photo', many: 'photos', place: 'phone', where: 'Only on this phone', use: 'So you can compare how you stand.', gone: 'There is nothing to compare with next time.' },
  coach: { name: 'Coach conversations', one: 'conversation', many: 'conversations', place: 'account', where: 'In your Form account', use: 'So you don’t have to repeat yourself.', gone: 'Coach forgets what you told it there.' },
  health: { name: 'Health readings', one: 'kind of Health reading', many: 'kinds of Health reading', place: 'apple', where: 'In Apple Health, with a copy in your Form account', use: 'So Coach can go easier after a short night.', gone: 'Form’s copy goes. Apple Health keeps its own.' },
};
export const countOf = (n: number, group: GroupKey) => `${n} ${n === 1 ? GROUPS[group].one : GROUPS[group].many}`;

const TODAY = Date.UTC(2026, 11, 29), DAY = 86400000;
const WEEKDAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const TODAY_NAME = 'Tuesday, December 29';
export function dayName(ago: number, form: 'long' | 'short' = 'long'): string {
  const d = new Date(TODAY - ago * DAY), w = WEEKDAY[d.getUTCDay()], m = MONTH[d.getUTCMonth()];
  return form === 'long' ? `${w}, ${m} ${d.getUTCDate()}` : `${m.slice(0, 3)} ${d.getUTCDate()}`;
}
export const monthOf = (ago: number) => MONTH[new Date(TODAY - ago * DAY).getUTCMonth()];

export const PLAN: readonly Line[] = [
  { name: 'Goblet squat', amount: '3 sets of 8', kg: 11.34 }, { name: 'Romanian deadlift', amount: '3 sets of 8', kg: 20.41 },
  { name: 'Calf raise', amount: '2 sets of 12', kg: 11.34 }, { name: 'Side plank', amount: '2 sets of 30 seconds', kg: null },
];
const SESSIONS: Record<number, { title: string; lines: readonly Line[] }> = {
  2: { title: 'Lower body', lines: PLAN },
  4: { title: 'Upper body', lines: [{ name: 'Dumbbell bench press', amount: '3 sets of 8', kg: 13.61 }, { name: 'One-arm row', amount: '3 sets of 10', kg: 15.88 }, { name: 'Lateral raise', amount: '2 sets of 12', kg: 4.54 }] },
  6: { title: 'Full body', lines: [{ name: 'Goblet squat', amount: '2 sets of 10', kg: 11.34 }, { name: 'Push-up', amount: '3 sets of 9', kg: null }, { name: 'One-arm row', amount: '2 sets of 10', kg: 15.88 }] },
};
const NOTES: Record<number, string> = { 7: 'Left knee felt stiff on the way down.', 19: 'Short on time, skipped the plank.', 28: 'Knee fine today.', 45: 'Slept badly. Took it easier.' };
const SKIPPED = [5, 33, 47, 68, 89];
function workouts(): Item[] {
  const out: Item[] = [];
  for (let ago = 1; ago <= 118; ago += 1) {
    const session = SESSIONS[new Date(TODAY - ago * DAY).getUTCDay()];
    if (!session || SKIPPED.includes(ago)) continue;
    // Weights were a little lower in the autumn: one dumbbell step for every six weeks back.
    const lines = session.lines.map((l) => ({ ...l, kg: l.kg === null ? null : Math.max(2.27, l.kg - Math.floor(ago / 42) * 2.268) }));
    const mins = 38 + ((ago * 7) % 13), note = NOTES[ago];
    out.push({ id: `w${ago}`, group: 'workouts', ago, date: dayName(ago), title: session.title, lines, note, pages: mins,
      detail: () => `${mins} minutes, ${lines.length} exercises`, words: `${session.title} ${lines.map((l) => l.name).join(' ')} ${note ?? ''} ${dayName(ago)} workout` });
  }
  return out;
}
const measure = (ago: number, title: string, value: (u: Unit) => string): Item => ({ id: `b${ago}${title[0]}`, group: 'body', ago, date: dayName(ago), title, detail: value, words: `${title} body measurement ${dayName(ago)}` });
const waist = (inches: number) => (u: Unit) => (u === 'lb' ? `${inches} in` : `${Math.round(inches * 2.54)} cm`);
const talk = (ago: number, title: string, said: string): Item => ({ id: `c${ago}`, group: 'coach', ago, date: dayName(ago), title, detail: () => said, words: `${title} ${said} coach conversation ${dayName(ago)}` });
const reading = (id: string, title: string, detail: string): Item => ({ id: `h${id}`, group: 'health', ago: 1, date: 'Since September 2', title, detail: () => detail, words: `${title} apple health reading` });
export const ITEMS: readonly Item[] = [
  ...workouts(),
  measure(9, 'Weight', (u) => load(78.5, u)), measure(9, 'Waist', waist(36)), measure(38, 'Weight', (u) => load(79.4, u)), measure(38, 'Waist', waist(36.5)), measure(72, 'Weight', (u) => load(80.3, u)), measure(72, 'Height', (u) => (u === 'lb' ? '5 ft 8 in' : '173 cm')),
  ...[24, 72, 114].flatMap((ago) => ['Front', 'Side', 'Back'].map((view): Item => ({ id: `p${ago}${view}`, group: 'photos', ago, date: dayName(ago), title: view, detail: () => 'Standing', words: `${view} photo picture ${dayName(ago)}` }))),
  talk(7, 'Stiff knee on the stairs', 'My left knee is stiff going down stairs.'), talk(16, 'A shorter week', 'I only have two days this week.'), talk(26, 'Why the weight went up', 'Why am I on 45 pounds now?'), talk(41, 'Knee after a long walk', 'My knee aches after walking.'),
  talk(58, 'Sleep and training days', 'Should I train after a bad night?'), talk(77, 'Sore shoulder', 'My right shoulder is sore overhead.'), talk(96, 'Grip on the row', 'My hand gets tired first.'), talk(112, 'Getting started', 'I haven’t trained in ten years.'),
  reading('sleep', 'Sleep', '118 nights'), reading('heart', 'Resting heart rate', '118 days'), reading('steps', 'Steps', '118 days'),
];

/* ---------- one state for every version ---------- */
export type Method = 'apple' | 'google' | 'text' | 'email' | 'password';
export type Change = { id: number; key: SettingKey; from: Settings[SettingKey]; to: Settings[SettingKey]; /** Choosing a time turned reminders back on. */ woke?: boolean };
export type Copy = 'none' | 'making' | 'ready' | 'failed' | 'saved';
export type State = {
  settings: Settings; changes: readonly Change[]; next: number; removed: readonly string[];
  copy: Copy; /** Groups left out of the copy on purpose. */ leftOut: readonly GroupKey[];
  otherDevices: boolean; signedIn: boolean;
  /** Null until someone asks. Stage 0 closed and starting, 1 partly deleted, 2 everything Form can delete is deleted. */
  deletion: null | { stage: 0 | 1 | 2 }; /** A day chosen for deleting. Nothing is deleted before it. */ leaveOn: string | null;
};
export const START: State = { settings: USUAL, changes: [], next: 1, removed: [], copy: 'none', leftOut: [], otherDevices: true, signedIn: true, deletion: null, leaveOn: null };

export type Action =
  | { do: 'set'; key: SettingKey; to: Settings[SettingKey] } | { do: 'undo'; id: number }
  | { do: 'remove'; ids: readonly string[] } | { do: 'putBack'; ids: readonly string[] }
  | { do: 'copy'; to: Copy } | { do: 'leaveOut'; group: GroupKey }
  | { do: 'signOutOthers' } | { do: 'signOut' } | { do: 'signIn' }
  | { do: 'delete' } | { do: 'check' } | { do: 'leaveOn'; day: string | null } | { do: 'load'; state: State };

export function reduce(s: State, a: Action): State {
  switch (a.do) {
    case 'set': {
      // Choosing a time only makes sense with reminders on, so it turns them on.
      const from = s.settings[a.key], woke = a.key === 'remindAt' && !s.settings.reminders;
      if (from === a.to && !woke) return s;
      return { ...s, settings: { ...s.settings, [a.key]: a.to, ...(woke ? { reminders: true } : {}) }, changes: [...s.changes, { id: s.next, key: a.key, from, to: a.to, woke }], next: s.next + 1 };
    }
    case 'undo': {
      const change = s.changes.find((c) => c.id === a.id);
      if (!change) return s;
      // Only the setting's newest change decides its value. Undoing an older one just drops it from the list.
      const newest = [...s.changes].reverse().find((c) => c.key === change.key);
      const settings = newest?.id === change.id ? { ...s.settings, [change.key]: change.from, ...(change.woke ? { reminders: false } : {}) } : s.settings;
      return { ...s, settings, changes: s.changes.filter((c) => c.id !== a.id) };
    }
    case 'remove': return { ...s, removed: [...new Set([...s.removed, ...a.ids])] };
    case 'putBack': return { ...s, removed: s.removed.filter((id) => !a.ids.includes(id)) };
    case 'copy': return { ...s, copy: a.to };
    // A copy already made no longer matches once the choice changes.
    case 'leaveOut': return { ...s, copy: 'none', leftOut: s.leftOut.includes(a.group) ? s.leftOut.filter((g) => g !== a.group) : [...s.leftOut, a.group] };
    case 'signOutOthers': return { ...s, otherDevices: false };
    case 'signOut': return { ...s, signedIn: false };
    case 'signIn': return s.deletion ? s : { ...s, signedIn: true };
    // Deleting closes the account at once, everywhere, and can't be taken back.
    case 'delete': return s.deletion ? s : { ...s, deletion: { stage: 0 }, signedIn: false, otherDevices: false, leaveOn: null };
    case 'check': return s.deletion && s.deletion.stage < 2 ? { ...s, deletion: { stage: (s.deletion.stage + 1) as 1 | 2 } } : s;
    case 'leaveOn': return { ...s, leaveOn: a.day };
    case 'load': return a.state;
  }
}
export const kept = (s: State, group?: GroupKey) => ITEMS.filter((i) => (!group || i.group === group) && !s.removed.includes(i.id));
/** The newest change to one setting, so its Undo can sit beside it. */
export const lastChange = (s: State, ...keys: SettingKey[]) => [...s.changes].reverse().find((c) => keys.includes(c.key)) ?? null;
export function find(s: State, words: string): Item[] {
  const all = words.toLowerCase().split(/\s+/).filter(Boolean);
  return all.length === 0 ? [] : kept(s).filter((i) => all.every((w) => `${i.words} ${GROUPS[i.group].name}`.toLowerCase().includes(w.replace(/s$/, ''))));
}

/* ---------- the copy ---------- */
/** One workout as a sentence a person can read, the way the diary file prints it. */
export function diaryLines(item: Item, unit: Unit): string[] {
  return (item.lines ?? []).map((l) => `${l.name}, ${l.amount}${l.kg === null ? '' : ` with ${load(l.kg, unit)}`}.`);
}
export function sheetRows(s: State): string[][] {
  const unit = s.settings.unit;
  return kept(s, 'workouts').flatMap((i) => (i.lines ?? []).map((l) => [dayName(i.ago, 'short'), l.name, l.amount, l.kg === null ? 'Body weight' : load(l.kg, unit)]));
}

/* ---------- leaving: only what Form can truthfully say ---------- */
export const LEAVE = {
  goes: ['Your name, email address and sign-in', 'Your profile, plans and workouts', 'Body measurements and photos in Form', 'Coach conversations', 'The copy of your Apple Health readings'],
  stays: [
    { title: 'A record that an account was deleted', detail: 'It has an account number, not your name or email address.' },
    { title: 'Purchase records, if you bought anything', detail: 'They stay linked to that account number.' },
    { title: 'Counts of recent sign-in attempts', detail: 'Counted by network address.' },
    { title: 'Older server backups', detail: 'There is no set date for clearing them yet.' },
  ],
  untouched: ['Apple Health keeps its own readings.', 'Sets another phone never sent stay on that phone.'],
  final: 'This is permanent. Once you confirm, you can’t undo it or sign back in.',
  billing: 'Deleting your account doesn’t cancel a membership. Apple bills it, so cancel it with Apple.',
  time: 'It can take a while. We don’t have an exact time to give you.',
} as const;
export const SUBSCRIPTIONS = 'https://apps.apple.com/account/subscriptions';
export const REQUEST = 'DR-4471-20';
export type Progress = { title: string; state: 'done' | 'working' | 'kept' };
export function progress(stage: 0 | 1 | 2): Progress[] {
  const at = (needs: number): Progress['state'] => (stage >= needs ? 'done' : 'working');
  return [
    { title: 'Account closed on every device', state: 'done' }, { title: 'Name, email and sign-in', state: at(1) }, { title: 'Profile, plans and workouts', state: at(1) },
    { title: 'Body measurements and photos', state: at(2) }, { title: 'Coach conversations', state: at(2) }, { title: 'Copied Health readings', state: at(2) }, { title: 'Older server backups', state: 'kept' },
  ];
}
export const STAGE_TITLE = ['Your account is closed', 'Part of your data is deleted', 'Your data is deleted'] as const;
export const STAGE_BODY = ['Deleting has started. ' + LEAVE.time, 'The rest is still being deleted. ' + LEAVE.time, 'Everything Form can delete is gone. Older server backups have no set clearing date yet.'] as const;

export const SIGN_IN: Record<Method, { by: string; act: string; how: string }> = {
  apple: { by: 'You sign in with Apple', act: 'Confirm with Apple', how: 'Apple asks for your face, fingerprint or passcode.' },
  google: { by: 'You sign in with Google', act: 'Confirm with Google', how: 'Google asks you to sign in once more.' },
  text: { by: 'You sign in with a texted code', act: 'Text me a code', how: 'We text a code to the number ending in 42.' },
  email: { by: 'You sign in with an emailed code', act: 'Email me a code', how: 'We email a code to the address on your account.' },
  password: { by: 'You sign in with a password', act: 'Use my password', how: 'Enter the password for this account.' },
};
export const SAMPLE_CODE = '482913';
export const codeMatches = (typed: string) => typed.replace(/\D/g, '') === SAMPLE_CODE;
