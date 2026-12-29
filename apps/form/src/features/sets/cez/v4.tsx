// 4. Only the workout changes, and only while the phone is on the floor. It ends by itself and touches nothing else.
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { clock, midWork, MOVES, type Look, type Work, USUAL } from './model';
import { App, useNav } from './screens';
import { k, sp } from './tokens';
import { Btn, fill, Note, Round, Settle, Sheet, Sight, Title, useSight, Words } from './ui';

const FLOOR: Look = { size: 3, dark: true, big: true, still: true, things: 'one' };
type Face = 'cue' | 'reps' | 'load';
const FACES: readonly Face[] = ['cue', 'reps', 'load'];

export function V4({ state }: { state: string | null }) {
  const inSet = state !== null && state !== 'start' && state !== 'after' && state !== 'about', rest = state === 'rest';
  const nav = useNav(inSet ? 'workout' : 'today', inSet ? (rest ? { ...midWork(), set: 3, phase: 'rest', rest: 74, log: [...midWork().log, { move: 0, set: 2, reps: 6, weight: 60 }] } : midWork()) : null);
  const [floor, setFloor] = useState(state === 'floor' || rest || state === 'asleep' || state === 'reps'), [face, setFace] = useState<Face>(state === 'reps' ? 'reps' : 'cue'), [used, setUsed] = useState(state === 'later' || state === 'after' || state === 'floor' || state === 'reps' || state === 'asleep' || rest), [told, setTold] = useState<'step' | 'again' | 'after' | null>(state === 'floor' ? 'step' : state === 'later' ? 'again' : state === 'after' ? 'after' : null), [asleep, setAsleep] = useState(state === 'asleep'), [about, setAbout] = useState(state === 'about');
  const working = nav.place === 'workout' && nav.going && nav.w.phase !== 'over', on = floor && working;
  const enter = () => { setFloor(true); setTold(used ? null : 'step'); setUsed(true); }, leave = () => { setFloor(false); setTold(null); };
  const notice = working ? (told === 'step' && on ? <Note say="Step back. Easy to read?" testID="v4-step" tone="panel"><Btn label="Yes" tone="plain" onPress={() => setTold(null)} testID="v4-yes" /><Btn label="Show something else" tone="plain" onPress={() => { setFace(FACES[(FACES.indexOf(face) + 1) % FACES.length]); }} testID="v4-else" /></Note>
    : told === 'again' && !on ? <Note say="Last time your phone was on the floor. Same again?" testID="v4-again"><Btn label="Yes" tone="main" onPress={enter} testID="v4-again-yes" /><Btn label="Not today" tone="plain" onPress={() => setTold(null)} testID="v4-again-no" /></Note> : null)
    : told === 'after' ? <Note say="The floor view ended with your workout. Nothing here changed." testID="v4-after"><Btn label="Fine" tone="plain" onPress={() => setTold(null)} testID="v4-fine" /></Note> : null;
  const w = nav.w;
  return (
    <Sight skin="standard" look={on ? FLOOR : USUAL}>
      <App nav={{ ...nav, begin: () => { if (used) setTold('again'); nav.begin(); } }} notice={notice} onEasier={() => setAbout(true)}
        corner={working ? <FloorButton on={on} onPress={on ? leave : enter} /> : <Round glyph="floor" spoken="A view for the phone on the floor" onPress={() => setAbout(true)} testID="cez-open" />}
        set={on ? { onHome: () => nav.go('today'), onLog: () => setTold(null), middle: w.phase === 'work' || w.phase === 'rest' ? <Far w={w} face={face} onFace={setFace} /> : undefined, onDone: () => { leave(); setTold('after'); nav.go('today'); } } : { onHome: () => nav.go('today'), onDone: () => { if (used) setTold('after'); nav.go('today'); } }}>
        {asleep && on ? <Asleep w={w} onWake={() => setAsleep(false)} /> : null}
        {about ? <About used={used} onClose={() => setAbout(false)} onTry={() => { setAbout(false); nav.begin(); enter(); }} onForget={() => { setUsed(false); setAbout(false); }} /> : null}
      </App>
    </Sight>
  );
}
/** The same button in the same corner says where the phone is and takes it back. */
function FloorButton({ on, onPress }: { on: boolean; onPress: () => void }) { return <Btn label={on ? 'In my hand' : 'On the floor'} glyph={on ? 'hand' : 'floor'} size={16} grow="fixed" tall={k.stop} onPress={onPress} testID="cez-open" style={s.floor} />; }

