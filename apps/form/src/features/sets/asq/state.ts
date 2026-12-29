// The one state and data file behind all ten versions of the health questions: what is asked, what an answer does, what
// stays open, and what can never be undone.
//
// DESIGN DRAFT. This is not a validated screening form and no clinician has approved a word of it. The questions are Form's
// own wording, not a published questionnaire. A qualified clinician must approve the questions, the words and what each
// answer closes before anyone relies on them.
//
// Rules that hold in every version:
// - Form never diagnoses and never clears anyone. It only repeats what the person says they were told.
// - A warning that was sent cannot be edited away. Only "I've been seen" opens workouts again.
// - Deleting answers keeps one fact without its reason: that someone should be seen first.
// - Emergency signs come first and alone, with the app's own destinations and words (features/adaptive/safety.ts).
import { localStop, type Warning } from '../../adaptive/safety';
import { COPY } from '../../onboarding/v3/copy';

/* ---------------- what is asked ---------------- */

export type TopicId = 'heart' | 'chest' | 'faint' | 'condition' | 'operation' | 'pregnancy' | 'joint' | 'supervised';
export type Answer = 'no' | 'yes' | 'unsure';
export type Topic = {
  id: TopicId; /** A few words, for lists. */ name: string; /** The question on its own. */ ask: string; /** What counts. */ hint: string;
  /** How a yes reads in the person's own voice, for a note. */ mine: string; /** After "about", in a sentence. */ about: string;
  /** Who usually answers this. */ who: string;
  /** `always` waits for someone to be seen. `unless-talked` waits unless they already talked about it. `area` waits for one part of the body only. */ waits: 'always' | 'unless-talked' | 'area';
};
export const TOPICS: readonly Topic[] = [
  { id: 'chest', name: 'Chest pain or tightness', ask: 'Do you get pain, pressure or tightness in your chest?', hint: 'Resting, on the stairs, any time lately.', mine: 'I’ve had chest pain or tightness', about: 'chest pain', who: 'your doctor', waits: 'always' },
  { id: 'faint', name: 'Dizzy spells or fainting', ask: 'Have you had dizzy spells, or fainted?', hint: 'Lately, or more than once.', mine: 'I’ve had dizzy spells or fainted', about: 'dizziness or fainting', who: 'your doctor', waits: 'always' },
  { id: 'heart', name: 'Heart or blood pressure', ask: 'Is there anything with your heart, or high blood pressure?', hint: 'Even if it’s under control.', mine: 'I have a heart condition or high blood pressure', about: 'your heart or blood pressure', who: 'your doctor', waits: 'unless-talked' },
  { id: 'condition', name: 'Long-term condition or medicine', ask: 'Do you live with a long-term condition, or take a regular medicine?', hint: 'Diabetes, asthma, a blood thinner, anything regular.', mine: 'I have a long-term condition or take a regular medicine', about: 'your condition or medicine', who: 'your doctor or pharmacist', waits: 'unless-talked' },
  { id: 'operation', name: 'A recent operation', ask: 'Are you still getting over an operation?', hint: 'Or were you told to take it easy after one.', mine: 'I’m getting over an operation', about: 'your operation', who: 'your surgical team', waits: 'unless-talked' },
  { id: 'pregnancy', name: 'Pregnancy or a recent birth', ask: 'Are you pregnant, or did you give birth recently?', hint: 'Whichever stage you’re at.', mine: 'I’m pregnant or gave birth recently', about: 'pregnancy or a recent birth', who: 'your midwife or doctor', waits: 'unless-talked' },
  { id: 'joint', name: 'A joint, bone or back problem', ask: 'Is there a joint, a bone or your back that needs care?', hint: 'Knee, hip, shoulder, thin bones, an old break.', mine: 'I have a joint, bone or back problem', about: 'your joint', who: 'your doctor or physical therapist', waits: 'area' },
  { id: 'supervised', name: 'Told to train with someone there', ask: 'Has anyone in health care told you to exercise only with someone there?', hint: 'A doctor, nurse or physical therapist.', mine: 'I was told to exercise only with someone there', about: 'training on your own', who: 'the person who told you', waits: 'always' },
];
export const TOPIC_IDS = TOPICS.map((x) => x.id);
export const topic = (id: TopicId): Topic => TOPICS.find((x) => x.id === id)!;

