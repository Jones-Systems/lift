// Bigger pieces that several takes use: keeping state with Undo, one practice, the days, and trying the real thing. How a
// person gets to them, and what decides the next step, is each version's own.
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { amount, goodDays, MOVEMENTS, TODAY, WEEK, type MoveId, type Step } from './data';
import { Box, Btn, Choices, Dot, I, More, Rise, SetUp, Soft, st, Stage, StopRow, T, Tap, Title, useEnded, useEnv, useTall, useRoomy, useSeconds } from './kit';
import { Person } from './person/Person';

/** State whose last change can be taken back, with words that say what changed. Undo stays on the screen somebody is on.
 * `facts` are things that happened, such as a practice that was done; Undo leaves those alone. */
export function useKeep<S extends { view: unknown; tab: unknown }>(first: S) {
  const [now, setNow] = useState(first), [last, setLast] = useState<{ said: string; was: S } | null>(null);
  return {
    now, said: last?.said ?? null,
    set: (patch: Partial<S>) => { setNow((s) => ({ ...s, ...patch })); setLast(null); },
    change: (patch: Partial<S>, said: string, facts: Partial<S> = {}) => { setLast({ said, was: { ...now, ...facts } }); setNow({ ...now, ...patch }); },
    undo: () => { if (last) { setNow({ ...last.was, view: now.view, tab: now.tab }); setLast(null); } },
  };
}
export const needsPlace = (move: MoveId) => move === 'floor' || move === 'hang';

/** The set-up that comes before anything on the floor or on a bar. */
export const BeforeStart = ({ move, name, back, onReady, onNot }: { move: MoveId; name: string; back: string; onReady: () => void; onNot: () => void }) => (
  <Stage onBack={onNot} back={back}><Title>Before you start</Title><Box mt={6} mb={14}><Soft>{`${name}. Have these ready:`}</Soft></Box><SetUp move={move} onReady={onReady} onNot={onNot} /></Stage>
);

/** One practice. The count and its button stay in one place; the cue is the largest thing on the screen. */
export function Practice({ move, step, share = 1, onDone, onLeave, back = 'Back', note }: { move: MoveId; step: Step; share?: number; onDone: (done: number) => void; onLeave: () => void; back?: string; note?: string }) {
  const { look, short } = useEnv(), tall = useTall(), [ready, setReady] = useState(!needsPlace(move)), [count, setCount] = useState(0), [running, setRunning] = useState(false), goal = Math.max(1, Math.round(step.dose * share)), held = step.unit === 'seconds', [secs] = useSeconds(running, goal), n = held ? secs : count, full = n >= goal;
  useEnded(onLeave);
  if (!ready) return <BeforeStart move={move} name={step.name} back={back} onReady={() => setReady(true)} onNot={onLeave} />;
  return (
    <Stage onBack={onLeave} back={back} scroll={false} id="go" foot={(
      <Box g={2}>
        {full ? <Btn label="Done" onPress={() => onDone(n)} /> : held ? <Btn label={running ? 'I’m down' : 'Start the count'} onPress={() => (running ? onDone(n) : setRunning(true))} /> : <Btn label={count ? 'And another' : 'That’s one'} onPress={() => setCount(count + 1)} />}
        <Box row ju="center" min={44}>{full ? <T c={look.soft} style={{ alignSelf: 'center' }}>That’s all for today.</T> : n ? <Btn kind="text" label="That’s enough for today" onPress={() => onDone(n)} /> : <T c={look.soft} style={{ alignSelf: 'center' }}>Stop whenever you like.</T>}</Box>
        <StopRow />
      </Box>
    )}>
      <Box flex={1} ju="space-between">
        <Box g={6}><T s={short ? 30 : 38} f="display" head>{step.cue}</T><Soft>{note ?? step.how}</Soft></Box>
        <Person pose={step.pose} height={tall(short ? 176 : step.pose.startsWith('hang') ? 330 : step.pose.startsWith('push') ? 210 : 290)} label={step.name} />
        <Box row al="flex-end" ju="center" g={8}><T s={52} f="number" live lh={1}>{String(n)}</T><T s={20} c={look.soft} lh={1.6}>{held ? `of ${goal} seconds` : `of ${goal}`}</T></Box>
      </Box>
    </Stage>
  );
}

