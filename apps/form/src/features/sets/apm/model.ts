// What Form may know about each permission, and nothing more. Pure, so the test and all ten versions share one truth:
// an iPhone asks once; a "no" can only be changed in iPhone Settings; and for Apple Health Form can only tell that
// something readable came back, or that nothing did. It never learns why.
export type Kind = 'health' | 'camera' | 'mic' | 'notify';
export type Asked = 'unasked' | 'on' | 'off';
export type HealthType = 'sleep' | 'workouts' | 'weight' | 'heart';
export type Row = 'camera' | 'speech' | 'mic' | 'notify';
export const KINDS: readonly Kind[] = ['health', 'camera', 'mic', 'notify'];
export const HEALTH: readonly HealthType[] = ['sleep', 'workouts', 'weight', 'heart'];

export type State = {
  phone: Record<Row, Asked>;
  /** `shared` is the iPhone's own secret. Only `found` below may read it, and it answers the way Apple Health does. */
  health: { asked: readonly HealthType[]; shared: readonly HealthType[]; recent: boolean };
  /** Form's own switch, so a person can stop something without leaving the app. */
  use: Record<Kind, boolean>;
  /** The iPhone's question on screen. Dictation needs two: turning speech into words, then the microphone. */
  question: null | { kind: Kind; row: Row | 'health' | 'history'; types: readonly HealthType[]; picked: readonly HealthType[] };
  /** iPhone Settings is open, reached from this feature. */
  trip: null | { kind: Kind; changed: boolean };
  /** What the last question or trip led to. A version says it once, in its own place. */
  news: null | { kind: Kind; from: 'question' | 'trip'; result: Status; changed: boolean };
  said: null | { text: string; before: Pick<State, 'phone' | 'health' | 'use'> };
};
/** `resting`: the iPhone would let Form, and Form isn't using it. `nothing`: Health was asked and nothing readable came back. */
export type Status = 'unasked' | 'on' | 'resting' | 'off' | 'nothing';

export const START: State = {
  phone: { camera: 'unasked', speech: 'unasked', mic: 'unasked', notify: 'unasked' },
  health: { asked: [], shared: [], recent: false },
  use: { health: false, camera: false, mic: false, notify: false }, question: null, trip: null, news: null, said: null,
};
/** This sample person has no heart rate recorded, so it stays empty whether or not it is shared. */
const RECORDED: readonly HealthType[] = ['sleep', 'workouts', 'weight'];

export function found(s: State, type: HealthType): 'notAsked' | 'found' | 'nothing' {
  if (!s.health.asked.includes(type)) return 'notAsked';
  return s.health.shared.includes(type) && RECORDED.includes(type) ? 'found' : 'nothing';
}
/** For Health, the types this is about. Most pages talk about sleep, so that is what counts unless they say otherwise. */
export function statusOf(s: State, kind: Kind, types: readonly HealthType[] = ['sleep']): Status {
  if (kind === 'health') {
    if (!types.some((t) => s.health.asked.includes(t))) return 'unasked';
    if (!types.some((t) => found(s, t) === 'found')) return 'nothing';
    return s.use.health ? 'on' : 'resting';
  }
  const rows: readonly Row[] = kind === 'mic' ? ['speech', 'mic'] : [kind];
  if (rows.some((r) => s.phone[r] === 'off')) return 'off';
  if (rows.some((r) => s.phone[r] === 'unasked')) return 'unasked';
  return s.use[kind] ? 'on' : 'resting';
}
export const works = (s: State, kind: Kind, types?: readonly HealthType[]): boolean => statusOf(s, kind, types) === 'on';
/** The iPhone still has a question to show for this. After it has been answered, only iPhone Settings can change it. */
export function canAsk(s: State, kind: Kind, types: readonly HealthType[] = HEALTH): boolean {
  return kind === 'health' ? types.some((t) => !s.health.asked.includes(t)) : statusOf(s, kind) === 'unasked';
}

export type Action =
  | { type: 'ask'; kind: Kind; types?: readonly HealthType[] } | { type: 'pick'; health: HealthType } | { type: 'pickAll' }
  | { type: 'answer'; yes: boolean } | { type: 'history'; recent: boolean }
  | { type: 'use'; kind: Kind; on: boolean; say?: string } | { type: 'forget'; say: string }
  | { type: 'trip'; kind: Kind } | { type: 'flip'; row: Row } | { type: 'flipHealth'; health: HealthType } | { type: 'home' }
  | { type: 'heard' } | { type: 'undo' } | { type: 'hush' } | { type: 'set'; to: Partial<State> };