export type PartId = 'shoulder' | 'back' | 'hip' | 'knee' | 'wrist';
/** Movements that load a part are left out, and the time goes to one that does not. Nothing is offered as a treatment. */
export const PARTS: readonly { id: PartId; name: string; out: readonly string[]; more: string }[] = [
  { id: 'shoulder', name: 'Shoulder', out: ['Floor press', 'Overhead press'], more: 'Hip hinge' },
  { id: 'back', name: 'Back', out: ['Hip hinge', 'Carry'], more: 'Floor press' },
  { id: 'hip', name: 'Hip', out: ['Chair squat', 'Hip hinge'], more: 'Supported row' },
  { id: 'knee', name: 'Knee', out: ['Chair squat', 'Step-up'], more: 'Supported row' },
  { id: 'wrist', name: 'Wrist', out: ['Floor press', 'Carry'], more: 'Chair squat' },
];
export const part = (id: PartId) => PARTS.find((x) => x.id === id)!;

/* ---------------- the plan it shapes ---------------- */

export type Move = { name: string; dose: string; cue: string; cues: readonly string[] };
export const MOVES: readonly Move[] = [
  { name: 'Chair squat', dose: '3 × 8', cue: 'Sit back, then stand tall.', cues: ['Feet flat, a little wider than your hips', 'Sit back until you touch the chair', 'Stand tall without locking your knees'] },
  { name: 'Supported row', dose: '3 × 8', cue: 'Pull toward your hip.', cues: ['One hand on the bench, back long', 'Pull the weight toward your hip', 'Lower it slower than you lifted'] },
  { name: 'Floor press', dose: '3 × 8', cue: 'Press straight up.', cues: ['Upper arms rest on the floor', 'Press straight up over your chest', 'Lower until your arms touch down'] },
  { name: 'Hip hinge', dose: '3 × 8', cue: 'Send your hips back.', cues: ['Soft knees, long back', 'Send your hips back', 'Stand up by squeezing behind you'] },
  { name: 'Step-up', dose: '2 × 8', cue: 'Whole foot on the step.', cues: ['Whole foot on the step', 'Stand up without pushing off', 'Come down slowly'] },
  { name: 'Overhead press', dose: '2 × 8', cue: 'Ribs down, press up.', cues: ['Ribs down, legs still', 'Press up beside your ears', 'Lower to your shoulders'] },
  { name: 'Carry', dose: '2 × 30 steps', cue: 'Walk tall, no rush.', cues: ['Stand tall between the weights', 'Short, quiet steps', 'Set them down with bent knees'] },
];
export const WORKOUTS_IN_PLAN = 12;
export const DAYS = 'Tue, Thu and Sat';

/* ---------------- what someone told them ---------------- */

export type Said = 'go' | 'limits' | 'not-yet' | 'unclear';
export type LimitId = 'overhead' | 'light' | 'floor' | 'short';
export const LIMITS: readonly { id: LimitId; name: string; out: readonly string[]; effect: string }[] = [
  { id: 'overhead', name: 'Nothing overhead', out: ['Overhead press'], effect: 'Overhead press is left out.' },
  { id: 'light', name: 'Keep it light', out: [], effect: 'Weights stay where they are until you say so.' },
  { id: 'floor', name: 'No lying down', out: ['Floor press'], effect: 'Floor press is left out.' },
  { id: 'short', name: 'Shorter workouts', out: ['Step-up', 'Carry'], effect: 'Each workout loses its last two movements.' },
];
export const limit = (id: LimitId) => LIMITS.find((x) => x.id === id)!;
export type Seen = { said: Said; limits: readonly LimitId[]; on: string };
/** Said by the person about their own visit. Form repeats it and never says it itself. */
export const SAID: readonly { id: Said; name: string; line: string }[] = [
  { id: 'go', name: 'They said go ahead', line: 'Workouts open.' },
  { id: 'limits', name: 'Go ahead, with limits', line: 'Pick the limits. The plan keeps to them.' },
  { id: 'not-yet', name: 'They said not yet', line: 'Workouts stay closed. Nothing is lost.' },
  { id: 'unclear', name: 'I didn’t get a clear answer', line: 'Workouts stay closed. We’ll help you ask again.' },
];

