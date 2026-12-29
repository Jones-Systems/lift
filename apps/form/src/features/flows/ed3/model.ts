// The workout, what someone asks for, and how the workout changes because of it. Pure: no React, no clock.
//
// The kept workout (`base`) never changes while someone is trying things out. Every request adds to one `Request`, and
// `derive` works out the whole result from the base again. So taking one request back, or one change back, is just
// removing it, and nothing can drift. A row someone put back stays exactly as it was, whatever they ask next.

export type Gear = 'barbell' | 'bench' | 'dumbbells';
export type Part = 'knee' | 'shoulder' | 'back';
export type Slot = 'legs' | 'push' | 'pull' | 'single' | 'calves' | 'arms' | 'shoulders' | 'core' | 'balance';
export type Move = {
  id: string; name: string; slot: Slot; needs: readonly Gear[];
  /** What it asks a lot of. */ bothers: readonly Part[]; /** Why it is a kinder choice, by body part. */ kinder?: Partial<Record<Part, string>>;
  reps: number; unit?: 'seconds'; side?: boolean; /** Null means bodyweight. */ kg: number | null; each?: boolean; step: number; /** Rest after a set, in seconds. */ rest: number;
  cues: readonly [string, string];
};
export type Row = { key: string; move: string; sets: number; reps: number; kg: number | null };

