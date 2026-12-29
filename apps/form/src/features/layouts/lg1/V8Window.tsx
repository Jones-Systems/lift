// 8. A design version of “One number”. The page stays white and the colour moves into one large window. The lettering is
// light and open, the person is seen close up, cut off by the window's edge, and the rest passes from left to right.
import { ScrollView } from 'react-native';
import Reanimated, { useAnimatedStyle } from 'react-native-reanimated';
import { SESSION, minutes, moveAt, platesText, setAt, thousands, volume, type MoveId } from './model';
import { MoveLines, RestStep, Top, Undo, against, goOn, nextLabel, spokenClock, timer } from './parts';
import { pale, steel, white, type Tone } from './tokens';
import { B, Enter, Main, Num, Person, Plates, Stepper, T, Wash, boxStyle, toneOf, useGlide, type Session } from './ui';

/** Close enough to see the joints that do the work. */
const CLOSE: Record<MoveId, readonly [number, number, number]> = { 'back-squat': [0.85, 0.12, 1.09], 'overhead-press': [0.6, 0.08, 1.09], 'bent-over-row': [2.2, 0.2, 1.09] };

export function InsetWindow({ x }: { x: Session }) {
  const { s, w, short, big } = x, theme = x.daylight ? pale : steel, tone = toneOf(x), m = moveAt(s), set = setAt(s), last = m.last[set.n - 1], going = s.phase === 'ready' || s.phase === 'work' || s.phase === 'rest', page: Tone = { ...theme.done, bg: white, panel: '#EEF3F6' };
  const field = x.daylight ? { today: '#F1F6F9', ready: '#F1F6F9', work: '#DCE8F0', rest: '#E6F0F2', done: '#F1F6F9' }[s.phase] : { ...{ today: steel.ready.bg, done: steel.ready.bg }, ready: steel.ready.bg, work: steel.work.bg, rest: steel.rest.bg }[s.phase];
  const text = s.phase === 'today' ? String(minutes(s)) : s.phase === 'ready' ? String(s.weight) : s.phase === 'work' ? String(s.reps) : s.phase === 'rest' ? timer(x) : thousands(volume(s.logged));
  const px = Math.round(Math.min(w * (s.phase === 'work' ? (s.reps > 9 ? 0.5 : 0.54) : s.phase === 'rest' ? 0.4 : s.phase === 'done' ? 0.3 : 0.44), short ? (s.phase === 'ready' || s.phase === 'work' ? 116 : 150) : 260)), rested = useGlide(x.rested, x.calm, 900), passed = useAnimatedStyle(() => ({ width: `${rested.value * 100}%` }));
  return (
    <B f={1} bg={page.bg} pt={x.top} pb={x.foot} g={short ? 10 : 14}>
      <B px={22}><Top x={x} tone={page} /></B>
      <B f={1} px={14}>
        <Wash to={field} calm={x.calm} r={42} style={[full, boxStyle({ clip: true })]}>
          {s.phase === 'rest' ? <Reanimated.View style={[boxStyle({ at: { l: 0, t: 0, b: 0 }, bg: x.daylight ? '#F4F9FA' : steel.ready.bg }), passed]} /> : null}
          {(s.phase === 'ready' || s.phase === 'work') && !big ? <Person x={x} tone={{ ...tone, mat: s.phase === 'work' ? tone.mat : theme.ready.mat }} view={CLOSE[m.id]} mode={s.phase === 'ready' ? 'show' : 'hold'} left={0} right={0} top={px + (short ? 14 : 30)} bottom={0} style={boxStyle({ at: { l: 0, r: 0, t: 0, b: 0 } })} /> : null}
          <B f={1} px={22} pt={short ? 10 : 18} pb={18} touch="box-none">
            <B touch="none">
              <Num key={s.phase} value={text} calm={x.calm} s={px} f="slim" c={tone.mark} tight={-0.06} line={0.98} id="number" label={s.phase === 'rest' ? spokenClock(x.left) : text} />
              <T s={19} f="strong" c={tone.soft}>{s.phase === 'today' ? 'minutes' : s.phase === 'ready' ? `lb: ${platesText(s.weight)} each side` : s.phase === 'work' ? `reps at ${s.weight} lb` : s.phase === 'rest' ? `then ${set.n === 1 ? m.name.toLowerCase() : `set ${set.n} of ${set.of}`}` : big ? 'lb lifted' : `lb lifted. ${against(s)}.`}</T>
            </B>
            {s.phase === 'rest' ? (
              <Enter calm={x.calm} style={[full, boxStyle({ mt: short ? 10 : 18, jc: 'space-between', g: 12 })]}>
                <RestStep x={x} tone={tone} bg={white} />
                <B g={short ? 2 : 8}>
                  {short || big ? null : <Plates weight={s.weight} tone={tone} h={92} />}
                  <T s={short ? 40 : 56} f="slim" c={tone.ink} tight={-0.05} line={1.1}>{`${s.reps} × ${s.weight}`}</T>
                  {big ? null : <T s={18} c={tone.ink}>{set.n === 1 ? `${m.setup}. ${platesText(s.weight)} each side.` : `${platesText(s.weight)} each side. Last time ${last ? last.join(' × ') : 'nothing here'}.`}</T>}
                </B>
              </Enter>
            ) : null}
            {!going ? <ScrollView style={full} contentContainerStyle={[atFoot, boxStyle({ g: 12, pt: 10 })]} showsVerticalScrollIndicator={false}><MoveLines s={s} tone={tone} g={14} />{s.phase === 'done' ? <T s={17} c={tone.soft}>{`Next: ${SESSION.next}, ${SESSION.nextDay}`}</T> : null}</ScrollView> : null}
          </B>
        </Wash>
      </B>
      <B px={22} g={10}>
        {s.phase === 'ready' ? <T s={18} c={page.ink}>{`${m.setup}. ${m.cue}`}</T> : s.phase === 'work' ? <T s={20} f="strong" c={page.ink}>{m.cue}</T> : <Undo x={x} tone={page} />}
        {going ? <B row={!big} g={10}><Stepper x={x} field="reps" tone={page} s={30} grow={!big} /><Stepper x={x} field="weight" tone={page} s={30} grow={!big} /></B> : null}
        <Main label={nextLabel(s)} onPress={goOn(x)} />
      </B>
    </B>
  );
}
const full = { flex: 1 } as const, atFoot = { flexGrow: 1, justifyContent: 'flex-end' } as const;