/* ---------------- the state ---------------- */

export const NOW = 'Tue January 12', BACK = 'Tue January 26', LATER = 'Wed July 14', FIRST_WORKOUT = 'Thursday';
export type Talked = 'yes' | 'limits' | 'not-yet';
export type State = {
  answers: Partial<Record<TopicId, Answer>>; talked: Partial<Record<TopicId, Talked>>; /** Parts that need care. */ parts: readonly PartId[]; partNew: Answer | null;
  /** The day the answers were sent, or null while they are still being given. */ sent: string | null;
  /** Topics that wait for someone to be seen. Only `seen` empties this. */ waiting: readonly TopicId[];
  seen: Seen | null; reports: readonly Warning[]; stoppedAt: string | null;
  /** Answers were deleted while something was waiting: Form knows that, and no longer why. */ unnamed: boolean;
  /** What was noted when the answers were last sent. */ known: readonly TopicId[]; /** Answers someone has already looked into. */ settled: readonly TopicId[];
  /** Tries to change a sent warning are kept, not obeyed. */ kept: readonly TopicId[];
  history: readonly { on: string; line: string }[]; undo: { label: string; before: State } | null;
};
export const EMPTY: State = { answers: {}, talked: {}, parts: [], partNew: null, sent: null, waiting: [], seen: null, reports: [], stoppedAt: null, unnamed: false, known: [], settled: [], kept: [], history: [], undo: null };

export type Action =
  | { type: 'answer'; id: TopicId; value: Answer | null } | { type: 'none' } | { type: 'none-of'; ids: readonly TopicId[] }
  | { type: 'talked'; id: TopicId; value: Talked } | { type: 'part'; value: PartId } | { type: 'part-new'; value: Answer }
  | { type: 'send'; on?: string } | { type: 'seen'; said: Said; limits?: readonly LimitId[]; on?: string }
  | { type: 'report'; warning: Warning; at?: string } | { type: 'forget' } | { type: 'undo' } | { type: 'load'; state: State };

/** Which answers wait for someone to be seen. "Not sure" waits like a yes: it is a question for someone, not a mistake. */
export function waitsFor(s: State): TopicId[] {
  return TOPICS.filter((x) => {
    const a = s.answers[x.id]; if (a === undefined || a === 'no' || s.settled.includes(x.id)) return false;
    if (x.waits === 'area') return s.partNew !== 'no';
    if (a === 'unsure' || x.waits === 'always') return true;
    return s.talked[x.id] !== 'yes' && s.talked[x.id] !== 'limits';
  }).map((x) => x.id);
}
const given = (s: State): TopicId[] => TOPIC_IDS.filter((id) => s.answers[id] === 'yes' || s.answers[id] === 'unsure');
export const told = given;
export const unanswered = (s: State): TopicId[] => TOPIC_IDS.filter((id) => s.answers[id] === undefined);
/** A yes that still needs its one follow-up. */
export const openFollowUp = (s: State): TopicId | null => given(s).filter((id) => !s.settled.includes(id) && !s.waiting.includes(id)).find((id) => {
  const w = topic(id).waits; if (w === 'area') return !s.parts.length || !s.partNew; return w === 'unless-talked' && s.answers[id] === 'yes' && !s.talked[id];
}) ?? null;
/** Yes answers given since the last time they were sent. */
export const fresh = (s: State): TopicId[] => given(s).filter((id) => !s.known.includes(id) || (!s.settled.includes(id) && !s.waiting.includes(id) && waitsFor(s).includes(id)));
export const changed = (s: State): boolean => fresh(s).length > 0 || s.known.some((id) => !given(s).includes(id));
export const ready = (s: State): boolean => unanswered(s).length === 0 && openFollowUp(s) === null;