const m = (move: Move): Move => move;
export const MOVES: readonly Move[] = [
  m({ id: 'back-squat', name: 'Back squat', slot: 'legs', needs: ['barbell'], bothers: ['knee', 'back'], reps: 8, kg: 40, step: 2.5, rest: 80, cues: ['Sit between your feet, whole foot flat.', 'Knees point the same way as your toes.'] }),
  m({ id: 'dumbbell-squat', name: 'Dumbbell squat', slot: 'legs', needs: ['dumbbells'], bothers: ['knee'], kinder: { back: 'No bar on your back' }, reps: 10, kg: 12, each: true, step: 1, rest: 80, cues: ['Let the weights hang straight down.', 'Sit between your feet, whole foot flat.'] }),
  m({ id: 'dumbbell-rdl', name: 'Romanian deadlift', slot: 'legs', needs: ['dumbbells'], bothers: ['back'], kinder: { knee: 'Less bend at the knee' }, reps: 10, kg: 12, each: true, step: 1, rest: 80, cues: ['Push your hips back, shins still.', 'Stop when you feel the back of your thighs.'] }),
  m({ id: 'glute-bridge', name: 'Glute bridge', slot: 'legs', needs: [], bothers: [], kinder: { knee: 'Knees stay in one place', back: 'Lying down, back supported' }, reps: 12, kg: null, step: 0, rest: 60, cues: ['Press through your heels.', 'Pause at the top, then lower slowly.'] }),
  m({ id: 'bench-press', name: 'Bench press', slot: 'push', needs: ['barbell', 'bench'], bothers: ['shoulder'], reps: 8, kg: 30, step: 2.5, rest: 80, cues: ['Lower with control to mid chest.', 'Keep both feet on the floor.'] }),
  m({ id: 'dumbbell-bench', name: 'Dumbbell bench press', slot: 'push', needs: ['dumbbells', 'bench'], bothers: ['shoulder'], reps: 10, kg: 10, each: true, step: 1, rest: 80, cues: ['Lower until your elbows are level with the bench.', 'Press up and slightly in.'] }),
  m({ id: 'floor-press', name: 'Floor press', slot: 'push', needs: ['dumbbells'], bothers: [], kinder: { shoulder: 'Elbows stop at the floor' }, reps: 10, kg: 10, each: true, step: 1, rest: 80, cues: ['Lie down, knees bent, weights over your chest.', 'Lower until your upper arms touch the floor.'] }),
  m({ id: 'push-up', name: 'Push-up', slot: 'push', needs: [], bothers: ['shoulder'], reps: 8, kg: null, step: 0, rest: 70, cues: ['Keep one long line from head to heels.', 'Hands just wider than your shoulders.'] }),
  m({ id: 'wall-push-up', name: 'Wall push-up', slot: 'push', needs: [], bothers: [], kinder: { shoulder: 'Standing up, much less load' }, reps: 12, kg: null, step: 0, rest: 60, cues: ['Stand an arm’s length from the wall.', 'Bring your chest to the wall in one line.'] }),
  m({ id: 'barbell-row', name: 'Bent-over row', slot: 'pull', needs: ['barbell'], bothers: ['back'], reps: 10, kg: 30, step: 2.5, rest: 80, cues: ['Pull toward your belly.', 'Keep your back one shape.'] }),
  m({ id: 'dumbbell-row', name: 'Dumbbell row', slot: 'pull', needs: ['dumbbells'], bothers: ['back'], reps: 10, kg: 10, each: true, step: 1, rest: 80, cues: ['Lean forward, back one shape.', 'Draw your elbows past your ribs.'] }),
  m({ id: 'supported-row', name: 'One-arm row', slot: 'pull', needs: ['dumbbells'], bothers: [], kinder: { back: 'One hand supports you' }, reps: 10, side: true, kg: 10, step: 1, rest: 60, cues: ['Lean on the chair with your free hand.', 'Draw your elbow past your ribs.'] }),
  m({ id: 'floor-raise', name: 'Face-down arm raise', slot: 'pull', needs: [], bothers: [], kinder: { back: 'Lying down, small movement' }, reps: 10, kg: null, step: 0, rest: 60, cues: ['Lie face down, arms in a Y.', 'Lift your arms, thumbs up, and pause.'] }),
  m({ id: 'reverse-lunge', name: 'Reverse lunge', slot: 'single', needs: ['dumbbells'], bothers: ['knee'], reps: 8, side: true, kg: 8, each: true, step: 1, rest: 60, cues: ['Step back and drop straight down.', 'Push through the front foot.'] }),
  m({ id: 'one-leg-bridge', name: 'One-leg glute bridge', slot: 'single', needs: [], bothers: [], kinder: { knee: 'Knees stay in one place' }, reps: 8, side: true, kg: null, step: 0, rest: 50, cues: ['One foot on the floor, hips level.', 'Pause at the top, then lower slowly.'] }),
  m({ id: 'body-lunge', name: 'Bodyweight reverse lunge', slot: 'single', needs: [], bothers: ['knee'], reps: 8, side: true, kg: null, step: 0, rest: 50, cues: ['Step back and drop straight down.', 'Hold a wall if you want to.'] }),
  m({ id: 'calf-raise', name: 'Calf raise', slot: 'calves', needs: ['dumbbells'], bothers: [], reps: 12, kg: 10, each: true, step: 1, rest: 50, cues: ['Rise over the big toe.', 'Pause at the top, then lower.'] }),
  m({ id: 'body-calf-raise', name: 'Bodyweight calf raise', slot: 'calves', needs: [], bothers: [], reps: 15, kg: null, step: 0, rest: 45, cues: ['Rise over the big toe.', 'Pause at the top, then lower.'] }),
  m({ id: 'biceps-curl', name: 'Biceps curl', slot: 'arms', needs: ['dumbbells'], bothers: [], reps: 10, kg: 7, each: true, step: 1, rest: 50, cues: ['Lower slower than you lift.', 'Keep your elbows by your sides.'] }),
  m({ id: 'lateral-raise', name: 'Lateral raise', slot: 'shoulders', needs: ['dumbbells'], bothers: ['shoulder'], reps: 10, kg: 4, each: true, step: 1, rest: 50, cues: ['Stop at shoulder height.', 'Lead with your elbows.'] }),
  m({ id: 'plank', name: 'Front plank', slot: 'core', needs: [], bothers: [], reps: 30, unit: 'seconds', kg: null, step: 0, rest: 45, cues: ['Elbows under your shoulders.', 'Breathe, and keep your hips level.'] }),
  m({ id: 'one-leg-stand', name: 'One-leg stand', slot: 'balance', needs: [], bothers: [], reps: 30, unit: 'seconds', side: true, kg: null, step: 0, rest: 20, cues: ['Keep a wall within reach.', 'Look at one spot ahead of you.'] }),
];
export const moveOf = (id: string): Move => MOVES.find((x) => x.id === id) ?? MOVES[0];
const fresh = (key: string, id: string, sets: number): Row => { const x = moveOf(id); return { key, move: id, sets, reps: x.reps, kg: x.kg }; };

export const WORKOUT_NAME = 'Full-body strength';
export const WARM_UP = 5;
export const START: readonly Row[] = [fresh('legs', 'back-squat', 3), fresh('push', 'bench-press', 3), fresh('pull', 'barbell-row', 3), fresh('single', 'reverse-lunge', 3), fresh('calves', 'calf-raise', 3)];

