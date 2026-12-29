// 3. Now over next. Two fields of colour: the large one is what you are doing, the small one under it is what comes after, in
// its own colour. Pressing the button slides the next colour up to become now. Added idea: while you rest, the small field
// says which plates to change for the next movement.
import { useEffect, type ReactNode } from 'react';
import { ScrollView } from 'react-native';
import Reanimated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { MOVES, SESSION, clock, minutes, moveAt, platesText, setAt, thousands, volume, type MoveId, type Phase } from './model';
import { MoveLines, RestStep, SetPills, Top, Undo, against, goOn, nextLabel, spokenClock, timer } from './parts';
import { ms, pale, steel } from './tokens';
import { B, Main, Num, Person, Plates, Stepper, T, Wash, boxStyle, toneOf, type Session } from './ui';

/** Turned far enough that the bar stays clear of the number beside it. */
const TURNED: Record<MoveId, readonly [number, number, number]> = { 'back-squat': [0.98, 0.12, 1], 'overhead-press': [0.9, 0.1, 1], 'bent-over-row': [1.15, 0.12, 1] };

export function NowNext({ x }: { x: Session }) {
  const { s, h, w, short, big } = x, tone = toneOf(x), m = moveAt(s), set = setAt(s), theme = x.daylight ? pale : steel, going = s.phase === 'ready' || s.phase === 'work' || s.phase === 'rest';
  const lastSet = s.at + 1 >= s.plan.length, after: Phase = s.phase === 'today' ? 'ready' : s.phase === 'ready' ? 'work' : s.phase === 'work' ? (lastSet ? 'done' : 'rest') : s.phase === 'rest' ? (set.n === 1 ? 'ready' : 'work') : 'today';
  const next = theme[after], low = big ? 250 : short ? 176 : 206, high = h - low;
  const coming = s.phase === 'today' ? ['Get ready', `Back squat, ${s.weights[0]} lb`] : s.phase === 'ready' ? ['Working', `${s.reps} reps at ${s.weight} lb`] : s.phase === 'work' ? (lastSet ? ['Done', 'This is the last set'] : ['Resting', `${clock(m.rest - s.cut)}, then ${set.n < set.of ? `set ${set.n + 1}` : MOVES[s.plan[s.at + 1].move].name.toLowerCase()}`])
    : s.phase === 'rest' ? (set.n === 1 ? ['Get ready', `${m.name}, ${s.weight} lb`] : ['Working', `${s.reps} reps at ${s.weight} lb`]) : ['', `${SESSION.next} on ${SESSION.nextDay}`];
  const number = Math.round(w * (s.phase === 'rest' ? 0.4 : s.phase === 'done' ? 0.28 : s.phase === 'today' ? 0.46 : 0.36) * (short ? 0.82 : 1) * (big ? 0.78 : 1));
  return (
    <Wash to={next.bg} calm={x.calm} style={full}>
      <Slide key={`${s.phase}-${s.at}`} calm={x.calm} from={high} style={[boxStyle({ h: high, bg: tone.bg, px: 22, pt: x.top, pb: 16, rb: 38, clip: true })]}>
        <Top x={x} tone={tone} />
        <B f={1}>
          {s.phase === 'ready' || s.phase === 'work' ? (
            <>
              {big ? null : <Person x={x} tone={tone} mode={s.phase === 'ready' ? 'show' : 'hold'} view={TURNED[m.id]} left={w * 0.4} right={18} top={10} bottom={10} style={boxStyle({ at: { l: -22, r: -22, t: 0, b: 0 } })} />}
              <B f={1} jc="center" g={short ? 4 : 10} touch="none">
                {s.phase === 'ready' ? (
                  <><Num value={String(s.weight)} calm={x.calm} s={Math.round(number * 0.62)} f="num" c={tone.mark} tight={-0.05} id="number" /><T s={18} f="strong" c={tone.soft}>lb</T>{big ? null : <Plates weight={s.weight} tone={tone} h={short ? 56 : 76} />}<T s={18} c={tone.ink}>{big ? `${platesText(s.weight)} each side` : `${platesText(s.weight)}\neach side`}</T></>
                ) : (
                  <><Num value={String(s.reps)} calm={x.calm} s={Math.round(number * 1.25)} f="num" c={tone.mark} tight={-0.055} line={0.92} id="number" /><T s={18} f="strong" c={tone.soft}>reps</T><T s={18} c={tone.ink} style={big ? undefined : narrow}>{m.cue}</T></>
                )}
              </B>
            </>
          ) : s.phase === 'rest' ? (
            <B f={1} jc="center" g={short ? 8 : 16}>
              <T s={number} f="num" c={tone.mark} tight={-0.055} line={0.95} id="number" label={spokenClock(x.left)}>{timer(x)}</T>
              <B row wrap jc="space-between" ai="center" g={8}><RestStep x={x} tone={tone} /></B>
              {short ? null : <SetPills x={x} tone={tone} />}
            </B>
          ) : (
            <ScrollView contentContainerStyle={middle} showsVerticalScrollIndicator={false}>
              <T s={number} f="num" c={tone.mark} tight={-0.055} line={0.98} id="number">{s.phase === 'done' ? thousands(volume(s.logged)) : String(minutes(s))}</T>
              <T s={20} f="strong" c={tone.soft}>{s.phase === 'done' ? `lb lifted. ${against(s)}` : 'minutes'}</T>
              <B mt={short ? 12 : 26}><MoveLines s={s} tone={tone} g={14} /></B>
            </ScrollView>
          )}
        </B>
        {s.phase === 'rest' || s.phase === 'done' ? <Undo x={x} tone={tone} /> : null}
        {going ? <B row={!big} g={10} mt={8}><Stepper x={x} field="reps" tone={tone} s={30} grow={!big} /><Stepper x={x} field="weight" tone={tone} s={30} grow={!big} /></B> : null}
      </Slide>
      <B f={1} px={22} pt={16} pb={x.foot} jc="space-between">
        <B row ai="center" jc="space-between" g={10}>
          <B f={1}><T s={17} c={next.soft}>{coming[0] ? `Next: ${coming[0].toLowerCase()}` : 'Next'}</T><T s={short ? 21 : 23} f="bold" c={next.ink}>{coming[1]}</T>{s.phase === 'rest' && set.n === 1 ? <T s={17} c={next.ink}>{`Change to ${platesText(s.weight)} each side`}</T> : null}</B>
          {(s.phase === 'rest' && set.n === 1) || s.phase === 'today' ? <Plates weight={s.weight} tone={next} h={short ? 50 : 62} /> : null}
        </B>
        <Main label={nextLabel(s)} onPress={goOn(x)} />
      </B>
    </Wash>
  );
}
/** The next colour comes up from where it was waiting. */
function Slide({ children, calm, from, style }: { children: ReactNode; calm: boolean; from: number; style: object }) {
  const k = useSharedValue(calm ? 0 : 1), first = useSharedValue(0);
  useEffect(() => { if (calm) { first.value = 0; first.value = withTiming(1, { duration: ms.calm }); return; } first.value = 1; k.value = withTiming(0, { duration: ms.slide, easing: Easing.bezier(0.22, 1, 0.36, 1) }); }, [calm, first, k]);
  const moving = useAnimatedStyle(() => ({ opacity: first.value, transform: [{ translateY: from * k.value }] }));
  return <Reanimated.View style={[style, moving]}>{children}</Reanimated.View>;
}
const full = { flex: 1 } as const, middle = { flexGrow: 1, justifyContent: 'center' } as const, narrow = boxStyle({ mw: 128 });