const keep = (s: State) => ({ phone: s.phone, health: s.health, use: s.use });
const settled = (s: State, kind: Kind, from: 'question' | 'trip', changed: boolean, types?: readonly HealthType[]): State => {
  const next = { ...s, question: null, trip: null };
  return { ...next, news: { kind, from, changed, result: statusOf(next, kind, types) } };
};
const flip = <T,>(list: readonly T[], x: T): readonly T[] => (list.includes(x) ? list.filter((y) => y !== x) : [...list, x]);

export function reduce(s: State, a: Action): State {
  switch (a.type) {
    case 'ask': {
      if (s.question || s.trip) return s;
      if (a.kind === 'health') {
        const types = (a.types ?? HEALTH).filter((t) => !s.health.asked.includes(t));
        if (!types.length) return { ...s, use: { ...s.use, health: true } };
        return { ...s, news: null, said: null, question: { kind: 'health', row: 'health', types, picked: [] } };
      }
      const now = statusOf(s, a.kind);
      if (now === 'off') return s;
      if (now !== 'unasked') return { ...s, use: { ...s.use, [a.kind]: true } };
      const row: Row = a.kind === 'mic' ? (s.phone.speech === 'unasked' ? 'speech' : 'mic') : a.kind;
      return { ...s, news: null, said: null, question: { kind: a.kind, row, types: [], picked: [] } };
    }
    case 'pick': return s.question ? { ...s, question: { ...s.question, picked: flip(s.question.picked, a.health) } } : s;
    case 'pickAll': return s.question ? { ...s, question: { ...s.question, picked: s.question.types } } : s;
    case 'answer': {
      const q = s.question; if (!q) return s;
      if (q.row === 'health') {
        const picked = a.yes ? q.picked : [], health = { ...s.health, asked: [...s.health.asked, ...q.types], shared: [...s.health.shared, ...picked] };
        const next = { ...s, health, use: { ...s.use, health: true } };
        return picked.length ? { ...next, question: { ...q, row: 'history' } } : settled(next, 'health', 'question', false, q.types);
      }
      if (q.row === 'history') return s;
      const phone = { ...s.phone, [q.row]: a.yes ? 'on' as const : 'off' as const };
      if (q.row === 'speech' && a.yes && s.phone.mic === 'unasked') return { ...s, phone, question: { ...q, row: 'mic' } };
      return settled({ ...s, phone, use: { ...s.use, [q.kind]: a.yes } }, q.kind, 'question', false);
    }
    case 'history': return s.question ? settled({ ...s, health: { ...s.health, recent: a.recent } }, 'health', 'question', false, s.question.types) : s;
    case 'use': return { ...s, use: { ...s.use, [a.kind]: a.on }, news: null, said: a.say ? { text: a.say, before: keep(s) } : null };
    case 'forget': return { ...s, use: { ...s.use, health: false }, news: null, said: { text: a.say, before: keep(s) } };
    case 'trip': return { ...s, news: null, said: null, trip: { kind: a.kind, changed: false } };
    case 'flip': {
      if (!s.trip || s.phone[a.row] === 'unasked') return s;
      const on = s.phone[a.row] !== 'on', kind: Kind = a.row === 'speech' ? 'mic' : a.row;
      return { ...s, phone: { ...s.phone, [a.row]: on ? 'on' : 'off' }, use: { ...s.use, [kind]: on }, trip: { ...s.trip, changed: true } };
    }
    case 'flipHealth': return s.trip ? { ...s, health: { ...s.health, shared: flip(s.health.shared, a.health) }, use: { ...s.use, health: true }, trip: { ...s.trip, changed: true } } : s;
    case 'home': return s.trip ? settled(s, s.trip.kind, 'trip', s.trip.changed) : s;
    case 'heard': return { ...s, news: null };
    case 'undo': return s.said ? { ...s, ...s.said.before, said: null } : s;
    case 'hush': return { ...s, said: null };
    case 'set': return { ...s, ...a.to };
  }
}

