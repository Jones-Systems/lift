// 1. One number. The colour owns the whole screen and the only thing on it, apart from the person, is the number that
// matters now: minutes, pounds to load, reps, time left, pounds lifted. The controls never leave the bottom.
import { ScrollView } from 'react-native';
import { SESSION, minutes, moveAt, platesText, thousands, volume } from './model';
import { MoveLines, RestStep, SetPills, Top, Undo, against, goOn, nextLabel, spokenClock, timer } from './parts';
import { pale, steel } from './tokens';
import { B, Enter, Main, Num, Person, Stepper, T, Wash, boxStyle, mix, toneOf, type Session } from './ui';

export function OneNumber({ x }: { x: Session }) {
  const { s, w, short, big } = x, base = toneOf(x), m = moveAt(s), going = s.phase === 'ready' || s.phase === 'work' || s.phase === 'rest';
  // While you rest the screen brightens a little at a time, and is as light as “Get ready” when the time is up.
  const lit = Math.round(x.rested * 30) / 30;
  const tone = s.phase !== 'rest' ? base : { ...base, bg: x.daylight ? mix(pale.rest.bg, pale.ready.bg, lit) : mix(steel.rest.bg, steel.ready.bg, lit), panel: x.daylight ? base.panel : mix(steel.rest.panel, steel.ready.panel, lit) };
  const text = s.phase === 'today' ? String(minutes(s)) : s.phase === 'ready' ? String(s.weight) : s.phase === 'work' ? String(s.reps) : s.phase === 'rest' ? timer(x) : thousands(volume(s.logged));
  const wide = s.phase === 'work' ? (text.length > 1 ? 0.5 : 0.56) : s.phase === 'today' ? 0.6 : s.phase === 'ready' ? 0.42 : s.phase === 'rest' ? (text.length > 4 ? 0.36 : 0.46) : 0.32, px = Math.round(Math.min(w * wide, short ? (s.phase === 'ready' ? 112 : s.phase === 'work' ? 136 : 180) : 330));
  const unit = s.phase === 'today' ? 'minutes' : s.phase === 'ready' ? 'lb on the bar' : s.phase === 'work' ? `reps at ${s.weight} lb` : s.phase === 'rest' ? '' : 'lb lifted';
  const last = m.last[s.plan[s.at]?.set ?? 0];
  return (
    <Wash to={tone.bg} calm={x.calm} style={fill}>
      <B f={1} pt={x.top} pb={x.foot} px={22}>
        <Top x={x} tone={tone} />
        <B f={1}>
          {(s.phase === 'ready' || s.phase === 'work') && !big ? (
            // The person stands in front of the number, never over it.
            <Person x={x} tone={tone} mode={s.phase === 'ready' ? 'show' : 'hold'} left={20} right={20} top={px * 0.92 + (short ? 30 : 42)} bottom={14} style={across} />
          ) : null}
          {s.phase === 'today' && !big && !short ? <Person x={x} tone={tone} quiet mode="stand" left={w * 0.3} right={6} top={px * 0.86 - 10} bottom={138} style={across} /> : null}
          <B touch="none" mt={short ? 2 : 10}>
            <Num key={s.phase} value={text} calm={x.calm} s={px} f="num" c={tone.mark} tight={-0.055} line={0.92} id="number" label={s.phase === 'rest' ? spokenClock(x.left) : `${text} ${unit}`} />
            {unit ? <T s={20} f="strong" c={tone.soft}>{unit}</T> : null}
          </B>
          {s.phase === 'rest' ? (
            <Enter calm={x.calm} style={[fill, boxStyle({ g: 14, pt: 10, pb: 6 })]}>
              <RestStep x={x} tone={tone} />
              <ScrollView style={fill} contentContainerStyle={foot} showsVerticalScrollIndicator={false}>
              <T s={19} c={tone.ink}>{s.plan[s.at].set === 0 ? `${m.name} is next. ${m.setup}, ${platesText(s.weight)} each side.` : `Last time you did ${last ? last.join(' × ') : 'nothing here'}.`}</T>
              <SetPills x={x} tone={tone} />
              </ScrollView>
            </Enter>
          ) : null}
          {!going ? (
            <ScrollView style={[fill, s.phase === 'today' ? boxStyle({ mb: 12 }) : null]} contentContainerStyle={foot} showsVerticalScrollIndicator={false}>
              {s.phase === 'done' ? <T s={19} f="strong" c={tone.ink}>{against(s)}</T> : null}
              <MoveLines s={s} tone={tone} />
              {s.phase === 'done' ? <T s={17} c={tone.soft}>{`Next: ${SESSION.next}, ${SESSION.nextDay}`}</T> : null}
            </ScrollView>
          ) : null}
        </B>
        <B g={10}>
          {s.phase === 'ready' ? <T s={18} c={tone.ink}>{`${m.setup}. ${platesText(s.weight)} each side.`}</T> : s.phase === 'work' ? <T s={20} f="strong" c={tone.ink}>{m.cue}</T> : <Undo x={x} tone={tone} />}
          {going ? <B row={!big} g={10}><Stepper x={x} field="reps" tone={tone} s={30} grow={!big} /><Stepper x={x} field="weight" tone={tone} s={30} grow={!big} /></B> : null}
          <Main label={nextLabel(s)} onPress={goOn(x)} />
        </B>
      </B>
    </Wash>
  );
}
const across = boxStyle({ at: { l: -22, r: -22, t: 0, b: 0 } }), fill = { flex: 1 } as const, foot = [{ flexGrow: 1, justifyContent: 'flex-end' as const }, boxStyle({ g: 14, pb: 10 })];