/* ---------------- words for a row ---------------- */
export const setsWords = (n: number) => `${n} ${n === 1 ? 'set' : 'sets'}`;
export function weightWords(row: Row): string { const x = moveOf(row.move); return row.kg === null ? 'bodyweight' : `${row.kg}\u00a0kg${x.each ? ' each hand' : ''}`; }
export function repWords(row: Row): string { const x = moveOf(row.move); return `${row.reps}${x.unit ? ' seconds' : ''}${x.side ? ' a side' : ''}`; }
export const rowWords = (row: Row) => `${setsWords(row.sets)} of ${repWords(row)} · ${weightWords(row)}`;

/** Reps as they are said during a set. */
export function repsNow(row: Row): string { const x = moveOf(row.move); return x.unit ? repWords(row) : `${row.reps} reps${x.side ? ' a side' : ''}`; }

/** Minutes for one exercise: getting ready, the sets, and the rests between them. */
export function rowMinutes(row: Row): number {
  const x = moveOf(row.move), work = (x.unit ? row.reps : row.reps * 5) * (x.side ? 2 : 1);
  return (80 + row.sets * work + (row.sets - 1) * x.rest) / 60;
}
export const minutesOf = (rows: readonly Row[], warmUp: number = WARM_UP) => warmUp + Math.round(rows.reduce((n, r) => n + rowMinutes(r), 0));
export function gearWords(rows: readonly Row[]): string {
  const all = rows.flatMap((r) => moveOf(r.move).needs), list = (['barbell', 'bench', 'dumbbells'] as const).filter((g) => all.includes(g));
  if (!list.length) return 'no equipment';
  return list.length === 3 ? 'barbell, bench, dumbbells' : list.join(' and ');
}

/* ---------------- what someone asks for ---------------- */
export type Ask =
  | { kind: 'gear'; allow: readonly Gear[] } | { kind: 'minutes'; n: number } | { kind: 'easy'; part: Part }
  | { kind: 'weight'; by: 1 | -1; key?: string } | { kind: 'sets'; by: 1 | -1; key?: string }
  | { kind: 'remove'; key: string } | { kind: 'swap'; key: string; to?: string } | { kind: 'add'; move: string };
/** One thing asked for: it shows on the screen as `label`, and can be taken back on its own. */
export type Wish = { id: number; ask: Ask; label: string };
/** `backs` are rows someone put back: key and when. */
/** What stays true for the rest of the day, also after changes are kept: the equipment there is, and what to go easy on. */
export type Limits = { gear: readonly Gear[] | null; parts: readonly Part[] };
export const NO_LIMITS: Limits = { gear: null, parts: [] };
export function limitsOf(r: Request, before: Limits = NO_LIMITS): Limits {
  const gear = r.wishes.findLast((w) => w.ask.kind === 'gear')?.ask, parts = r.wishes.flatMap((w) => (w.ask.kind === 'easy' ? w.ask.part : []));
  return { gear: gear?.kind === 'gear' ? gear.allow : before.gear, parts: [...new Set([...before.parts, ...parts])] };
}
const within = (x: Move, l: Limits) => (!l.gear || x.needs.every((g) => l.gear!.includes(g))) && !x.bothers.some((p) => l.parts.includes(p));
export type Request = { wishes: readonly Wish[]; backs: Readonly<Record<string, number>>; next: number };
export const NOTHING: Request = { wishes: [], backs: {}, next: 1 };

/** Requests that can only hold one answer at a time: the later one wins. */
const topic = (a: Ask): string => {
  switch (a.kind) {
    case 'gear': case 'minutes': return a.kind;
    case 'easy': return `easy:${a.part}`;
    case 'swap': case 'remove': return `${a.kind}:${a.key}`;
    case 'add': return `add:${a.move}`;
    default: return '';
  }
};
const sameTopic = (a: Ask, b: Ask) => topic(a) !== '' && topic(a) === topic(b);
/** Adds requests. Asking again about a row someone put back means they want it changed after all. */
export function ask(r: Request, asks: readonly { ask: Ask; label: string }[]): Request {
  let { wishes, next } = r; const backs = { ...r.backs };
  for (const { ask: a, label } of asks) {
    const wish: Wish = { id: next, ask: a, label }, at = wishes.findIndex((w) => sameTopic(w.ask, a));
    wishes = at < 0 ? [...wishes, wish] : wishes.map((w, i) => (i === at ? wish : w)); next += 1;
    if ('key' in a && a.key) delete backs[a.key];
    if (a.kind === 'add') delete backs[`add-${a.move}`];
  }
  return { wishes, backs, next };
}
export const withdraw = (r: Request, id: number): Request => ({ ...r, wishes: r.wishes.filter((w) => w.id !== id) });
export function putBack(r: Request, key: string): Request { return { ...r, backs: { ...r.backs, [key]: r.next }, next: r.next + 1 }; }
export function changeAgain(r: Request, key: string): Request { const backs = { ...r.backs }; delete backs[key]; return { ...r, backs }; }

