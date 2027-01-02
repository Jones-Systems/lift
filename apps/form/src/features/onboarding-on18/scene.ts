// What the body shows for each screen and answer: pose, light and camera. The flow only changes this description, and
// the stage carries the figure from one to the next.
import type { BodyStageProps, Group, JointId } from './figure/stageProps';
import { areasPhrase, goalOf, payoffOf, lightOf, lightOfWorkout, LESSONS, MOMENTS, MUSCLE, PERIODS, versionOf, workoutOf, workoutOn, type Answers, type AreaId, type Day, type GoalId, type Light, type ScreenId, type SlotId, type Workout } from './model';

/** What the person is looking at, as opposed to what they answered. */
export type FlowView = Readonly<{
  goal: GoalId | null; moment: string; side: 'life' | 'plan'; period: string; day: Day | null; slot: SlotId; area: AreaId | null; touchedArea: JointId | null; lesson: string;
  workout: 'A' | 'B'; open: SlotId | null; /** 0 is today, otherwise how many days ahead; null is later. */ when: number | null; remind: 'morning' | 'evening' | 'none'; booked: boolean; saved: boolean;
  part: number; set: number; log: readonly string[]; /** Share of the rest that is left, or null. */ rest: number | null; finished: boolean; /** At the end: how many of the movements have lit up so far. */ lit: number; /** Movements left out of this workout only. */ skipped: readonly SlotId[]; /** What was really done in each logged set, so a later swap cannot rewrite it. */ did: Readonly<Record<string, Did>>;
}>;
export const startView = (a: Answers): FlowView => ({ goal: a.goals[0] ?? null, moment: 'stairs', side: 'life', period: 'first', day: a.days[0] ?? null, slot: 'squat', area: a.areas[0] ?? null, touchedArea: null, lesson: 'days', workout: 'A', open: null, when: 0, remind: 'morning', booked: false, saved: false, part: 0, set: 0, log: [], rest: null, finished: false, lit: 0, skipped: [], did: {} });
export type Did = Readonly<{ name: string; says: string }>;
/** What was done, by movement, in the order it was done. */
export const recordOf = (v: FlowView): readonly { name: string; sets: readonly string[] }[] => {
  const by = new Map<string, string[]>(); for (const key of v.log) { const d = v.did[key]; if (d) by.set(d.name, [...(by.get(d.name) ?? []), d.says]); }
  return [...by].map(([name, sets]) => ({ name, sets }));
};
/** Workout A as it stands today, without what was left out for today. */
export const todayOf = (a: Answers, v: FlowView): Workout => { const w = workoutOf('A', a); return { ...w, parts: w.parts.filter((x) => !v.skipped.includes(x.slot)) }; };
/** The movements in which at least one set was logged, also those left out afterwards: what was done counts. */
export const trainedOf = (a: Answers, v: FlowView) => workoutOf('A', a).parts.filter((x) => x.sets.some((y) => v.log.includes(y.key)));

type Scene = Omit<BodyStageProps, 'top' | 'bottom' | 'look' | 'reduceMotion'>;
const REST: Light = { main: [], help: [] };
const words = (l: Light) => { const name = (g: Group) => MUSCLE[g].name.toLowerCase(); return `${l.main.length ? ` Lit as working: ${l.main.map(name).join(', ')}.` : ''}${l.help.length ? ` Helping: ${l.help.map(name).join(', ')}.` : ''}`; };
const scene = (light: Light, rest: Partial<Scene> & Pick<Scene, 'shot'>, says: string): Scene => ({ pose: 'stand', mode: 'hold', at: 0, strength: 1, names: true, ...light, ...rest, label: `A realistic figure in plain clothes, ${says}.${words(light)}` });
const JOINTS: readonly AreaId[] = ['neck', 'shoulder', 'upper-back', 'lower-back', 'elbow-wrist', 'hip', 'knee', 'ankle-foot'];
const AREA_TURN: Partial<Record<AreaId, number>> = { 'lower-back': 158, 'upper-back': 164, neck: 142, hip: 62, knee: 28, 'ankle-foot': 40, shoulder: 26, 'elbow-wrist': 34 };

