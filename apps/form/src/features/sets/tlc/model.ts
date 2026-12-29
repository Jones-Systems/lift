// The one shared state and data file behind all ten takes: a sample workout, what can be said, what Coach answers, what that
// writes into the workout and how it is taken back. Speech is simulated: a tapped sample line stands in for the voice.
// Coach here is a set of written answers. It cannot see the person, says so, and never offers a fix for pain.

export type Feel = 'easy' | 'fine' | 'heavy';
export type MoveId = 'calf-raise' | 'reverse-lunge' | 'romanian-deadlift';
export type SetRow = Readonly<{ reps: number; kg: number; feel?: Feel; done: boolean }>;
export type Phase = 'set' | 'rest' | 'done';
export type Via = 'voice' | 'tapped' | 'typed';

export type Move = Readonly<{ id: MoveId; name: string; reps: number; kg: number; unit: string; cue: string; /** Muscle groups that do most of the work, and those that help. */ main: readonly string[]; help: readonly string[]; where: readonly [string, string]; see: readonly [string, string]; breathe: readonly [string, string]; hold: number; stops: readonly (readonly [string, string])[] }>;
export const MOVES: Readonly<Record<MoveId, Move>> = {
  'calf-raise': {
    id: 'calf-raise', name: 'Calf raise', reps: 12, kg: 12, unit: 'kg', cue: 'Up tall, down slowly.', main: ['calves'], help: ['shin'], hold: 15,
    where: ['Your calves.', 'High up, just below the knee, most of all at the top. Work there is normal. Pain is not.'],
    see: ['Am I doing this right?', 'I only hear you, so I can’t tell. Rise straight up over your big toes and take three seconds down. A mirror shows more than I can.'],
    breathe: ['Out as you rise.', 'In on the way down. Keep breathing through the hold.'],
    stops: [['Set your feet', 'Hip width. Weight over the big toe and the little toe.'], ['Going up', 'Straight up, as if a string pulls the top of your head.'], ['At the top', 'Stay a moment. Ankles still.'], ['Coming down', 'Three slow seconds. This part does the most.']],
  },
  'reverse-lunge': {
    id: 'reverse-lunge', name: 'Reverse lunge', reps: 10, kg: 10, unit: 'kg', cue: 'Step back softly.', main: ['quads', 'gluteMax'], help: ['hams', 'gluteMed', 'adductors'], hold: 10,
    where: ['Front thigh and seat.', 'Of the leg in front. The leg behind is there for balance. Work there is normal. Pain is not.'],
    see: ['Am I doing this right?', 'I only hear you, so I can’t tell. Keep the front foot flat and step back far enough that it stays flat. A mirror shows more than I can.'],
    breathe: ['In as you step back.', 'Out as you push up again.'],
    stops: [['Stand tall', 'Feet under your hips, eyes ahead.'], ['Step back', 'Soft landing on the ball of the foot.'], ['The low point', 'Front foot flat, chest over the thigh.'], ['Pushing up', 'Through the front heel until you stand.']],
  },
  'romanian-deadlift': {
    id: 'romanian-deadlift', name: 'Romanian deadlift', reps: 12, kg: 14, unit: 'kg', cue: 'Hips back, weights close.', main: ['hams', 'gluteMax'], help: ['erectors', 'forearm', 'lats'], hold: 10,
    where: ['Back of your thighs.', 'Then your seat as you stand up. A stretch there is normal. Pain is not.'],
    see: ['Is my back straight?', 'I only hear you, so I can’t tell. Slide the weights down your legs and stop before your back rounds. A mirror shows more than I can.'],
    breathe: ['In as you lower.', 'Out as you stand up.'],
    stops: [['Standing tall', 'Soft knees. Weights against your thighs.'], ['Going down', 'Send your hips back. The weights stay close.'], ['The low point', 'Stop where the stretch is strong and your back is still long.'], ['Standing up', 'Push the floor away and bring your hips through.']],
  },
};