/* ---------------- the result ---------------- */
export type Kind = 'same' | 'swap' | 'tweak' | 'out' | 'new';
export type Line = {
  key: string; kind: Kind; /** As it was kept; null when new. */ from: Row | null; /** As it would be; null when taken out. */ to: Row | null;
  why: string; /** Someone put this one back. */ back: boolean;
};
/** What the row is now: its old self when put back, otherwise the change. */
export const nowOf = (l: Line): Row | null => (l.back ? l.from : l.to);
export const isChanged = (l: Line) => l.kind !== 'same' && !l.back;
export const active = (lines: readonly Line[]): Row[] => lines.flatMap((l) => nowOf(l) ?? []);

/** Main exercises first: what is cut last when time is short. */
const ORDER: readonly string[] = ['legs', 'push', 'pull', 'single', 'calves'];

type Work = { key: string; from: Row | null; to: Row | null; whys: string[]; back: boolean; /** When someone put it back or added it. */ chosen: number };

/** `warmUp` is 0 once the workout has begun, when only what is left counts. */
export function derive(base: readonly Row[], r: Request, warmUp: number = WARM_UP): Line[] {
  const all = <K extends Ask['kind']>(kind: K) => r.wishes.filter((w) => w.ask.kind === kind).map((w) => ({ id: w.id, ask: w.ask as Extract<Ask, { kind: K }> }));
  const gear = all('gear').at(-1)?.ask.allow, parts = all('easy').map((w) => w.ask.part), time = all('minutes').at(-1);
  const hasGear = (x: Move) => !gear || x.needs.every((g) => gear.includes(g)), sorePart = (x: Move) => parts.find((p) => x.bothers.includes(p));
  const fits = (id: string) => { const x = moveOf(id); return hasGear(x) && !sorePart(x); };
  const taken = new Set(base.filter((b) => fits(b.move)).map((b) => b.move));

  const lines: Work[] = base.map((from) => {
    const x = moveOf(from.move), swap = all('swap').find((w) => w.ask.key === from.key), line: Work = { key: from.key, from, to: { ...from }, whys: [], back: from.key in r.backs, chosen: r.backs[from.key] ?? 0 };
    if (all('remove').some((w) => w.ask.key === from.key)) return { ...line, to: null };
    if (!swap && fits(from.move)) return line;
    const part = sorePart(x), pick = swap?.ask.to ? moveOf(swap.ask.to) : MOVES.find((c) => c.slot === x.slot && c.id !== from.move && !taken.has(c.id) && fits(c.id));
    if (!pick) return swap ? line : { ...line, to: null, whys: [part ? `Hard on your ${part}` : 'Needs other equipment'] };
    taken.add(pick.id);
    const kinder = part && pick.kinder?.[part], missing = gear ? x.needs.filter((g) => !gear.includes(g)) : [];
    // The equipment someone asked for already stands above the list; only a kinder choice needs its own reason.
    const why = swap ? '' : kinder || (part && !missing.length ? `Easier on your ${part}` : '');
    return { ...line, to: fresh(from.key, pick.id, from.sets), whys: why ? [why] : [] };
  });
  for (const w of all('add')) {
    const key = `add-${w.ask.move}`;
    if (!lines.some((l) => l.to?.move === w.ask.move || l.key === key)) lines.push({ key, from: null, to: fresh(key, w.ask.move, 2), whys: ['Added'], back: key in r.backs, chosen: r.backs[key] ?? w.id });
  }

  const nudgeSets = (when: (id: number) => boolean) => {
    for (const w of all('sets')) if (when(w.id)) for (const l of lines) if (l.to && (!w.ask.key || w.ask.key === l.key)) l.to = { ...l.to, sets: Math.min(5, Math.max(1, l.to.sets + w.ask.by)) };
  };
  nudgeSets((id) => !time || id < time.id);
  if (time) {
    // Whatever someone put back or added after naming a time was their choice, so it is never cut to fit. Then the total
    // simply says it is over, and Coach offers to fit it again.
    const counted = lines.filter((l) => l.chosen <= time.id), shown = (l: Work) => (l.back ? l.from : l.to), total = () => minutesOf(counted.flatMap((l) => shown(l) ?? []), warmUp);
    const rank = (l: Work) => { const i = ORDER.indexOf(l.key); return i < 0 ? ORDER.length : i; }, over = () => total() > time.ask.n;
    const mainFirst = [...counted].sort((a, b) => rank(a) - rank(b)), mainLast = [...mainFirst].reverse();
    const drop = (least: number) => { for (const l of mainLast) if (over() && !l.back && l.to && counted.filter(shown).length > least) { l.to = null; l.whys = [`To fit ${time.ask.n} min`]; } };
    const trim = (least: number) => { for (const l of mainLast) if (over() && !l.back && l.to && l.to.sets > least) l.to = { ...l.to, sets: least }; };
    const kept = new Map(counted.map((l) => [l.key, l.to])), whysOf = new Map(counted.map((l) => [l.key, l.whys]));
    if (over()) {
      drop(time.ask.n <= 12 ? 2 : 3); trim(2); drop(2); trim(1); drop(1);
      // Cutting goes a whole exercise at a time, so there can be room left for a short version of one that was cut.
      for (const l of mainFirst) if (!l.to && !l.back && l.from && l.whys[0]?.startsWith('To fit')) { const was = kept.get(l.key); if (!was || was.sets < 2) continue; l.to = { ...was, sets: 2 }; if (over()) l.to = null; else l.whys = whysOf.get(l.key) ?? []; }
    }
    // More time than the workout takes: another set, main exercises first, while it still fits. Once it has begun a time is
    // only ever a limit.
    else if (warmUp > 0) for (const l of mainFirst) if (!l.back && l.to && l.to.sets < 5) { const was: Row = l.to; l.to = { ...was, sets: was.sets + 1 }; if (over()) { l.to = was; break; } }
    nudgeSets((id) => id > time.id);
  }
  for (const w of all('weight')) for (const l of lines) if (l.to && l.to.kg !== null && (!w.ask.key || w.ask.key === l.key)) {
    const x = moveOf(l.to.move), by = Math.max(x.step, Math.round((l.to.kg * 0.15) / x.step) * x.step);
    l.to = { ...l.to, kg: Math.max(x.step, l.to.kg + w.ask.by * by) };
  }
  return lines.map(({ key, from, to, whys, back }) => {
    const kind: Kind = !from ? 'new' : !to ? 'out' : from.move !== to.move ? 'swap' : from.sets !== to.sets || from.kg !== to.kg ? 'tweak' : 'same';
    return { key, kind, from, to, why: kind === 'tweak' ? wasWords(from!, to!) : whys[0] ?? '', back: back && kind !== 'same' };
  });
}
/** What a changed number was before. */
const wasWords = (from: Row, to: Row) => `Was ${[from.sets !== to.sets ? setsWords(from.sets) : '', from.kg !== to.kg ? weightWords(from) : ''].filter(Boolean).join(', ')}`;