export function reduce(s: State, a: Action): State {
  const step = (label: string, next: Partial<State>): State => ({ ...s, ...next, undo: { label, before: { ...s, undo: null } } });
  switch (a.type) {
    case 'load': return a.state;
    case 'answer': {
      const answers = { ...s.answers }; if (a.value === null) delete answers[a.id]; else answers[a.id] = a.value;
      const talked = { ...s.talked }; if (a.value !== 'yes') delete talked[a.id];
      const joint = a.id === 'joint' && (a.value === null || a.value === 'no') ? { parts: [], partNew: null } : {};
      // Said again, it is something new, even if it was looked into before.
      const next: State = { ...s, answers, talked, ...joint, settled: s.settled.filter((id) => id !== a.id), undo: null };
      if (!s.sent) return next;
      // After sending, a new yes counts at once, and a taken-back yes is noted without opening anything.
      const back = (a.value === 'no' || a.value === null) && s.waiting.includes(a.id);
      if (back) return { ...s, kept: [...new Set([...s.kept, a.id])], undo: null };
      return next;
    }
    case 'none': return reduce(s, { type: 'none-of', ids: unanswered(s) });
    case 'none-of': return step('Marked as nothing', { answers: { ...s.answers, ...Object.fromEntries(a.ids.map((id) => [id, 'no' as const])) } });
    case 'talked': return { ...s, talked: { ...s.talked, [a.id]: a.value }, undo: null };
    case 'part': return { ...s, parts: s.parts.includes(a.value) ? s.parts.filter((x) => x !== a.value) : [...s.parts, a.value], undo: null };
    case 'part-new': return { ...s, partNew: a.value, undo: null };
    case 'send': {
      const on = a.on ?? NOW, waiting = [...new Set([...s.waiting, ...waitsFor(s)])], added = waiting.some((id) => !s.waiting.includes(id));
      const line = waiting.length ? `You told Form about ${list(waiting.map((id) => topic(id).about))}` : given(s).length ? 'You answered. Workouts are open' : 'Nothing applied';
      return { ...s, sent: on, waiting, known: given(s), seen: added ? null : s.seen, history: [...s.history, { on, line }], undo: null };
    }
    case 'seen': {
      const on = a.on ?? BACK, opens = a.said === 'go' || a.said === 'limits', seen: Seen = { said: a.said, limits: a.said === 'limits' ? a.limits ?? [] : [], on };
      const line = a.said === 'go' ? 'You were told to go ahead' : a.said === 'limits' ? `You were told to go ahead, with limits` : a.said === 'not-yet' ? 'You were told not yet' : 'No clear answer yet';
      return step('Saved what they said', { seen, waiting: opens ? [] : s.waiting, settled: opens ? given(s) : s.settled, unnamed: opens ? false : s.unnamed, reports: opens ? [] : s.reports, stoppedAt: opens ? null : s.stoppedAt, kept: [], history: [...s.history, { on, line }] });
    }
    // A report can be added to, never taken back.
    case 'report': return { ...s, reports: [...new Set([...s.reports, a.warning])], seen: null, stoppedAt: a.at ?? s.stoppedAt, history: [...s.history, { on: a.at ?? NOW, line: 'You stopped a workout' }], undo: null };
    case 'forget': return { ...EMPTY, unnamed: closed(s), undo: { label: 'Answers deleted', before: { ...s, undo: null } } };
    case 'undo': return s.undo ? s.undo.before : s;
  }
}