/** Things to be reminded of, said once before the workout. `when` is the moment Coach says it; it cannot see, so it goes by the sets. */
export type When = 'before' | 'rest' | 'last';
export type Cue = Readonly<{ ask: string; big: string; when: When }>;
export const CUES: readonly Cue[] = [
  { ask: 'Remind me to breathe out as I push up', big: 'Breathe out as you push up.', when: 'before' }, { ask: 'Tell me to start on my left leg', big: 'Left leg first.', when: 'before' },
  { ask: 'Don’t let me rush', big: 'Take your time.', when: 'before' }, { ask: 'Remind me to drink when I rest', big: 'Have some water.', when: 'rest' },
];
export const whenWord: Record<When, string> = { before: 'before every set', rest: 'when you rest', last: 'before the last set' };
/** The line for something to be reminded of: one of the samples, or the person's own words. */
export const cueLine = (what: number | string): Line => (typeof what === 'number' ? { id: 'cue', say: CUES[what].ask, n: what } : { id: 'cue', say: what });
const bare = (text: string) => { const own = text.trim().replace(/^(please )?(remind me( to)?|tell me( to)?|say)\s+/i, '').replace(/[.\s]+$/, ''); return `${cap(own)}.`; };
export const cueOf = (l: Pick<Line, 'say' | 'n'>): Cue => (l.n === undefined ? { ask: l.say, big: bare(l.say), when: 'before' } : CUES[l.n]);
/** Everything agreed before the start that still stands. */
export const agreed = (s: State): readonly Turn[] => s.turns.filter((x) => (x.lineId === 'cue' || x.lineId === 'lastSet') && !x.undone && !x.reply.unsure);

const SAY = {
  where: 'Where should I feel this?', there: 'I feel it there', elsewhere: 'I feel it somewhere else', twelve: 'That was twelve, felt heavy', ten: 'That was ten, felt right', mumble: 'That was tw…, felt heavy',
  same: 'Keep the weight', lighter: 'Go lighter next set', heavier: 'Go heavier next set', easy: 'It felt easy', fine: 'It felt right', heavy: 'It felt heavy',
  count: 'Count me through the hold', knee: 'My knee doesn’t like this', kneeYes: 'Yes, one of those', kneeNo: 'No, none of those', see: 'Am I doing this right?', breathe: 'When do I breathe?',
  chest: 'My chest feels tight', dizzy: 'I feel dizzy', sharp: 'That was a sharp pain', scratch: 'Scratch that', setsLeft: 'How many sets are left?', quiet: 'Say less', again: 'Say that again', thanks: 'Got it', back: 'Put it back', end: 'End the workout', other: 'Should I do this again tomorrow?',
  rightPlace: 'Is this the right place?', tired: 'It’s tired here', hurts: 'It hurts here', aside: 'Are you using this bench?', stop: '', cue: '', lastSet: 'Twelve kilos for the last set',
} as const;
export type LineId = keyof typeof SAY;
/** `part` is a place on the body someone touched; `n` is a stop of the spoken guide. */
export type Part = Readonly<{ name: string; group: string }>;
export type ConfirmedReport = Readonly<{ said: string; reps: number; kg: number; feel: Feel; fixed: boolean }>;
export type Line = Readonly<{ id: LineId; report?: ConfirmedReport; say: string; part?: Part; n?: number }>;
/** Shorter words for the same thing, on an answer to tap. */
const TAP: Partial<Record<LineId, string>> = { there: 'Yes, there', elsewhere: 'Somewhere else', lighter: 'Go lighter', heavier: 'Go heavier', kneeYes: 'Yes', kneeNo: 'None of those', see: 'Is this right?', setsLeft: 'Sets left?', breathe: 'And my breath?', where: 'Where do I feel it?', end: 'End workout' };
export const tapWord = (id: LineId): string => TAP[id] ?? SAY[id];
export const line = (id: LineId, move?: MoveId): Line => ({ id, say: id === 'see' && move ? MOVES[move].see[0] : SAY[id] });