/* ---------------- understanding a sentence ---------------- */
export type Heard = {
  asks: { ask: Ask; label: string }[]; command: 'undo-all' | 'keep' | 'start' | null; /** Rows to put back. */ back: string[];
  /** Words that need a person, not a workout change. */ care: boolean; /** Sounds like a change, but which one is unclear. */ vague: 'easier' | 'harder' | null;
};
const NUMBERS: Record<string, number> = { eight: 8, ten: 10, twelve: 12, fifteen: 15, twenty: 20, 'twenty five': 25, thirty: 30, 'thirty five': 35, forty: 40, 'forty five': 45, fifty: 50, sixty: 60, five: 5 };
const SPELLED = Object.keys(NUMBERS).sort((a, b) => b.length - a.length).join('|');
const NAMES: readonly (readonly [RegExp, Slot])[] = [[/\b(squats?|deadlifts?|leg move)\b/, 'legs'], [/\b(bench press|bench|press|presses|push ?ups?)\b/, 'push'], [/\b(rows?|rowing)\b/, 'pull'], [/\blunges?\b/, 'single'], [/\b(calf|calves)\b/, 'calves'], [/\bcurls?\b/, 'arms'], [/\bplanks?\b/, 'core']];
const ADDS: readonly (readonly [RegExp, string, string])[] = [[/curls?|\barms?\b|biceps/, 'biceps-curl', 'Arms'], [/planks?|\bcore\b|\babs\b|stomach/, 'plank', 'Core'], [/balance/, 'one-leg-stand', 'Balance'], [/lateral|side raises?|shoulders?/, 'lateral-raise', 'Shoulders']];