/** One thing, as large as the width allows. The controls below stay where they were. */
function Far({ w, face, onFace }: { w: Work; face: Face; onFace: (f: Face) => void }) {
  const { width, skin, short } = useSight(), m = MOVES[w.move], room = width - 2 * k.gutter;
  if (w.phase === 'rest') return <View style={s.far} testID="v4-far"><Words bold size={26} grow="fixed">{w.rest ? 'Rest' : 'Rest is over'}</Words><Words title grow="fixed" size={w.rest ? room / 2.55 : room / 3.1} lead={1} color={skin.accent} style={s.tabular} accessibilityLabel={`${w.rest} seconds left`}>{w.rest ? clock(w.rest) : 'Ready'}</Words><Words bold size={26} grow="fixed">{`Then set ${w.set} of ${m.sets}`}</Words></View>;
  const big = face === 'cue' ? m.cues[0] : face === 'reps' ? String(m.reps) : w.weight ? `${w.weight}` : 'Body', under = face === 'cue' ? `${m.name}, set ${w.set} of ${m.sets}` : face === 'reps' ? 'reps this set' : w.weight ? 'kg on the bar' : 'weight only';
  return (
    <Settle on={face} style={s.far} testID="v4-far">
      <Words title grow="fixed" size={face === 'cue' ? (short ? 54 : 62) : short ? 150 : 210} lead={face === 'cue' ? 1.06 : 0.95} color={skin.accent} style={s.tabular} testID="v4-face">{big}</Words>
      <Words bold size={26} grow="fixed" lead={1.2}>{under}</Words>
      <View style={s.faces} accessibilityRole="radiogroup">{FACES.map((f) => <Pressable key={f} accessibilityRole="radio" accessibilityLabel={f === 'cue' ? 'Show the cue' : f === 'reps' ? 'Show the reps' : 'Show the weight'} accessibilityState={{ checked: f === face }} onPress={() => onFace(f)} testID={`v4-face-${f}`} style={[s.face, { borderRadius: skin.button, backgroundColor: f === face ? skin.picked : k.clear, borderColor: f === face ? skin.accent : skin.line }]}><Words bold={f === face} size={19} grow="fixed">{f === 'cue' ? 'Cue' : f === 'reps' ? 'Reps' : 'Weight'}</Words></Pressable>)}</View>
    </Settle>
  );
}
/** With little battery the screen rests between sets. It says so and wakes at a touch anywhere. */
function Asleep({ w, onWake }: { w: Work; onWake: () => void }) {
  const { skin } = useSight();
  return <Pressable accessibilityRole="button" accessibilityLabel="Wake the screen" onPress={onWake} testID="v4-asleep" style={[fill.over, s.asleep, { backgroundColor: skin.mist }]}><Title size={44} centre>Touch anywhere</Title><Words size={20} grow="fixed" centre>{`Low battery, so the screen rests between sets. Set ${w.set} is waiting and nothing is lost.`}</Words></Pressable>;
}
function About({ used, onClose, onTry, onForget }: { used: boolean; onClose: () => void; onTry: () => void; onForget: () => void }) {
  return (
    <Sheet testID="v4-about" foot={<><Btn label="Start workout and try it" tone="main" onPress={onTry} testID="v4-try" /><Btn label="Not now" tone="plain" onPress={onClose} testID="v4-close" /></>}>
      <Title size={27}>For a phone on the floor</Title><Words size={18}>During a set you see one thing, large enough to read standing up. The log button stays where it is.</Words><Words size={18} soft>It ends with the workout. Today, Plan and the rest never change.</Words>
      {used ? <Btn label="Stop asking about it" glyph="undo" onPress={onForget} testID="v4-forget" /> : null}
    </Sheet>
  );
}
const s = StyleSheet.create({
  floor: { paddingHorizontal: sp[14] }, far: { flexGrow: 1, justifyContent: 'center', gap: sp[8] }, tabular: { fontVariant: ['tabular-nums'] }, asleep: { alignItems: 'center', justifyContent: 'center', padding: sp[28], gap: sp[16], zIndex: 20 },
  faces: { flexDirection: 'row', gap: sp[8], paddingTop: sp[6] }, face: { flexGrow: 1, minHeight: k.touch, alignItems: 'center', justifyContent: 'center', borderWidth: k.edge, paddingHorizontal: sp[8] },
});