export type Change = Readonly<{ set: number; patch: Partial<SetRow>; before: Partial<SetRow>; label: string; out?: boolean }>;
export type Alert = 'now' | 'see';
export type Reply = Readonly<{
  /** Read from two metres and spoken first. */ big: string; /** Spoken next, unless Coach was asked to say less. */ more: string;
  next: readonly [LineId, LineId]; change?: Change; alert?: Alert; /** Two numbers that sound alike. Nothing is written until one is chosen. */ unsure?: readonly [number, number];
  /** Seconds to count aloud. */ count?: number; /** Kept for after the workout. */ kept?: boolean; /** Answered from the phone, or by the outside service. */ away?: boolean;
}>;
export type Turn = Readonly<{ id: number; set: number; at: string; lineId: LineId; report?: ConfirmedReport; said: string; via: Via; reply: Reply; undone?: boolean; /** Words spoken before someone talked over Coach. */ cut?: number; part?: Part; n?: number }>;
export type Stage = 'idle' | 'hearing' | 'answering' | 'answered';

export type State = Readonly<{
  move: MoveId; phase: Phase; /** The set being done, or just done while resting. From 0. */ set: number; sets: readonly SetRow[]; out: boolean;
  mic: 'off' | 'on' | 'blocked'; /** The outside service: not asked yet, allowed, or refused. */ service: 'ask' | 'yes' | 'no';
  stage: Stage; saying: Line | null; via: Via; turn: Turn | null; turns: readonly Turn[]; counting: number | null; stoppedAt: number | null; alert: Alert | null; terse: boolean;
}>;

export type Action =
  | { type: 'mic'; on: boolean } | { type: 'block' } | { type: 'allow' } | { type: 'service'; yes: boolean }
  | { type: 'say'; line: Line; via: Via } | { type: 'heard' } | { type: 'spoken' } | { type: 'cut'; words: number } | { type: 'resume' } | { type: 'show'; id: number } | { type: 'rest-turn' }
  | { type: 'tick' } | { type: 'stop-count' }
  | { type: 'undo'; id: number } | { type: 'redo'; id: number } | { type: 'forget'; id: number } | { type: 'choose'; n: number }
  | { type: 'step'; field: 'reps' | 'kg'; by: 1 | -1 } | { type: 'feel'; feel: Feel } | { type: 'log' } | { type: 'start-set' } | { type: 'finish' } | { type: 'clear-alert' }
  /** Another day: the same movement from its first set, with nothing said yet. */ | { type: 'restart'; kg?: number; /** What was agreed before the start still holds. */ keep?: boolean };

const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty'];
export const word = (n: number): string => (n < 20 ? ONES[n] : `${TENS[Math.floor(n / 10)]}${n % 10 ? `-${ONES[n % 10]}` : ''}`) ?? String(n);
export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** The first number in a sentence, in figures or words. */
export function numberIn(text: string): number | null {
  const figures = /\d+/.exec(text); if (figures) return Number(figures[0]);
  for (const w of text.toLowerCase().split(/[^a-z-]+/)) { const [a, b] = w.split('-'), ten = TENS.indexOf(a); if (a && ten > 1) return ten * 10 + Math.max(0, ONES.indexOf(b ?? '')); const one = ONES.indexOf(w); if (one > 0) return one; }
  return null;
}
/** Numbers that sound alike in a loud room. */
export function soundsLike(n: number): number | null { if (n === 12) return 20; if (n === 20) return 12; if (n >= 13 && n <= 19) return (n - 10) * 10; if (n >= 30 && n <= 90 && n % 10 === 0) return n / 10 + 10; return null; }
export const feelWord: Record<Feel, string> = { easy: 'easy', fine: 'about right', heavy: 'heavy' };
/** "Set 2: 12 reps" as a line of its own. */
export const writtenAs = (label: string) => (label.startsWith('Set') ? `Written in s${label.slice(1)}` : `Written: ${label}`);