const plain = (text: string): string => ` ${text.toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9.]+/g, ' ').replace(/dumb ?bells?/g, 'dumbbells').replace(/bar ?bells?/g, 'barbell').trim()} `;
/** Which row a phrase means, looking at the names on the screen now and before. */
function rowIn(phrase: string, lines: readonly Line[]): Line | undefined {
  const exact = lines.find((l) => [l.to, l.from].some((r) => r && phrase.includes(plain(moveOf(r.move).name))));
  if (exact) return exact;
  const hit = NAMES.find(([re]) => re.test(phrase));
  return hit && lines.find((l) => [l.to, l.from].some((r) => r && moveOf(r.move).slot === hit[1]));
}
/** The whole name inside a sentence. */
export const nameInText = (row: Row): string => moveOf(row.move).name.toLowerCase().replace('romanian', 'Romanian');
/** A short everyday name for a row: "squat", "floor press". */
export function shortName(row: Row): string { return nameInText(row).replace(/^(dumbbell|bodyweight) /, ''); }

export function understand(text: string, lines: readonly Line[], warmUp: number = WARM_UP, limits: Limits = NO_LIMITS): Heard {
  const heard: Heard = { asks: [], command: null, back: [], care: false, vague: null }, all = plain(text);
  const add = (a: Ask, label: string) => { if (!heard.asks.some((x) => sameTopic(x.ask, a))) heard.asks.push({ ask: a, label }); };
  if (/chest (pain|hurts|feels tight)|pain in my chest|dizzy|faint|cant breathe|short of breath|numb/.test(all)) return { ...heard, care: true };
  if (/undo (all|everything|it all)|start over|never ?mind|put (everything|it all) back|back to (the )?original/.test(all)) return { ...heard, command: 'undo-all' };
  if (/^ (keep( it| them| these| that| all| the changes| changes)?|looks good|thats (good|fine|great)|yes|perfect) $/.test(all)) return { ...heard, command: 'keep' };
  if (/^ (start|begin|lets go|start (the )?workout) $/.test(all)) return { ...heard, command: 'start' };

  const noBar = /(no|without( a| the)?|dont have a|skip the) barbell|barbell is taken/.test(all), noBench = /(no|without( a| the)?|dont have a) bench |bench is taken/.test(all);
  if (/bodyweight|body weight|no (equipment|weights|gear)|without (equipment|weights)/.test(all)) add({ kind: 'gear', allow: [] }, 'Bodyweight');
  else if (/dumbbells only|(only|just|use|using|with|have|got) (have |got |use )?(some |my |the )?dumbbells|^ dumbbells $/.test(all)) add({ kind: 'gear', allow: ['dumbbells'] }, 'Dumbbells');
  else if (noBar || noBench) add({ kind: 'gear', allow: (['barbell', 'bench', 'dumbbells'] as const).filter((g) => !(noBar && g === 'barbell') && !(noBench && g === 'bench')) }, noBar && noBench ? 'No barbell or bench' : noBar ? 'No barbell' : 'No bench');

  const total = minutesOf(active(lines), warmUp), said = all.match(new RegExp(` (\\d{1,3}|${SPELLED}) ?(?:minutes?|mins?) `));
  const n = said ? Number(said[1]) || NUMBERS[said[1]] : /half an hour|half hour/.test(all) ? 30 : /quarter of an hour/.test(all) ? 15 : / an hour /.test(all) ? 60 : 0;
  const minutes = n && /(shorter|less|off|quicker|cut)/.test(all) && n < total / 2 ? total - n : n && /(longer|more|extra)/.test(all) && n < total / 2 ? total + n : n
    || (/shorter|short on time|less time|quicker|in a (hurry|rush)/.test(all) ? Math.floor((total * 0.75) / 5) * 5 : /longer|more time/.test(all) ? Math.ceil((total + 5) / 5) * 5 : 0);
  if (minutes) { const fit = Math.min(75, Math.max(10, minutes)); add({ kind: 'minutes', n: fit }, `${fit} min`); }

  const sore = /easy|easier|gentle|kind|careful|sore|hurts?|hurting|\bbad\b|stiff|achy|aching|aches|bother|protect|mind my|rest my|pain|look after|go light/;
  for (const [part, re] of [['knee', /knees?/], ['shoulder', /shoulders?/], ['back', /(my|lower|bad|sore|stiff) back/]] as const) if (re.test(all) && sore.test(all)) add({ kind: 'easy', part }, `Easy on ${part}`);

  // Requests about one exercise are read phrase by phrase, so "skip the lunges and lighter rows" is two requests.
  for (const p of text.split(/,|\.|;|\band\b|\bbut\b|\bthen\b|\balso\b/i).map(plain).filter((x) => x.trim())) {
    const row = rowIn(p, lines), about = row && (row.to ?? row.from), short = about ? shortName(about) : '';
    if (row && row.kind !== 'same' && row.from && /(put|bring|want|have|leave|give).{0,30} (back|in|alone) |\b(keep|undo|restore)\b/.test(p)) { heard.back.push(row.key); continue; }
    if (row && /swap|replace|change|instead|something else|another exercise|different/.test(p)) {
      const wanted = p.match(/ (?:for|to|with|into) (.+)$/)?.[1].trim().replace(/^(a|an|the|some) /, '').replace(/s$/, '');
      const next = (wanted && MOVES.find((x) => plain(x.name).includes(wanted) && x.id !== about?.move)) || nextFor(row, lines, limits);
      if (next) add({ kind: 'swap', key: row.key, to: next.id }, `Swap ${row.from ? shortName(row.from) : short}`);
      continue;
    }
    if (row && /\b(skip|remove|drop|no|without|take out|take|leave out|cut|delete|lose|not)\b/.test(p) && !/sets?/.test(p)) { if (!noBench || row.key !== 'push') add({ kind: 'remove', key: row.key }, `No ${short}`); continue; }
    if (/lighter|less weight|too heavy|lower the weight/.test(p)) { add({ kind: 'weight', by: -1, key: row?.key }, row ? `Lighter ${short}` : 'Lighter'); continue; }
    if (/heavier|more weight|too light|raise the weight/.test(p)) { add({ kind: 'weight', by: 1, key: row?.key }, row ? `Heavier ${short}` : 'Heavier'); continue; }
    if (/(fewer|less|one less|drop a|too many) sets?/.test(p)) { add({ kind: 'sets', by: -1, key: row?.key }, row ? `Fewer ${short} sets` : 'Fewer sets'); continue; }
    if (/(more|another|extra|add a|an extra) sets?/.test(p)) { add({ kind: 'sets', by: 1, key: row?.key }, row ? `Extra ${short} set` : 'Extra set'); continue; }
    const extra = /\badd\b|more|include|something for|work on/.test(p) && !sore.test(p) ? ADDS.find(([re]) => re.test(p)) : undefined;
    if (extra) add({ kind: 'add', move: extra[1] }, extra[2]);
  }
  if (!heard.asks.length && !heard.back.length) heard.vague = /easier|easy|too (hard|much)|tired|gentle/.test(all) ? 'easier' : /harder|tougher|challenge|too easy|push me/.test(all) ? 'harder' : null;
  return heard;
}
/** The next choice of the same sort, going round, that is not already in the workout. */
export function nextFor(line: Line, lines: readonly Line[], limits: Limits = NO_LIMITS): Move | undefined {
  const own = nowOf(line) ?? line.from ?? line.to; if (!own) return undefined;
  const pool = MOVES.filter((x) => x.slot === moveOf(own.move).slot), at = pool.findIndex((x) => x.id === own.move);
  const used = new Set(lines.flatMap((l) => (l.key === line.key ? [] : [nowOf(l)?.move])));
  return [...pool.slice(at + 1), ...pool.slice(0, at)].find((x) => !used.has(x.id) && within(x, limits));
}
