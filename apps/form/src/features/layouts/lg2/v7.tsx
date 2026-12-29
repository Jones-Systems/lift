// 7. Across the room. New here: the phone lies on its side, leaning on a shelf, and is read from a few steps away. One giant
// number, one word for the state, and the whole field of colour is the button. It can stand upright again at any time.
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Field } from './field';
import { Person } from './figure/Person';
import { Big, Btn, ease, Said, SLOW, Stepper, T, TopLine, useMain, Word } from './kit';
import { moveOf, PLAN, SESSION, setsDone, stepOf, summary, words } from './model';
import { STATE_WORD } from './palette';
import { useX } from './session';
import { U } from './tokens';

export function V7() {
  const x = useX(), { s, go, tone, palette, key } = x, m = moveOf(s), st = stepOf(s), main = useMain();
  const [side, setSide] = useState(true), resting = s.phase === 'rest' && !s.held, working = s.phase === 'work' && !s.held;
  if (s.phase === 'today') return (
    <Field>
      <TopLine />
      <View style={p.today}>
        <T size={x.tight ? 40 : 50} face="serif" header>{s.saved ? 'Done for today' : SESSION.name}</T>
        <T size={22} face="book" color={tone.soft} style={p.gap}>{s.saved ? 'Thursday is next, with your back and arms.' : 'Three sets of lunges and two of calf raises, in about sixteen minutes.'}</T>
        {s.said ? <Said /> : null}
      </View>
      {s.saved ? <Btn id="main" label={main.label} onPress={main.act} /> : (
        <View style={p.where}>
          <T size={26} face="book">Where will your phone be?</T>
          <Btn id="main" label="Leaning across the room" onPress={() => { setSide(true); main.act(); }} />
          <Btn id="hand" line label="Close to my hand" onPress={() => { setSide(false); main.act(); }} />
        </View>
      )}
    </Field>
  );
  const long = Math.max(x.w, x.h), short = Math.min(x.w, x.h), lies = x.w > x.h, W = side ? long : x.w, H = side ? short : x.h;
  const number = s.phase === 'done' ? setsDone(s) : resting ? s.left : s.reps, small = side && H < 390, big = side ? Math.round(H * (x.scale > 1 ? 0.42 : small ? 0.6 : 0.66)) : x.tight ? 190 : 280;
  const said = s.held ? 'Your place is kept.' : resting ? 'seconds of rest' : s.phase === 'done' ? `of ${words(PLAN.length)} sets` : `${m.many}${m.each ? ` ${m.each}` : ''}`;
  const second = s.held ? '' : resting ? `Set ${st.set} of the ${m.many} comes next.` : s.phase === 'done' ? summary(s) : `Set ${st.set} of ${m.sets}, ${s.weight === null ? 'bodyweight' : `${s.weight} lb each`}`;
  const act = () => main.act();
  const step = (
    <View style={side ? p.steps : p.stepsUp}>
      <Stepper id="reps" name="repetitions" value={String(s.reps)} unit="reps" size={30} less={() => go({ type: 'reps', by: -1 })} more={() => go({ type: 'reps', by: 1 })} style={side ? null : p.grow} />
      {s.weight === null ? <Stepper name="weight" value="Bodyweight" words size={30} style={side ? null : p.grow} /> : <Stepper id="weight" name="weight" value={String(s.weight)} unit="lb" size={30} less={() => go({ type: 'weight', by: -5 })} more={() => go({ type: 'weight', by: 5 })} style={side ? null : p.grow} />}
    </View>
  );
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: tone.bg }, ease('background-color', SLOW, x.calm)]}>
      <View style={[p.plane, side && !lies ? { width: W, height: H, left: (x.w - W) / 2, top: (x.h - H) / 2, transform: [{ rotate: '90deg' }] } : { left: 0, right: 0, top: 0, bottom: 0 }, side ? p.row : p.column]}>
        <Pressable testID="anywhere" accessibilityRole="button" accessibilityLabel={`${main.label}. You can tap anywhere here.`} onPress={act} style={p.field}>
          <View style={side ? p.words : p.wordsUp}>
            <T size={small ? 20 : 24} face="strong">{STATE_WORD[key]}</T>
            <Big size={big} id="number">{number}</Big>
            <T size={small ? 26 : side ? 34 : 30} face="book" lh={1.15}>{said}</T>
            <T size={small ? 20 : 24} face="book" color={tone.soft} lh={1.25}>{second}</T>
          </View>
          {side && !resting && s.phase !== 'done' ? <View style={p.person}><Person move={m.figure} mode={working ? 'show' : 'stand'} yaw={1.15} zoom={1.04} top={10} bottom={10} calm={x.calm} label={`A person doing a ${m.name.toLowerCase()}`} /></View> : null}
        </Pressable>
        <View style={side ? p.panel : p.panelUp}>
          <View style={p.links}><Word id="turn" label={side ? 'Turn upright' : 'Lay it on its side'} size={17} onPress={() => setSide(!side)} />{s.phase === 'done' ? null : <Word id="hold" size={17} label={s.held || resting ? 'Finish' : 'Pause'} onPress={() => go({ type: s.held || resting ? 'finish' : 'hold' })} />}</View>
          {resting || s.phase === 'done' || s.held ? <View style={p.quiet}>{s.phase === 'done' || resting ? <Said /> : null}{resting ? <Word id="more" label="Rest longer" onPress={() => go({ type: 'more' })} /> : null}</View> : step}
          <Btn id="main" big label={working ? 'Done' : resting ? 'Ready now' : s.phase === 'ready' ? 'Start' : main.label} onPress={act} />
        </View>
      </View>
    </View>
  );
}
const p = StyleSheet.create({
  today: { flex: 1, paddingTop: U.u30 }, gap: { marginTop: U.u12 }, where: { gap: U.u14 },
  plane: { position: 'absolute' }, row: { flexDirection: 'row' }, column: { flexDirection: 'column' }, field: { flex: 1, flexDirection: 'row' },
  words: { flex: 1, paddingLeft: U.u40, paddingVertical: U.u18, justifyContent: 'space-between' }, wordsUp: { flex: 1, paddingHorizontal: U.u28, paddingTop: U.u24, gap: U.u6 },
  person: { width: U.part36 }, panel: { width: U.u250, paddingRight: U.u34, paddingVertical: U.u14, justifyContent: 'space-between' }, panelUp: { paddingHorizontal: U.u26, paddingBottom: U.u22, gap: U.u14 },
  links: { flexWrap: 'wrap', columnGap: U.u12, flexDirection: 'row', justifyContent: 'space-between' }, steps: { gap: U.u12 }, stepsUp: { flexDirection: 'row', gap: U.u18 }, grow: { flex: 1 }, quiet: { gap: U.u4 },
});