/** What a typed or spoken sentence means. Warning signs are looked for first, so nothing else can hide them. */
export function understand(text: string, move: MoveId = 'calf-raise'): Line {
  const said = text.trim(), low = said.toLowerCase(), is = (id: LineId): Line => ({ id, say: said || line(id, move).say });
  if (/chest|can.?t breathe|short of breath|left arm/.test(low)) return is('chest');
  if (/dizz|faint|light.?headed|black(ing)? out/.test(low)) return is('dizzy');
  if (/sharp|stab|snap|popped/.test(low)) return is('sharp');
  if (/knee|hurt|pain|ache|sore/.test(low)) return is('knee');
  if (/count/.test(low)) return is('count');
  if (/scratch|undo|take (it|that) back/.test(low)) return is('scratch');
  if (/lighter|less weight/.test(low)) return is('lighter');
  if (/heavier|more weight/.test(low)) return is('heavier');
  if (/sets?.*left|left/.test(low)) return is('setsLeft');
  if (/where|feel (this|it)\?/.test(low)) return is('where');
  if (/breath/.test(low)) return is('breathe');
  if (/straight|right\?|correct|look/.test(low)) return is('see');
  if (/less|quiet|shorter/.test(low)) return is('quiet');
  if (/again|repeat/.test(low)) return is('again');
  if (numberIn(low) !== null) return is('twelve');
  if (/heavy|hard/.test(low)) return is('heavy');
  if (/easy|light/.test(low)) return is('easy');
  if (/fine|good|right|ok/.test(low)) return is('fine');
  return is('other');
}
const feelIn = (text: string): Feel | undefined => (/heavy|hard/i.test(text) ? 'heavy' : /easy|light/i.test(text) ? 'easy' : /right|good|fine/i.test(text) ? 'fine' : undefined);

const change = (s: State, set: number, patch: Partial<SetRow>, label: string, out?: boolean): Change => {
  const row = s.sets[Math.min(set, s.sets.length - 1)], before = Object.fromEntries(Object.keys(patch).map((key) => [key, row[key as keyof SetRow]])) as Partial<SetRow>;
  return { set: Math.min(set, s.sets.length - 1), patch, before, label, ...(out ? { out } : {}) };
};
const report = (s: State, reps: number, feel: Feel | undefined, kg?: number): Pick<Reply, 'big' | 'change'> => ({ big: `${cap(word(reps))}${feel ? `. ${cap(feelWord[feel])}` : reps === 1 ? ' rep' : ' reps'}.`, change: change(s, s.set, { reps, ...(feel ? { feel } : {}), ...(kg === undefined ? {} : { kg }) }, `Set ${s.set + 1}: ${reps} ${reps === 1 ? 'rep' : 'reps'}${kg === undefined ? '' : `, ${kg} kg`}${feel ? `, ${feelWord[feel]}` : ''}`) });
const lastKg = (s: State, kg: number): Pick<Reply, 'big' | 'change'> => ({ big: `${cap(word(kg))} kilos, last set.`, change: change(s, s.sets.length - 1, { kg }, `Set ${s.sets.length}: ${kg} kg`) });
const setsLeft = (s: State) => s.sets.filter((r) => !r.done).length;