/* ---------------- what follows from it ---------------- */

/** `ask`: questions left. `wait`: see someone before any workout. `area`: one part waits, the rest is open. `around`: open, keeping clear of a part. */
export type Verdict = 'ask' | 'open' | 'around' | 'area' | 'wait';
export function verdict(s: State): Verdict {
  if (s.reports.length || s.unnamed) return 'wait';
  if (!s.sent) return 'ask';
  if (s.waiting.some((id) => id !== 'joint')) return 'wait';
  if (s.waiting.includes('joint')) return 'area';
  return s.parts.length || s.seen?.limits.length ? 'around' : 'open';
}
/** What `verdict` will be if the answers are sent as they are now. */
export const preview = (s: State): Verdict => verdict({ ...s, sent: s.sent ?? NOW, waiting: [...new Set([...s.waiting, ...waitsFor(s)])] });
export const closed = (s: State): boolean => { const v = verdict(s); return v === 'wait' || v === 'area'; };
export const canTrain = (s: State): boolean => { const v = verdict(s); return v === 'open' || v === 'around' || v === 'area'; };

export type PlanLine = Move & { left: boolean; because: string | null; more: boolean };
/** The plan as the answers shape it. Each change names the answer it came from. */
export function planFor(s: State): PlanLine[] {
  const hurt = s.answers.joint === 'no' ? [] : s.parts.map(part), limits = (s.seen?.limits ?? []).map(limit);
  const out = (name: string) => hurt.find((p) => p.out.includes(name)), stopped = (name: string) => limits.find((l) => l.out.includes(name));
  // The time goes to the first suggested movement that nothing else leaves out.
  const extra = hurt.map((p) => p.more).find((name) => !out(name) && !stopped(name)) ?? (hurt.length ? MOVES.find((m) => !out(m.name) && !stopped(m.name))?.name : undefined);
  return MOVES.map((m) => {
    const p = out(m.name), l = stopped(m.name), more = extra === m.name;
    return { ...m, left: !!(p || l), because: p ? `Your ${p.name.toLowerCase()}` : l ? `“${l.name}”` : more ? `Time from ${hurt[0].out[0].toLowerCase()}` : null, more };
  });
}
export const partsName = (s: State): string => list(s.parts.map((id) => part(id).name.toLowerCase()));

/** What stays open while someone waits. No activity is suggested. */
export const OPEN_MEANWHILE: readonly { id: string; name: string; line: string }[] = [
  { id: 'plan', name: 'Look through your plan', line: 'Every movement, with its cues.' },
  { id: 'week', name: 'Set your days', line: 'They’ll be kept for when you start.' },
  { id: 'read', name: 'Read', line: 'All of Form’s articles.' },
  { id: 'coach', name: 'Ask Coach', line: 'About a movement, or how Form works.' },
];

/** The words to take along. Built only from what the person said. */
export function noteFor(s: State): { hello: string; about: string[]; questions: string[] } {
  const said = given(s), about = said.map((id) => {
    const x = topic(id), where = id === 'joint' && s.parts.length ? `My ${partsName(s)} ${s.parts.length > 1 ? 'need' : 'needs'} care${s.partNew === 'yes' ? ', and it’s new or getting worse' : ''}` : x.mine;
    return s.answers[id] === 'unsure' ? `I’m not sure whether this counts: ${x.name.toLowerCase()}` : where;
  });
  if (s.reports.length) about.push(...s.reports.map((w) => `I stopped a workout: ${SIGN_NAMES[w]?.toLowerCase() ?? 'something felt wrong'}`));
  return {
    hello: 'I’d like to start strength training three times a week, about 35 minutes each, starting light.', about,
    questions: ['Is it all right for me to start?', 'Is there anything I should leave out, or keep light?', 'What should make me stop and call you?'],
  };
}

