// Lines of text and small groups that several versions place in different spots.
import type { ReactNode } from 'react';
import { ScrollView } from 'react-native';
import { MOVES, SESSION, clock, elapsed, minutes, moveAt, setAt, thousands, volume, volumeLast, type Log, type State } from './model';
import type { Tone } from './tokens';
import { B, Daylight, Press, Round, T, Undo, WORD, boxStyle, type Session } from './ui';

/** The state in words, where you are, and two quiet buttons. */
export function Top({ x, tone, line, word, bg, children }: { x: Session; tone: Tone; line?: string; word?: string; bg?: string; children?: ReactNode }) {
  const { s } = x, going = s.phase !== 'today' && s.phase !== 'done', set = setAt(s);
  return (
    <B row ai="flex-start" g={8}>
      <B f={1} g={1}>
        <T s={22} f="bold" c={tone.ink} heading live id="state">{word ?? WORD[s.phase]}</T>
        <T s={17} c={tone.soft} id="where">{line ?? (going ? `${moveAt(s).name}, set ${set.n} of ${set.of}` : `${SESSION.name}, ${s.phase === 'done' ? `${Math.max(1, Math.round(elapsed(s, x.now) / 60))} min` : `${minutes(s)} min`}`)}</T>
      </B>
      {children}
      <Daylight x={x} tone={tone} bg={bg} />
      {going ? <Round icon="flag" label="Finish now" onPress={() => x.act({ type: 'finish' })} tone={tone} bg={bg} id="finish" /> : null}
    </B>
  );
}
/** “6, 6, 5 at 155” or “3 × 6 at 155”. */
export function did(logs: readonly Pick<Log, 'reps' | 'weight'>[]): string {
  if (!logs.length) return 'Not today';
  const load = logs.every((l) => l.weight === logs[0].weight), same = load && logs.every((l) => l.reps === logs[0].reps);
  return same ? `${logs.length} × ${logs[0].reps} at ${logs[0].weight}` : load ? `${logs.map((l) => l.reps).join(', ')} at ${logs[0].weight}` : logs.map((l) => `${l.reps} × ${l.weight}`).join(', ');
}
export const planned = (s: State, i: number): string => { const n = s.plan.filter((p) => p.move === i).length; return n ? `${n} × ${MOVES[i].reps} at ${s.weights[i]}` : 'Left out'; };
export const against = (s: State): string => { const d = volume(s.logged) - volumeLast(); return d === 0 ? 'Same as last time' : `${thousands(Math.abs(d))} lb ${d > 0 ? 'more' : 'less'} than last time`; };

/** The three movements with their numbers: planned on Today, lifted at the end. */
export function MoveLines({ s, tone, g = 12, size = 19 }: { s: State; tone: Tone; g?: number; size?: number }) {
  return (
    <B g={g}>
      {MOVES.map((m, i) => (
        <B key={m.id} row wrap ai="baseline" jc="space-between" g={8}>
          <T s={size} f="strong" c={tone.ink}>{m.name}</T><T s={size} c={tone.soft}>{s.phase === 'done' ? did(s.logged.filter((l) => l.move === i)) : planned(s, i)}</T>
        </B>
      ))}
    </B>
  );
}
/** The sets of this movement, side by side: what was done, what is on, what is next. */
export function SetPills({ x, tone, bg, onBg }: { x: Session; tone: Tone; bg?: string; onBg?: string }) {
  const { s } = x, here = s.plan[s.at], logs = s.logged.filter((l) => l.move === here.move), of = setAt(s).of;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={still} contentContainerStyle={boxStyle({ row: true, g: 8 })}>
      {Array.from({ length: of }, (_, i) => {
        const l = logs[i], now = i === here.set, ink = now ? (onBg ? tone.ink : tone.bg) : tone.ink;
        return <B key={i} r={22} px={16} py={9} bg={now ? onBg ?? tone.ink : bg ?? tone.panel}><T s={17} f="strong" c={ink}>{l ? `${l.reps} × ${l.weight}` : now ? x.w < 390 || x.big ? `${s.reps} × ${s.weight}` : `Set ${i + 1}: ${s.reps} × ${s.weight}` : `${MOVES[here.move].reps} × ${s.weights[here.move]}`}</T></B>;
      })}
    </ScrollView>
  );
}
/** Fifteen seconds less or more, beside the time they change. */
export const RestStep = ({ x, tone, bg }: { x: Session; tone: Tone; bg?: string }) => (
  <B row g={8}>
    {[-15, 15].map((by) => <Press key={by} onPress={() => x.act({ type: 'more-rest', by })} id={by > 0 ? 'rest-more' : 'rest-less'} label={by > 0 ? '15 seconds more' : '15 seconds less'} style={boxStyle({ min: 48, r: 24, px: 17, bg: bg ?? tone.panel, ai: 'center', jc: 'center' })}><T s={17} f="strong" c={tone.ink}>{by > 0 ? '+15 s' : '−15 s'}</T></Press>)}
  </B>
);
export const spokenClock = (n: number): string => `${Math.floor(n / 60)} minutes ${Math.round(n % 60)} seconds`;
export const nextLabel = (s: State): string => {
  const set = setAt(s);
  return s.phase === 'ready' ? `Start set ${set.n}` : s.phase === 'work' ? `Log ${s.reps} × ${s.weight}` : s.phase === 'rest' ? (set.n === 1 ? `Set up ${moveAt(s).name.toLowerCase()}` : `Start set ${set.n}`) : s.phase === 'today' ? `Start ${SESSION.name}` : 'Back to today';
};
/** The one next step from any state. */
export const goOn = (x: Session) => () => x.act({ type: ({ today: 'start', ready: 'begin', work: 'log', rest: 'next', done: 'again' } as const)[x.s.phase] });
export const timer = (x: Session): string => clock(Math.ceil(x.left));
export { Undo };
const still = { flexGrow: 0 } as const;