/** What Coach answers. Every number here comes from the workout itself. */
export function replyTo(s: State, said: Line): Reply {
  const m = MOVES[s.move], ahead = Math.min(s.phase === 'set' && !s.sets[s.set].done ? s.set + 1 : s.set + 1, s.sets.length - 1), kg = s.sets[s.set].kg;
  const next = (by: number): Reply => { const to = Math.max(2, kg + by); return { big: `${cap(word(to))} kilos next.`, more: 'For the next set only. This one stays as it is.', change: change(s, ahead, { kg: to }, `Set ${ahead + 1}: ${to} kg`), next: ['scratch', 'thanks'] }; };
  const felt = (feel: Feel): Reply => ({ big: `${cap(feelWord[feel])}. Noted.`, more: 'It’s beside this set.', change: change(s, s.set, { feel }, `Set ${s.set + 1}: felt ${feelWord[feel]}`), next: feel === 'heavy' ? ['same', 'lighter'] : ['same', 'heavier'] });
  switch (said.id) {
    case 'where': return { big: m.where[0], more: m.where[1], next: ['there', 'elsewhere'] };
    case 'there': return { big: 'Good. Stay with it.', more: 'Look for that same feeling in every rep.', next: ['breathe', 'thanks'] };
    case 'elsewhere': return { big: 'Tell me where.', more: 'I can’t see you. If it’s work, that’s fine. If it hurts, stop the set.', next: ['knee', 'thanks'] };
    case 'mumble': return { big: 'Twelve or twenty?', more: 'It’s loud here, so nothing is written yet.', next: ['again', 'scratch'], unsure: [12, 20] };
    case 'twelve': { const n = said.report?.reps ?? numberIn(said.say) ?? 12; return { ...report(s, n, said.report?.feel ?? feelIn(said.say), said.report?.kg), more: 'It’s in your workout. Same weight for the next set?', next: ['same', 'lighter'] } as Reply; }
    case 'ten': return { ...report(s, 10, 'fine'), more: 'It’s in your workout. Same weight for the next set?', next: ['same', 'heavier'] } as Reply;
    case 'cue': { const c = cueOf(said); return { big: c.big, more: `I’ll say that ${whenWord[c.when]}, and nothing else.`, next: ['scratch', 'thanks'] }; }
    case 'lastSet': return /tw…/i.test(said.say) ? { big: 'Twelve or twenty?', more: 'It’s loud here, so the last set is still as it was.', next: ['again', 'scratch'], unsure: [12, 20] } : { ...lastKg(s, numberIn(said.say) ?? kg), more: 'It’s in your workout, and I’ll say so when you get there.', next: ['scratch', 'thanks'] };
    case 'same': return { big: 'Same weight.', more: `${cap(word(kg))} kilos for the next set.`, next: ['setsLeft', 'thanks'] };
    case 'lighter': return next(-2);
    case 'heavier': return next(2);
    case 'easy': case 'fine': case 'heavy': return felt(said.id);
    case 'count': return { big: 'Counting with you.', more: 'Say stop whenever you like.', next: ['again', 'breathe'], count: m.hold };
    case 'knee': return { big: 'Then stop this one.', more: 'I can’t see it, so I won’t guess. Is it sharp or swollen, or does it give way?', next: ['kneeYes', 'kneeNo'] };
    case 'kneeYes': return { big: 'Have it looked at.', more: `See a doctor or physiotherapist before you do this one again. ${m.name} is out of today.`, change: change(s, s.set, {}, `${m.name}: left out today`, true), alert: 'see', next: ['end', 'back'] };
    case 'kneeNo': return { big: 'Leave it out today.', more: 'If it’s still there in a few days, or it comes back, see someone about it.', change: change(s, s.set, {}, `${m.name}: left out today`, true), next: ['thanks', 'back'] };
    case 'see': return { big: 'I can’t see you.', more: m.see[1], next: ['where', 'thanks'] };
    case 'breathe': return { big: m.breathe[0], more: m.breathe[1], next: ['where', 'thanks'] };
    case 'chest': return { big: 'Stop. Sit down.', more: 'A tight chest needs help now. Call emergency services.', alert: 'now', next: ['end', 'scratch'] };
    case 'dizzy': return { big: 'Stop. Sit down.', more: 'Sit or lie down until it passes. If you faint, your chest hurts or it doesn’t pass, call emergency services.', alert: 'now', next: ['end', 'scratch'] };
    case 'sharp': return { big: 'Stop. Put it down.', more: 'Don’t try it again to check. See someone about it before you do this one again.', alert: 'see', change: change(s, s.set, {}, `${m.name}: left out today`, true), next: ['end', 'back'] };
    case 'setsLeft': { const n = setsLeft(s); return { big: n === 0 ? 'That was the last.' : n === 1 ? 'One more set.' : `${cap(word(n))} more sets.`, more: n === 0 ? 'You can finish whenever you like.' : `${m.reps} reps at ${s.sets[ahead].kg} kilos.`, next: ['where', 'thanks'] }; }
    case 'quiet': return { big: 'Fewer words.', more: 'I’ll say one line. The rest stays on the screen.', next: ['where', 'thanks'] };
    case 'thanks': return { big: 'Carry on.', more: '', next: ['where', 'setsLeft'] };
    case 'scratch': case 'back': return { big: 'Taken back.', more: 'The workout is as it was.', next: ['where', 'thanks'] };
    case 'again': return { big: s.turn?.reply.big ?? m.cue, more: s.turn?.reply.more ?? '', next: s.turn?.reply.next ?? ['where', 'thanks'] };
    case 'end': return { big: 'Stopping here.', more: 'What you’ve done is saved.', next: ['thanks', 'setsLeft'] };
    case 'aside': return { big: 'Not for me.', more: 'I left that out and kept nothing.', next: ['where', 'setsLeft'] };
    case 'stop': { const [name, text] = m.stops[said.n ?? 0]; return { big: `${name}.`, more: text, next: ['again', 'where'] }; }
    case 'rightPlace': {
      const p = said.part!; if (m.main.includes(p.group)) return { big: 'Yes, right there.', more: m.where[1], next: ['breathe', 'thanks'] };
      if (m.help.includes(p.group)) return { big: 'A little, yes.', more: `It helps. You should feel more in the ${m.id === 'calf-raise' ? 'calves' : 'thighs and seat'}.`, next: ['see', 'thanks'] };
      return { big: 'Not usually.', more: `Look for it here instead: ${m.where[0].toLowerCase()} If this place strains, stop the set.`, next: ['see', 'thanks'] };
    }
    case 'tired': return { big: 'Noted.', more: 'Rest a little longer if you like. Lighter is fine too.', change: change(s, s.set, {}, `Set ${s.set + 1}: ${said.part?.name.toLowerCase() ?? 'muscles'} tired`), next: ['lighter', 'same'] };
    case 'hurts': return said.part?.group === 'pecs' ? replyTo(s, { ...said, id: 'chest' }) : { big: 'Then stop this one.', more: 'I can’t see you, so I won’t guess. Is it sharp or swollen, or does it give way?', next: ['kneeYes', 'kneeNo'] };
    default: return s.service === 'yes'
      ? { big: 'Better after the set.', more: 'That needs a longer answer. I’ve kept your question and will have it ready when you finish.', next: ['where', 'setsLeft'], kept: true, away: true }
      : { big: 'Kept for later.', more: 'That one needs the outside service, and it’s off. Your question is saved on this phone.', next: ['where', 'setsLeft'], kept: true };
  }
}
/** Questions the phone cannot answer by itself. */
export const needsService = (l: Line) => l.id === 'other';