/* ---------------- signs that stop a workout ---------------- */

export const SIGNS: readonly { warning: Warning; name: string }[] = [
  { warning: 'chest_pain_or_pressure', name: 'Chest pain, pressure or tightness' },
  { warning: 'severe_breathlessness', name: 'Struggling to breathe' },
  { warning: 'fainted_during_exercise', name: 'I fainted' },
  { warning: 'sudden_neurological_change', name: 'Sudden weakness, numbness or trouble speaking' },
  { warning: 'near_fainting_now', name: 'Dizzy or about to faint' },
  { warning: 'new_or_unusual', name: 'A new, sharp or worsening pain' },
];
const SIGN_NAMES: Partial<Record<Warning, string>> = Object.fromEntries(SIGNS.map((x) => [x.warning, x.name]));
export const signName = (w: Warning): string => SIGN_NAMES[w] ?? 'Something felt wrong';
/** The app's own words for a warning, unchanged. */
export const stopWords = (s: State) => localStop(new Set(s.reports));
export const URGENT = { title: COPY.pause.urgentTitle, intro: COPY.pause.urgentIntro, flags: COPY.pause.urgentFlags, note: COPY.pause.urgentNote };
export const AREA_NOTICE = COPY.pause.notice, AREA_CHECK = COPY.check;

/* ---------------- words used in more than one version ---------------- */