/** The seven days with their workouts. Days that carry the same muscles say so, and nothing stops anyone. */
export function Days({ move, on, onChange }: { move: MoveId; on: readonly number[]; onChange: (days: number[]) => void }) {
  const { look } = useEnv(), own = (i: number) => (move === 'floor' || move === 'squat' ? WEEK[i].legs : WEEK[i].arms), good = goodDays(move), clash = on.filter((i) => own(i));
  return (
    <Box g={10}>
      <Box row ju="space-between">
        {WEEK.map((d, i) => { const is = on.includes(i); return (
          <Tap key={d.day} role="checkbox" on={is} label={`${d.day}${d.what ? `, ${d.what}` : ', free'}`} onPress={() => onChange(is ? on.filter((x) => x !== i) : [...on, i].sort((a, b) => a - b))} style={{ alignItems: 'center' }}>
            <T s={16} c={i === TODAY ? look.ink : look.soft} f={i === TODAY ? 'strong' : 'body'} lh={1.2} center>{d.day.slice(0, 2)}</T>
            <View style={{ width: 42, height: 42, borderRadius: 21, marginTop: 4, alignItems: 'center', justifyContent: 'center', backgroundColor: is ? look.accent : look.quiet }}>{is ? <I name="check" size={18} c={look.onAccent} /> : d.what ? <I name="dumbbell" size={17} c={look.soft} /> : null}</View>
          </Tap>); })}
      </Box>
      <Soft s={16} live>{!on.length ? 'No days chosen. It will wait until you ask for it.' : clash.length ? `${clash.map((i) => WEEK[i].day).join(' and ')} already work${clash.length > 1 ? '' : 's'} the same muscles. Do it first that day, or pick ${WEEK[good.find((g) => !on.includes(g)) ?? good[0]].day}.` : 'These sit well beside your workouts.'}</Soft>
    </Box>
  );
}
export const dayWords = (days: readonly number[]): string => (days.length ? days.map((i) => (i === TODAY ? 'today' : WEEK[i].day)).join(', ').replace(/, ([^,]*)$/, ' and $1') : 'when you ask');

/** Trying the whole movement: set up, one go, and three ways it can end. None of them is a failure. */
export function RealTry({ move, onDid, onNearly, onNot, back = 'Back', lead }: { move: MoveId; onDid: () => void; onNearly: () => void; onNot: () => void; back?: string; lead?: string }) {
  const { short } = useEnv(), tall = useTall(), m = MOVEMENTS[move], [ready, setReady] = useState(false);
  useEnded(onNot);
  if (!ready) return <Stage onBack={onNot} back={back}><Title>{lead ?? 'Try the whole thing'}</Title><Box mt={8} mb={12}><T>{m.day}</T></Box><SetUp move={move} onReady={() => setReady(true)} onNot={onNot} /></Stage>;
  return (
    <Stage onBack={onNot} back={back} scroll={false} foot={<Box g={6}><Btn label="I did it" onPress={onDid} /><Btn kind="quiet" label="Nearly, or with a little help" onPress={onNearly} /><Btn kind="text" label="Not today" onPress={onNot} /><StopRow /></Box>}>
      <Box flex={1} ju="space-evenly"><T s={short ? 24 : 30} f="display" head>{m.day}</T><Person pose={m.real} height={tall(short ? 170 : 290)} label={m.name} /></Box>
    </Stage>
  );
}
/** The day somebody can do it. Quiet on purpose: the sentence is the reward. */
export function CanDo({ move, onPick, children, foot, person = true }: { person?: boolean; move: MoveId; onPick: (choice: string) => void; children?: ReactNode; foot?: ReactNode }) {
  const { look, short } = useEnv(), m = MOVEMENTS[move];
  return (
    <Stage bg={look.wash} foot={foot} id="can">
      <Rise style={st.grow}><Box g={14} flex={1}>
        <Soft>Wednesday, December 30</Soft><T s={short ? 32 : 40} f="display" head>{`You can ${m.can}.`}</T>
        {person ? <Person pose={m.real} height={short ? 170 : move === 'push' ? 200 : 250} label={m.name} ground={look.wash} /> : null}
        {children}<T f="strong">Keep it, or let it be?</T>
        <Box g={8}>{m.after.map((a) => <Tap key={a} label={a} onPress={() => onPick(a)} style={{ minHeight: 52, borderRadius: look.radius, paddingHorizontal: 16, paddingVertical: 10, backgroundColor: look.paper }}><T f="strong" lh={1.28}>{a}</T></Tap>)}</Box>
      </Box></Rise>
    </Stage>
  );
}
/** Their own reason, kept where they can find it and change it. */
export const Why = ({ move, at, onPick }: { move: MoveId; at: string | null; onPick: (why: string) => void }) => { const { whys } = MOVEMENTS[move]; return <More label="Why I’m doing this"><Choices of={whys.map((w) => [w, w] as const)} at={at !== null && whys.includes(at) ? at : whys[0]} onPick={onPick} /></More>; };
/** What somebody chose to do with it afterwards, as a sentence. */
export const keptLine = (kept: string) => (/^Leave/.test(kept) ? 'It’s yours. Nothing is planned.' : `You keep it: ${kept[0].toLowerCase()}${kept.slice(1)}.`);
/** A small row of dots for the five steps, with words beside it for anyone who can't see it. */
export const Place = ({ at, of = 5 }: { at: number; of?: number }) => <Box row g={6} al="center" label={`Step ${at + 1} of ${of}`}>{Array.from({ length: of }, (_, i) => <Dot key={i} on={i <= at} size={i === at ? 12 : 8} />)}</Box>;
export const doseLine = (step: Step, share = 1) => `${amount(step, share)}, about ${step.minutes} minutes`;
export const useSide = () => !useRoomy();
