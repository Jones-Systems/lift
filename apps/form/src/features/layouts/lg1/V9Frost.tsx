// 9. A design version of “Level”. The level is a sheet of frosted glass in front of the person: it rises a step for every rep
// you tap, and the person does that rep with you. While you rest it sinks and clears. Controls are frosted as well.
import type { ReactNode } from 'react';
import { ScrollView, type StyleProp, type ViewStyle } from 'react-native';
import Reanimated, { useAnimatedStyle } from 'react-native-reanimated';
import { SESSION, minutes, moveAt, platesText, setAt, thousands, volume, type MoveId } from './model';
import { MoveLines, RestStep, Undo, against, goOn, nextLabel, spokenClock, timer } from './parts';
import { glass, pale, steel } from './tokens';
import { B, Daylight, Main, Num, Person, Press, Round, Stepper, T, WORD, Wash, boxStyle, toneOf, useGlide, type Session } from './ui';

/** Turned far enough that the bar takes little width and leaves the left side to the number. */
const TURNED: Record<MoveId, readonly [number, number, number]> = { 'back-squat': [1.02, 0.1, 1], 'overhead-press': [0.95, 0.1, 1], 'bent-over-row': [1.2, 0.1, 1] };

export function Frost({ x }: { x: Session }) {
  const { s, h, w, short, big } = x, base = toneOf(x), going = s.phase === 'ready' || s.phase === 'work' || s.phase === 'rest', m = moveAt(s), set = setAt(s);
  // Getting ready and resting are half a step deeper here than elsewhere, so that the glass has something to be lighter than.
  const under = x.daylight ? { today: '#EDF3F7', ready: '#EDF3F7', work: '#DCE8F0', rest: '#E3EEF1', done: '#EDF3F7' }[s.phase] : { today: '#D3E1EA', ready: '#D3E1EA', work: steel.work.bg, rest: '#BAD4DB', done: '#D3E1EA' }[s.phase], tone = { ...base, bg: under, panel: glass.control, mat: x.daylight ? pale.work.mat : s.phase === 'work' ? base.mat : '#BDD0DC' };
  const dock = big ? 380 : short ? 210 : 236, head = x.top + (short ? 60 : 76), span = h - dock - head;
  const share = s.phase === 'work' ? Math.min(1, s.count / m.reps) : s.phase === 'rest' ? Math.ceil(x.left) / s.restFor : s.phase === 'ready' ? 0 : s.phase === 'today' && !short && !big ? 0.12 : 1, glide = useGlide(dock + span * share, x.calm, s.phase === 'rest' ? 900 : 520), sheet = useAnimatedStyle(() => ({ height: glide.value }));
  const text = s.phase === 'today' ? String(minutes(s)) : s.phase === 'ready' ? String(s.weight) : s.phase === 'work' ? String(s.count) : s.phase === 'rest' ? timer(x) : thousands(volume(s.logged)), px = Math.round(w * (s.phase === 'work' ? (s.count > 9 ? 0.3 : 0.42) : s.phase === 'ready' ? 0.26 : s.phase === 'done' ? 0.3 : s.phase === 'today' ? 0.32 : 0.38) * (short ? 0.86 : 1));
  const unit = s.phase === 'today' ? 'minutes' : s.phase === 'ready' ? `lb: ${platesText(s.weight)} each side` : s.phase === 'work' ? `of ${m.reps} reps` : s.phase === 'rest' ? `then ${set.n === 1 ? m.name.toLowerCase() : `set ${set.n} of ${set.of}`}` : `lb lifted. ${against(s)}.`;
  return (
    <Wash to={under} calm={x.calm} style={full}>
      {s.phase !== 'done' && !big && !(short && s.phase === 'today') ? <Person x={x} tone={tone} view={TURNED[m.id]} quiet={s.phase !== 'ready'} reps={s.phase === 'work' ? s.count : undefined} mode={s.phase === 'work' ? 'once' : s.phase === 'ready' ? 'show' : 'stand'} left={w * (s.phase === 'rest' ? 0.16 : s.phase === 'today' ? 0.48 : 0.36)} right={w * (s.phase === 'rest' ? 0.16 : 0.02)} top={head + (s.phase === 'rest' ? px + 44 : short ? 0 : 14)} bottom={s.phase === 'today' ? dock + span * 0.12 + 14 : dock + 8} style={boxStyle({ at: { l: 0, r: 0, t: 0, b: 0 } })} /> : null}
      <Reanimated.View pointerEvents="none" style={[boxStyle({ at: { l: 0, r: 0, b: 0 }, rt: 34, clip: true }), sheet]}><Glass style={full} /></Reanimated.View>
      {s.phase === 'work' ? <Press onPress={() => x.act({ type: 'count', by: 1 })} id="tap" label={`Count a rep. ${s.count} of ${m.reps}`} style={boxStyle({ at: { l: 0, r: 0, t: head, b: dock } })}>{null}</Press> : null}
      <B at={{ t: x.top, l: 22, r: 22 }} touch="box-none">
        <B row ai="flex-start" g={8} touch="box-none">
          <B f={1}><T s={22} f="bold" c={tone.ink} heading live id="state">{WORD[s.phase]}</T><T s={17} c={tone.soft}>{going ? `${m.name}, set ${set.n} of ${set.of}` : SESSION.name}</T></B>
          <Daylight x={x} tone={tone} />{going ? <Round icon="flag" label="Finish now" onPress={() => x.act({ type: 'finish' })} tone={tone} id="finish" /> : null}
        </B>
        {big && !going ? null : <B mt={short ? 6 : 16} touch="none"><Num key={s.phase} value={text} calm={x.calm} s={px} f="num" c={tone.mark} line={0.98} id="number" label={s.phase === 'rest' ? spokenClock(x.left) : text} /><T s={18} f="strong" c={tone.ink} style={boxStyle({ mw: s.phase === 'ready' ? 150 : 300 })}>{unit}</T></B>}
      </B>
      {big && !going ? (
        <B at={{ t: x.top + 104, l: 22, r: 22, b: x.foot + (s.phase === 'done' ? 170 : 82) }}><ScrollView style={full} contentContainerStyle={boxStyle({ g: 14 })} showsVerticalScrollIndicator={false}><B><T s={104} f="num" c={tone.mark} line={0.98} id="number">{text}</T><T s={18} f="strong" c={tone.ink}>{unit}</T></B><MoveLines s={s} tone={tone} g={14} />{s.phase === 'done' ? <T s={17} c={tone.soft}>{`Next: ${SESSION.next}, ${SESSION.nextDay}`}</T> : null}</ScrollView></B>
      ) : null}
      <B at={{ b: x.foot, l: 22, r: 22 }} g={10}>
        {!going && !big ? <B g={18} pb={short ? 14 : 60}><MoveLines s={s} tone={tone} g={18} size={20} />{s.phase === 'done' ? <T s={17} c={tone.soft}>{`Next: ${SESSION.next}, ${SESSION.nextDay}`}</T> : null}</B> : null}
        {s.phase === 'done' ? <Undo x={x} tone={tone} /> : null}
        {going ? (
          <>
            <B min={48} jc="center">
              {s.phase === 'work' ? <B row ai="center" jc="space-between" g={8}><T s={18} f="strong" c={tone.ink}>{s.count ? m.cue : 'Tap above for each rep'}</T>{s.count ? <Press onPress={() => x.act({ type: 'count', by: -1 })} id="uncount" label="Take one rep off" style={boxStyle({ min: 48, r: 24, px: 17, bg: tone.panel, jc: 'center' })}><T s={17} f="strong" c={tone.ink}>−1</T></Press> : null}</B>
                : s.phase === 'rest' ? <B row wrap ai="center" jc="space-between" g={8}><RestStep x={x} tone={tone} /><Press onPress={() => x.act({ type: 'undo' })} id="undo" label={`Undo. ${s.undo ?? ''}`} style={boxStyle({ min: 48, r: 24, px: 17, bg: tone.panel, jc: 'center' })}><T s={17} f="strong" c={tone.ink}>Undo set</T></Press></B>
                : <T s={18} f="strong" c={tone.ink}>{`${m.setup}. ${m.cue}`}</T>}
            </B>
            <B row={!big} g={10}><Stepper x={x} field="reps" tone={tone} s={30} grow={!big} /><Stepper x={x} field="weight" tone={tone} s={30} grow={!big} /></B>
          </>
        ) : null}
        <Main label={nextLabel(s)} onPress={goOn(x)} />
      </B>
    </Wash>
  );
}
/** Clear enough to see the person through, light enough to read on. */
const Glass = ({ style, children }: { style?: StyleProp<ViewStyle>; children?: ReactNode }) => <B style={[glass.sheet as unknown as ViewStyle, style]}>{children}</B>;
const full = { flex: 1 } as const;