export const SAY = {
  private: 'Only you can see this. It isn’t shown to friends, groups or anyone in Community.',
  forget: 'Delete my answers',
  forgotOpen: 'Your answers are gone. Form will ask again before your next workout.',
  forgotClosed: 'Your answers are gone. Form kept one thing: that you should see someone first. It no longer knows why.',
  kept: (id: TopicId) => `Noted. You told Form about ${topic(id).about} on ${NOW.slice(4)}, so this waits until someone has looked into it.`,
  notForm: 'Form can’t tell you whether it’s safe. Someone who can examine you can.',
  unsure: 'Not sure is a good answer. It goes on your list to ask about.',
} as const;
export function list(words: readonly string[]): string {
  return words.length < 2 ? words[0] ?? '' : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`;
}
/** Who to see, for the first thing that waits. */
export const whoFor = (s: State): string => { const id = s.waiting[0] ?? waitsFor(s)[0]; return id ? topic(id).who : 'your doctor'; };

/* ---------------- hearing it in someone's own words ---------------- */

const WORDS: Record<TopicId, RegExp> = {
  chest: /ch(?:est|set|ets) (?:pain|pian|pressure|tightness|feels tight|hurts|is tight|is hurting)|(?:pain|pressure|tightness|tight) in my chest|tight chest|angina/i,
  faint: /dizz?\w*|faint\w*|(?:black(?:ed)?|passed) out|light-?headed/i,
  heart: /heart(?! ?burn)(?: (?:condition|problem|disease))?|blood pressure|hypertension|pacemaker|stent|irregular beat/i,
  condition: /diabet\w*|asthma|copd|epilepsy|thyroid|arthritis|cancer|blood thinners?|statins?|insulin|tablets?|pills?|medicines?|medications?|long-term condition/i,
  operation: /operations?|surgery|had my \w+ (?:done|replaced|out)|replacement/i,
  pregnancy: /pregnan\w*|expecting a baby|gave birth|had a baby/i,
  joint: /knees?|hips?|shoulders?|wrists?|(?:lower |bad |sore )?back(?= |,|\.|$)|osteoporosis|thin bones|broke my \w+/i,
  supervised: /(?:only|always) (?:with|when) someone|supervis\w*|not (?:to )?(?:exercise|train) (?:alone|on my own)/i,
};
const PART_WORDS: Record<PartId, RegExp> = { shoulder: /shoulder/i, back: /back/i, hip: /hip/i, knee: /knee/i, wrist: /wrist/i };
export type Heard = { id: TopicId; value: Answer; words: string; from: number; to: number };
/** Finds what a sentence mentions. It only sorts words: every line is read back before anything is kept. */
export function hear(text: string): Heard[] {
  const found: Heard[] = [];
  for (const id of TOPIC_IDS) for (const m of text.matchAll(new RegExp('\\b(?:' + WORDS[id].source + ')\\b', 'gi'))) {
    if (id === 'condition' && /blood pressure/i.test(text) && /^(?:tablets?|pills?|medicines?|medications?)$/i.test(m[0])) continue;
    const before = leadTo(text, m.index);
    const no = /\b(?:no|not|never|without|don[’']t|haven[’']t|nothing)\b/i.test(before) && !/not sure/i.test(before), unsure = /not sure|might|maybe|i think/i.test(before);
    found.push({ id, value: unsure ? 'unsure' : no ? 'no' : 'yes', words: m[0].trim(), from: m.index, to: m.index + m[0].trim().length });
  }
  // "Had my knee done" is about the operation, and the knee is named inside it.
  return found.filter((x) => !(x.id === 'joint' && found.some((y) => y.id === 'operation' && x.from >= y.from && x.to <= y.to))).sort((a, b) => a.from - b.from);
}
export const partIn = (text: string): PartId | null => PARTS.find((p) => PART_WORDS[p.id].test(text))?.id ?? null;
const NOT = /\b(?:no|not|never|without|don[’']t|haven[’']t|nothing)\b/gi;
/** The part of the sentence that leads up to a word, where its "no" would be. */
const leadTo = (text: string, at: number): string => text.slice(Math.max(0, at - 28), at).split(/[.,;!?]|\b(?:but|yet|however|and)\b|\bor (?=I\b)/i).pop() ?? '';
/** Keep all the signs in a report. The app's localStop chooses a route from the whole set.
 * A mention of getting winded in the history still needs clarification, not a severity guess. */
export function warningsIn(text: string, duringSet: boolean) {
  const remaining = text.split('');
  const warnings = new Set<Warning>();
  const difficulty = /\b(?:(?:can[’']?t|cannot|struggling to|hard to|unable to) (?:catch my |get my )?brea?the?|severe (?:shortness of breath|breathlessness))\b/gi;
  const current = duringSet || /\b(now|at the moment|currently)\b/i.test(text) || text.search(difficulty) >= 0;
  for (const h of hear(text)) {
    if (h.value === 'no' || !current) continue;
    if (h.id === 'chest') warnings.add('chest_pain_or_pressure');
    if (h.id === 'faint') warnings.add(/fainted|passed out|blacked/i.test(h.words) ? 'fainted_during_exercise' : 'near_fainting_now');
  }
  const add = (pattern: RegExp, warning: Warning) => {
    for (const m of text.matchAll(pattern)) {
      remaining.fill(' ', m.index, m.index + m[0].length);
      const before = leadTo(text, m.index);
      if (!/\b(?:no|not|never|without|don[’']t|haven[’']t|isn[’']t)\b/i.test(before)) warnings.add(warning);
    }
  };
  add(difficulty, 'severe_breathlessness');
  if (current) {
    add(/\b(?:breathless\w*|(?:out|short|shortness) of brea?the?|trouble breathing|difficulty breathing)\b/gi, 'severe_breathlessness');
    add(/\b(?:numb\w*|weak\w*|(?:trouble|difficulty) speaking|can[’']?t speak)\b/gi, 'sudden_neurological_change');
    add(/\b(?:new|sharp|worsening|unusual)(?: or (?:new|sharp|worsening))? pain\b/gi, 'new_or_unusual');
  }
  return { signs: [...warnings], missing: unmatched(remaining.join(''), hear(text), warnings.size > 0) };
}

/** Read back anything left over rather than silently treating a partial match as complete. */
export function unmatched(text: string, found: readonly Heard[], recognized = found.length > 0): string {
  if (soundsWell(text)) return '';

  const chars = text.split('');
  for (const h of found) chars.fill(' ', h.from, h.to);
  const rest = chars.join('').split(/[.,;!?]|\b(?:and|but)\b/i).map((s) => s.trim())
    .filter((s) => s && !/^(?:(?:i|i['’]m|i['’]ve|my|have|had|get|feel|am|a|an|for|the|it|no|or|not|sure|might|maybe|any|never|take|pills?|medicines?|regular|hurts?|aches?|acts|plays|up|bit|in|healthy|fit|well|now|right|sometimes|lately|too)\b\s*)+$/i.test(s))
    .join(', ');
  return rest || (recognized ? '' : text);
}

const ALL_WELL = [/\b(?:(?:have|with) )?(?:no|without(?: any)?)(?: known)?(?: health| medical)? (?:problems?|issues?|concerns?|complaints?|conditions?)(?: at all)?\b/g, /\bnothing (?:at all|wrong|to (?:mention|report|add|say|tell you))\b/g, /\bas far as i know\b/g];
const PLAIN = new Set('i i\'m im i\'ve am feel feeling been very really pretty quite completely totally perfectly and so all everything everything\'s is it\'s that\'s yes honestly good great ok okay fit well healthy fine strong active nothing none of these those them thanks thank you health shape in my me'.split(' '));
/**
 * Whether a sentence says someone is well and nothing else. Every word has to be accounted for: one that Form does not know
 * may be a symptom it does not sort, such as being out of breath, so it never counts as "none of these".
 */
export function soundsWell(text: string): boolean {
  const heard = hear(text); if (heard.some((x) => x.value !== 'no')) return false;
  const chars = text.split('');
  const drop = (from: number, to: number) => { for (let i = from; i < to; i++) chars[i] = ' '; };
  for (const h of heard) {
    const lead = leadTo(text, h.from), at = h.from - lead.length, no = [...lead.matchAll(NOT)].pop(); drop(h.from, h.to); if (!no) continue;
    drop(at + no.index, at + no.index + no[0].length);
    for (const m of lead.matchAll(/\b(?:have|had|get|any|or|of|history|ever|an?|the|recent|been)\b/gi)) if (m.index > no.index) drop(at + m.index, at + m.index + m[0].length);
  }
  const left = ALL_WELL.reduce((s, r) => s.replace(r, ' well '), chars.join('').replace(/’/g, "'").toLowerCase()), words = left.split(/[\s.,;:!?"“”()–—-]+/).filter(Boolean);
  return (heard.length > 0 || words.some((w) => /^(?:fit|well|healthy|fine|good|great|nothing|none)$/.test(w))) && words.every((w) => PLAIN.has(w) || (heard.length > 0 && w === 'or'));
}

/* ---------------- samples, so any screen can be opened on its own ---------------- */

const run = (...actions: Action[]): State => actions.reduce(reduce, EMPTY);
const PRESSURE: Action[] = [{ type: 'answer', id: 'heart', value: 'yes' }, { type: 'talked', id: 'heart', value: 'not-yet' }, { type: 'none' }];
export const SAMPLE = {
  empty: EMPTY,
  clear: run({ type: 'none' }, { type: 'send' }),
  pressure: run(...PRESSURE),
  wait: run(...PRESSURE, { type: 'send' }),
  knee: run({ type: 'answer', id: 'joint', value: 'yes' }, { type: 'part', value: 'knee' }, { type: 'part-new', value: 'no' }, { type: 'none' }, { type: 'send' }),
  open: run(...PRESSURE, { type: 'send' }, { type: 'seen', said: 'limits', limits: ['overhead'] }),
  stopped: run({ type: 'none' }, { type: 'send' }, { type: 'report', warning: 'near_fainting_now', at: '10:42' }),
} as const satisfies Record<string, State>;
for (const s of Object.values(SAMPLE)) (s as State).undo = null;
