// 6. A stage to move on at the same time as others. New here: a session side by side with no camera and no talking, where
// all you see of each other is that someone finished a set.
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { t } from '../../../variants/a/theme';
import { SESSION } from './data';
import { moveInfo, type MoveId } from './figure/moves';
import { useApi } from './state';
import { c, st, z } from './tokens';
import { Btn, Chip, Enter, Icon, Link, Mover, NoGroup, PrivacyButton, Round, Said, Screen, Txt, useRoomy, useShort } from './ui';

const TOTAL = SESSION.reduce((n, m) => n + m.sets, 0);
/** Where the two others are after each of your sets. Invented, and never a race. */
const OTHERS = ['Joan is on set one. Tom is getting ready.', 'Joan and Tom finished a set.', 'Joan is taking a rest.', 'Tom finished the squats.', 'Joan is on lunges too.', 'Tom is on calf raises.', 'Joan and Tom are finishing.'];
type Phase = 'invite' | 'ask' | 'doing' | 'done';
export default function SideBySide() {
  const { d, change, state, height } = useApi(), [phase, setPhase] = useState<Phase>(state === 'session' ? 'doing' : 'invite'), [shown, setShown] = useState<MoveId>('squat'), roomy = useRoomy();
  if (!d.inGroup) return <Screen><NoGroup /></Screen>;
  if (phase === 'doing') return <Doing onDone={() => setPhase('done')} onStop={() => setPhase('invite')} />;
  if (phase === 'done') return <Done onClose={() => setPhase('invite')} />;
  return (
    <Screen tone={c.mist} tabTone={c.paper}>
      <View style={[st.gutter, st.between]}><Txt role="body" style={[st.soft, st.shrink]}>Morning Crew</Txt><PrivacyButton tone={c.white} /></View>
      <Mover move={shown} ground="mist" style={roomy ? { height: height * z.stageLow } : st.fill} />
      <ScrollView style={[s.panel, roomy ? st.fill : s.fit]} contentContainerStyle={s.panelIn} showsVerticalScrollIndicator={false}>
        {phase === 'invite' ? (
          <Enter key="invite" style={st.g12}>
            <Txt role="pageTitle" accessibilityRole="header">Thursday at 8:30, side by side</Txt>
            <Txt role="body">Joan and Tom, each at home. No camera, no talking. You only see when someone finishes a set.</Txt>
            <Said at="join" />
            {d.joined ? <><Btn label="It’s time. Get ready" onPress={() => setPhase('ask')} testID="lc3-ready" /><Link label="I can’t make it" onPress={() => change('join', 'No problem. They’ll start without you.', { joined: false })} testID="lc3-unjoin" /></> : <Btn label="I’ll be there" onPress={() => change('join', 'You’re in for Thursday.', { joined: true })} testID="lc3-join" />}
          </Enter>
        ) : (
          <Enter key="ask" style={st.g12}>
            <Txt role="sectionTitle" accessibilityRole="header">15 minutes, bodyweight</Txt>
            <View>{SESSION.map((x) => <Pressable key={x.move} testID={`lc3-peek-${x.move}`} accessibilityRole="button" accessibilityLabel={`${moveInfo(x.move).name}, ${x.sets} sets of ${x.reps}. Show it`} onPress={() => setShown(x.move)} style={({ pressed }) => [s.item, pressed && st.pressed]}><Txt role={shown === x.move ? 'bodyStrong' : 'body'} style={[st.fill, shown === x.move && st.green]}>{moveInfo(x.move).name}</Txt><Txt role="body" style={st.soft}>{`${x.sets} × ${x.reps}`}</Txt></Pressable>)}</View>
            <View style={st.row}><Btn kind="quiet" label="Not yet" onPress={() => setPhase('invite')} testID="lc3-not-yet" /><Btn label="Start together" onPress={() => setPhase('doing')} style={st.fill} testID="lc3-start" /></View>
          </Enter>
        )}
      </ScrollView>
    </Screen>
  );
}
/** One movement at a time. The figure and words change; the sets, the count and Log set never move. */
function Doing({ onDone, onStop }: { onDone: () => void; onStop: () => void }) {
  const { height, change, note, clear } = useApi(), [logged, setLogged] = useState<readonly number[]>([]), n = logged.length, roomy = useRoomy(), short = useShort();
  let left = Math.min(n, TOTAL - 1), m = 0; while (left >= SESSION[m].sets) { left -= SESSION[m].sets; m += 1; }
  const item = SESSION[m], info = moveInfo(item.move), first = n - left, [reps, setReps] = useState(item.reps);
  useEffect(() => { setReps(item.reps); }, [item.reps, n]);
  const log = () => { change('set', `Set ${left + 1} logged, ${reps} reps.`, {}, () => setLogged(logged)); setLogged([...logged, reps]); if (n + 1 === TOTAL) { clear(); onDone(); } };
  return (
    <Screen tone={c.mist} tabs={false} footTone={c.paper}>
      <View style={[st.gutter, st.between]}><Txt role="body" style={st.fill} accessibilityLiveRegion="polite">{OTHERS[n]}</Txt><Chip role="button" tone={c.white} label="Leave" onPress={onStop} testID="lc3-stop" /></View>
      <Mover move={item.move} ground="mist" style={st.fill} bottom={note?.at === 'set' ? z.target : 0}><View style={s.saidOn}><Said at="set" tone={c.white} /></View></Mover>
      <View style={[s.doing, { height: roomy ? z.deskTall : Math.max(z.doing, height * z.stageShort) }]}>
        <ScrollView style={st.fill} showsVerticalScrollIndicator={false}><Txt role={short ? 'sectionTitle' : 'exerciseTitle'} accessibilityRole="header">{info.name}</Txt><Txt role="body">{info.cues[left % info.cues.length]}</Txt></ScrollView>
        <View style={st.between}>
          <View style={[st.row, st.shrink]}>{Array.from({ length: item.sets }, (_, i) => { const done = logged[first + i]; return <View key={i} accessible accessibilityLabel={done ? `Set ${i + 1}, ${done} reps` : `Set ${i + 1}`} style={[s.set, i === left ? s.setNow : null]}>{done ? <View style={st.row}><Icon name="check" size={z.iconSmall} color={c.green} /><Txt role="bodyStrong" maxFontSizeMultiplier={1.2}>{String(done)}</Txt></View> : <Txt role={i === left ? 'bodyStrong' : 'body'} maxFontSizeMultiplier={1.2}>{`Set ${i + 1}`}</Txt>}</View>; })}</View>
          <View style={s.count}><Round icon="minus" label="One rep fewer" onPress={() => setReps(Math.max(1, reps - 1))} testID="lc3-less" /><View style={s.reps} accessible accessibilityLabel={`${reps} reps`}><Txt role="button">{String(reps)}</Txt></View><Round icon="plus" label="One rep more" onPress={() => setReps(reps + 1)} testID="lc3-more" /></View>
        </View>
        <Btn label={`Log ${reps} reps, bodyweight`} onPress={log} testID="lc3-log" />
      </View>
    </Screen>
  );
}
function Done({ onClose }: { onClose: () => void }) {
  const { d, change } = useApi(), sent = d.cheer.joan;
  return (
    <Screen tone={c.sage} tabs={false}>
      <ScrollView contentContainerStyle={s.done}><Enter style={st.g16}>
        <Txt role="display" accessibilityRole="header">Done, all three of you</Txt>
        <Txt role="body">Six sets, side by side. Only Joan and Tom know you were there.</Txt>
        <Txt role="bodyStrong" style={st.mt16}>Say something to both, if you like</Txt>
        {sent ? <Txt role="body">{`You wrote: “${sent}”`}</Txt> : <View style={st.wrap}>{['Good company.', 'Same time next week?', 'Thank you both.'].map((x, i) => <Chip key={x} role="button" tone={c.white} label={x} onPress={() => change('bye', 'Joan and Tom will see this.', { cheer: { ...d.cheer, joan: x, tom: x } })} testID={`lc3-cheer-${i}`} />)}</View>}
        <Said at="bye" tone={c.white} />
      </Enter></ScrollView>
      <View style={[st.gutter, st.pb8]}><Btn label="Back to the group" onPress={onClose} testID="lc3-finish" /></View>
    </Screen>
  );
}
const g = t.space;
const s = StyleSheet.create({
  fit: { flexGrow: 0, flexShrink: 0 }, panel: { backgroundColor: c.paper, borderTopLeftRadius: z.sheet, borderTopRightRadius: z.sheet }, panelIn: { padding: z.gutter, paddingBottom: g.s12 }, item: { minHeight: z.target, flexDirection: 'row', alignItems: 'center', gap: g.s12 },
  saidOn: { position: 'absolute', left: g.s16, right: z.markBig + g.s8, bottom: g.s12 }, doing: { backgroundColor: c.paper, borderTopLeftRadius: z.sheet, borderTopRightRadius: z.sheet, paddingHorizontal: z.gutter, paddingTop: g.s20, gap: g.s12, paddingBottom: g.s8 },
  set: { minHeight: z.target, minWidth: z.markBig, alignItems: 'center', justifyContent: 'center', borderRadius: z.card, paddingHorizontal: g.s8 }, setNow: { backgroundColor: c.mist }, count: { flexDirection: 'row', alignItems: 'center' }, reps: { minWidth: z.mark, alignItems: 'center' },
  done: { paddingHorizontal: z.gutter, paddingTop: z.vast },
});