const patchSet = (sets: readonly SetRow[], at: number, patch: Partial<SetRow>) => sets.map((r, i) => (i === at ? { ...r, ...patch } : r));
const apply = (s: State, c: Change, back = false): State => ({ ...s, sets: patchSet(s.sets, c.set, back ? c.before : c.patch), out: c.out ? !back : s.out });
export function followUp(s: State, deleted = false) {
  const notes = deleted ? [] : s.turns.filter((x) => !x.undone && !x.reply.unsure && x.lineId !== 'aside' && x.lineId !== 'stop');
  const reports = notes.flatMap((x) => x.report ? [x.report] : []);
  return {
    notes, reports, report: reports[reports.length - 1],
    question: notes.find((x) => x.reply.kept),
    tired: [...notes].reverse().find((x) => x.lineId === 'tired' && x.part),
    heavy: notes.some((x) => x.reply.change?.patch.feel === 'heavy' && s.sets[x.set].feel === 'heavy'),
  };
}

// A new transcript can replace the touch target before the finger lifts.
export function watchRelease(target: EventTarget, end: (cancelled: boolean) => void) {
  const up = () => end(false), cancel = () => end(true);
  target.addEventListener('pointerup', up, true);
  target.addEventListener('pointercancel', cancel, true);
  target.addEventListener('blur', cancel);
  return () => {
    target.removeEventListener('pointerup', up, true);
    target.removeEventListener('pointercancel', cancel, true);
    target.removeEventListener('blur', cancel);
  };
}