export function sceneOf(screen: ScreenId, a: Answers, v: FlowView): Scene {
  const whole = lightOf(a.goals), last = v.goal ? goalOf(v.goal) : null;
  switch (screen) {
    case 'welcome': return scene({ main: ['quads', 'gluteMax', 'deltFront'], help: ['abs', 'calves'] }, { shot: { turn: -28 }, strength: 0.55, names: false }, 'standing in quiet light');
    case 'look': return scene({ main: ['quads', 'deltFront', 'deltSide'], help: ['pecs', 'biceps'] }, { shot: { turn: 18 }, names: true }, 'standing');
    case 'goal': return scene(whole, { shot: last && a.goals.length ? last.shot : { turn: 12 }, names: false }, 'standing');
    case 'daily': { const m = MOMENTS.find((x) => x.id === v.moment) ?? MOMENTS[0], side = m[v.side]; return scene(m.light, v.side === 'life' ? { pose: m.life.pose, gear: m.life.gear, mode: 'hold', at: m.life.at, shot: m.life.shot } : { pose: m.plan.pose, gear: m.plan.gear, mode: 'play', shot: m.plan.shot }, side.title.toLowerCase()); }
    case 'experience': return scene(whole.main.length ? whole : { main: ['quads', 'gluteMax', 'lats'], help: ['hams'] }, { shot: { turn: a.experience === 'regular' ? 52 : a.experience === 'returning' ? 30 : a.experience === 'new' ? 8 : -20 }, strength: a.experience ? { new: 0.4, returning: 0.7, regular: 1 }[a.experience] : 0.15, names: false }, 'standing, lit as strongly as the plan will start');
    case 'about': return scene(whole, { shot: { turn: -36, close: 2, on: 'chest' }, strength: 0.6, names: false }, 'standing');
    case 'ahead': { const i = PERIODS(a.age).findIndex((x) => x.id === v.period), x = PERIODS(a.age)[Math.max(0, i)]; return scene({ main: ['quads', 'gluteMax', 'lats', 'deltSide', 'pecs'], help: ['calves', 'hams', 'biceps', 'abs'] }, { shot: { turn: [-30, 22, 78, 140, 200][Math.max(0, i)], close: 1.45, on: 'chest' }, strength: x.glow, names: false }, 'turning a little with each period'); }
    case 'place': { const { move } = versionOf(v.slot, a); return move ? scene(move.light, { pose: move.pose, gear: move.gear, mode: move.hold || move.shown === 'muscles' ? 'hold' : 'play', at: move.at, shot: move.shot }, `showing ${move.name.toLowerCase()}`) : scene(whole, { shot: { turn: 20 } }, 'standing'); }
    case 'week': { const id = v.day === null ? null : workoutOn(v.day, a), both = [workoutOf('A', a), workoutOf('B', a)].map(lightOfWorkout), l = id ? lightOfWorkout(workoutOf(id, a)) : a.days.length > 1 ? { main: [...new Set(both.flatMap((x) => x.main))], help: [] } : a.days.length ? both[0] : REST; return scene(l, { shot: { turn: id === 'B' ? 156 : id === 'A' ? 26 : 74 }, names: false }, id ? `lit for workout ${id}` : 'lit for the whole week'); }
    case 'careful': return scene(REST, { shot: { turn: (v.area && AREA_TURN[v.area]) ?? 20 }, joints: a.areas.filter((x): x is JointId => JOINTS.includes(x)), names: false }, a.areas.length ? `with your ${areasPhrase(a.areas)} marked` : 'standing, ready for you to mark an area');
    case 'check': return scene(REST, { shot: { turn: (a.areas[0] && AREA_TURN[a.areas[0]]) ?? 20 }, joints: a.areas.filter((x): x is JointId => JOINTS.includes(x)), names: false }, `with your ${areasPhrase(a.areas)} marked`);
    case 'research': { const l = LESSONS.find((x) => x.id === v.lesson); return l ? scene(l.light, { pose: l.pose, mode: l.pose === 'stand' ? 'hold' : 'play', at: l.at, shot: l.shot }, `showing ${l.label.toLowerCase()}`) : scene(REST, { shot: { turn: -24 } }, 'standing, nothing lit'); }
    case 'plan': { const w = workoutOf(v.workout, a), part = w.parts.find((x) => x.slot === v.open), m = part?.move; return m ? scene(m.light, { pose: m.pose, gear: m.gear, mode: m.hold || m.shown === 'muscles' ? 'hold' : 'play', at: m.at, shot: m.shot }, `showing ${m.name.toLowerCase()}`) : scene(lightOfWorkout(w), { shot: { turn: v.workout === 'A' ? 30 : 152 }, names: false }, `lit for workout ${v.workout}`); }
    case 'keep': return scene(whole, { shot: { turn: v.saved ? 24 : 58, close: 2, on: 'chest' }, strength: v.saved ? 1 : 0.4, names: false }, 'standing');
    case 'start': return scene(lightOfWorkout(workoutOf('A', a)), { shot: { turn: v.booked ? -20 : 34 }, strength: v.when === 0 ? 1 : 0.5, names: false }, 'lit for the first workout');
    case 'workout': {
      const w = todayOf(a, v), m = w.parts[Math.min(v.part, w.parts.length - 1)]?.move;
      if (v.finished || !m) {
        const trained = trainedOf(a, v), lit = lightOfWorkout({ ...w, parts: trained.slice(0, v.lit) }), moment = MOMENTS.find((x) => x.id === payoffOf(a, trained, v.log)?.moment);
        // Once round, lighting each movement in turn, and then the moment the person had in mind when they began.
        if (v.lit > trained.length && moment) return scene(lit, { pose: moment.life.pose, gear: moment.life.gear, mode: 'hold', at: moment.life.at, shot: { turn: moment.life.shot.turn + 360 }, names: false }, `${moment.life.title.toLowerCase()}, with everything you trained lit`);
        return scene(lit, { shot: { turn: v.lit >= trained.length ? 385 : -20 + v.lit * 68 }, names: false }, 'turning once round while everything you trained lights, one movement after another');
      }
      // In a rest the muscles that just worked are the ones that fade, also when another movement comes next.
      const last = w.parts.find((x) => x.sets.some((y) => y.key === v.log[v.log.length - 1]))?.move ?? m;
      if (v.rest !== null) return scene(last.light, { shot: { ...last.shot, close: 1, on: 'whole' }, strength: 0.15 + 0.85 * Math.min(1, v.rest), names: false }, 'resting, the light in the muscles fading as you recover');
      return scene(m.light, { pose: m.pose, gear: m.gear, mode: m.hold || m.shown === 'muscles' ? 'hold' : 'play', at: m.at, shot: m.shot }, `showing ${m.name.toLowerCase()}`);
    }
  }
}