/** The names people read, what each one gives, and the way that always works without it. */
export const ABOUT: Record<Kind, { name: string; does: string; careful: string; byHand: string; doing: string }> = {
  health: { name: 'Apple Health', does: 'Form reads how long you slept, so it can suggest a lighter day after a short night.', careful: 'It only reads, and keeps a copy in your account, which you can delete here.', byHand: 'Tell Form how you slept', doing: 'reading sleep' },
  camera: { name: 'Camera', does: 'Form counts your reps while your hands are busy.', careful: 'The counting happens on this phone. The picture isn’t kept or sent.', byHand: 'Tap each rep', doing: 'counting reps' },
  mic: { name: 'Microphone', does: 'Form writes down the numbers and notes you say.', careful: 'Your words become text on this phone. You check them before they’re saved.', byHand: 'Type your numbers and notes', doing: 'writing down what you say' },
  notify: { name: 'Notifications', does: 'Form sends “Time to train” on the days and time you pick.', careful: 'Only at those times. Nothing else.', byHand: 'Look at Today', doing: 'reminding you' },
};
export const repsWord = (n: number): string => `${n} ${n === 1 ? 'rep' : 'reps'}`;
/** The two ways to get each thing done, in the person's words. */
export const WAYS: Record<Kind, { hand: string; auto: string }> = {
  health: { hand: 'You say how you slept', auto: 'Read from Apple Health' }, camera: { hand: 'You tap each rep', auto: 'The camera counts' },
  mic: { hand: 'You type', auto: 'You say it' }, notify: { hand: 'You look at Today', auto: 'Form reminds you' },
};
export const TYPE_NAME: Record<HealthType, string> = { sleep: 'Sleep', workouts: 'Workouts', weight: 'Body weight', heart: 'Resting heart rate' };
/** The only honest thing to say when Health is empty. */
export const NOTHING_BACK = 'Nothing readable came back. Maybe nothing is recorded yet, or it isn’t shared with Form. Your iPhone doesn’t say which.';
export const HEALTH_PATH = ['Settings', 'Privacy & Security', 'Health', 'Form'] as const;
export const SQUAT = { name: 'Back squat', sets: 3, reps: 10, weight: 40, cues: ['Bar stays over the middle of the foot', 'Knees travel in line with the toes', 'Whole foot stays flat'] } as const;
/** The same sample workout the app's own previews use. */
export const WORKOUT = { name: 'Full-body strength', about: '35 min, 11 sets', moves: [['Back squat', '3 × 10, 40 kg'], ['Bench press', '3 × 10, 30 kg'], ['Bent-over row', '3 × 12, 30 kg'], ['Romanian deadlift', '1 × 10, 40 kg'], ['Calf raise', '1 × 12, 8 kg each']] } as const;
export const DAYS = ['Wed, Oct 7', 'Fri, Oct 9'] as const;
export const SLEPT = '5 h 40 min';
export type Night = 'short' | 'usual' | 'long';
export const NIGHTS: readonly { id: Night; label: string; hours: string }[] = [{ id: 'short', label: 'Short', hours: '5 h 40 min' }, { id: 'usual', label: 'As usual', hours: '7 h 10 min' }, { id: 'long', label: 'Long', hours: '8 h 20 min' }];
/** A suggestion for one line of the plan. The person decides. */
export const setsAfter = (night: Night | null): number => (night === 'short' ? 2 : 3);

const answered = (over: Partial<State['phone']>, use: Partial<State['use']> = {}): Partial<State> => ({ phone: { ...START.phone, ...over }, use: { ...START.use, ...use } });
/** Where `&state=<name>` starts. Each version decides which screen shows it. */
export const PRESETS: Record<string, Partial<State>> = {
  start: {},
  ask: { question: { kind: 'camera', row: 'camera', types: [], picked: [] } },
  yes: answered({ camera: 'on' }, { camera: true }),
  no: answered({ camera: 'off' }),
  some: { health: { asked: HEALTH, shared: ['workouts', 'weight'], recent: true }, use: { ...START.use, health: true } },
  settings: { ...answered({ camera: 'off' }), trip: { kind: 'camera', changed: false } },
  back: { ...answered({ camera: 'on' }, { camera: true }), news: { kind: 'camera', from: 'trip', result: 'on', changed: true } },
  see: { ...answered({ camera: 'on', notify: 'off' }, { camera: true }), health: { asked: ['sleep', 'heart'], shared: ['sleep'], recent: true }, use: { health: true, camera: true, mic: false, notify: false } },
  later: { ...answered({ camera: 'off', notify: 'on' }, { notify: true }), health: { asked: ['sleep'], shared: ['sleep'], recent: false }, use: { health: true, camera: false, mic: false, notify: true } },
};