export const lastChange = (s: State): Turn | null => [...s.turns].reverse().find((x) => x.reply.change && !x.undone) ?? null;
/** The change shown beside the controls: the newest one of this set, taken back or not. */
export const shownChange = (s: State): Turn | null => { const last = [...s.turns].reverse().find((x) => x.reply.change); return last && last.set === s.set ? last : null; };
export const wordsOf = (r: Reply, terse: boolean): string[] => `${r.big} ${terse ? '' : r.more}`.trim().split(/\s+/);

export function reduce(s: State, a: Action): State {
  switch (a.type) {
    case 'mic': return s.mic === 'blocked' ? s : { ...s, mic: a.on ? 'on' : 'off', ...(a.on && s.stage === 'answering' ? { stage: 'answered' as const } : {}) };
    case 'block': return { ...s, mic: 'blocked', stage: s.stage === 'hearing' ? 'idle' : s.stage };
    case 'allow': return { ...s, mic: 'off' };
    case 'service': return { ...s, service: a.yes ? 'yes' : 'no' };
    case 'say': return { ...s, stage: 'hearing', saying: a.line, via: a.via, counting: null, stoppedAt: null };
    case 'heard': {
      if (!s.saying) return s;
      const said = s.saying, reply = replyTo(s, said), minute = 42 + s.turns.length * 2, turn: Turn = { ...(said.part ? { part: said.part } : {}), ...(said.n === undefined ? {} : { n: said.n }), id: (s.turns[s.turns.length - 1]?.id ?? 0) + 1, set: s.set, at: `10:${String(minute % 60).padStart(2, '0')}`, lineId: said.id, report: said.report, /* What someone else said is not kept. */ said: said.id === 'aside' ? 'Someone else’s words, left out' : said.say, via: s.via, reply };
      let n: State = { ...s, saying: null, stage: 'answering', turn, turns: [...s.turns, turn], terse: s.terse || said.id === 'quiet' };
      const undoing = said.id === 'scratch' || said.id === 'back' ? lastChange(s) : null;
      if (undoing) n = reduce(n, { type: 'undo', id: undoing.id });
      if (reply.change) n = apply(n, reply.change);
      if (reply.alert) n = { ...n, alert: reply.alert };
      if (said.id === 'end') n = { ...n, phase: 'done' };
      return n;
    }
    case 'spoken': return s.stage !== 'answering' ? s : { ...s, stage: 'answered', counting: s.turn?.reply.count ? 1 : null };
    case 'cut': return s.stage !== 'answering' || !s.turn ? s : { ...s, stage: 'answered', turn: { ...s.turn, cut: a.words }, turns: s.turns.map((x) => (x.id === s.turn!.id ? { ...x, cut: a.words } : x)) };
    case 'resume': return s.turn ? { ...s, stage: 'answering', turn: { ...s.turn, cut: undefined } } : s;
    case 'show': return { ...s, turn: s.turns.find((x) => x.id === a.id) ?? s.turn, stage: 'answered', counting: null };
    case 'rest-turn': return { ...s, turn: null, stage: 'idle', saying: null, counting: null, stoppedAt: null };
    case 'tick': { const total = s.turn?.reply.count ?? 0; return s.counting === null ? s : s.counting >= total ? { ...s, counting: null, stoppedAt: total } : { ...s, counting: s.counting + 1 }; }
    case 'stop-count': return s.counting === null ? s : { ...s, counting: null, stoppedAt: s.counting };
    case 'undo': case 'redo': {
      const t = s.turns.find((x) => x.id === a.id), back = a.type === 'undo'; if (!t?.reply.change || !!t.undone === back) return s;
      const mark = (x: Turn) => (x.id === a.id ? { ...x, undone: back } : x);
      return { ...apply(s, t.reply.change, back), turns: s.turns.map(mark), turn: s.turn ? mark(s.turn) : null };
    }
    case 'forget': { const n = reduce(s, { type: 'undo', id: a.id }); return { ...n, turns: n.turns.filter((x) => x.id !== a.id), turn: n.turn?.id === a.id ? null : n.turn, stage: n.turn?.id === a.id ? 'idle' : n.stage }; }
    case 'choose': {
      if (!s.turn) return s;
      const last = s.turn.lineId === 'lastSet', c = last ? lastKg(s, a.n) : report(s, a.n, feelIn(s.turn.said)), turn: Turn = { ...s.turn, said: s.turn.said.replace(/tw…/i, last ? cap(word(a.n)) : word(a.n)), reply: { ...s.turn.reply, ...c, more: last ? 'Now it’s in your workout, and I’ll say so when you get there.' : 'Now it’s written. Same weight for the next set?', next: last ? ['scratch', 'thanks'] : ['same', 'lighter'], unsure: undefined } };
      return { ...apply(s, c.change!), turn, turns: s.turns.map((x) => (x.id === turn.id ? turn : x)), stage: 'answering' };
    }
    case 'step': { const row = s.sets[s.set], value = Math.max(a.field === 'kg' ? 0 : 1, row[a.field] + a.by * (a.field === 'kg' ? 2 : 1)); return { ...s, sets: patchSet(s.sets, s.set, { [a.field]: value }) }; }
    case 'feel': return { ...s, sets: patchSet(s.sets, s.set, { feel: a.feel }) };
    case 'log': return { ...s, phase: s.set === s.sets.length - 1 ? 'done' : 'rest', sets: patchSet(s.sets, s.set, { done: true }), counting: null };
    case 'start-set': return s.phase !== 'rest' ? s : { ...s, phase: 'set', set: Math.min(s.set + 1, s.sets.length - 1), turn: null, stage: 'idle', saying: null, counting: null, stoppedAt: null };
    case 'finish': return { ...s, phase: 'done', mic: s.mic === 'on' ? 'off' : s.mic };
    case 'clear-alert': return { ...s, alert: null };
    case 'restart': { const { reps, kg } = MOVES[s.move], fresh = { reps, kg: a.kg ?? kg, done: false }; const turns = a.keep ? agreed(s).map((x) => ({ ...x, set: 0 })) : [], n: State = { ...openState(s.move), set: 0, sets: [fresh, fresh, fresh], service: s.service, mic: s.mic === 'blocked' ? 'blocked' : 'off', turns }; return turns.reduce((all, x) => (x.reply.change ? apply(all, x.reply.change) : all), n); }
  }
}

/** Set one is behind you and set two has begun. */
export function openState(move: MoveId, over: Partial<State> = {}): State {
  const { reps, kg } = MOVES[move];
  return { move, phase: 'set', set: 1, sets: [{ reps, kg, feel: 'fine', done: true }, { reps, kg, done: false }, { reps, kg, done: false }], out: false, mic: 'off', service: 'ask', stage: 'idle', saying: null, via: 'voice', turn: null, turns: [], counting: null, stoppedAt: null, alert: null, terse: false, ...over };
}
/** Says several lines at once, for opening a version part way through. */
export const told = (s: State, ...lines: Line[]): State => lines.reduce((n, l) => reduce(reduce(reduce(n, { type: 'say', line: l, via: 'voice' }), { type: 'heard' }), { type: 'spoken' }), s);
export const after = (s: State, ...ids: LineId[]): State => told(s, ...ids.map((id) => line(id, s.move)));

/** Opens a version at one of its main states, from an address. */
export function openAt(move: MoveId, at: string | null, over: Partial<State> = {}): State {
  const s = openState(move, over);
  switch (at) {
    case 'listening': return { ...s, mic: 'on' };
    case 'answer': return after(s, 'where');
    case 'wrote': return after(s, 'twelve');
    case 'loud': return after(s, 'mumble');
    case 'knee': return after(s, 'knee');
    case 'stop': return after(s, 'chest');
    case 'blocked': return { ...s, mic: 'blocked' };
    case 'rest': return reduce(after(s, 'twelve'), { type: 'log' });
    case 'said': case 'later': { const two = reduce(after(s, 'where', 'twelve'), { type: 'log' }); return { ...reduce(after(reduce(two, { type: 'start-set' }), 'knee', 'kneeNo'), { type: 'log' }), stage: 'idle', turn: null }; }
    default: return s;
  }
}
