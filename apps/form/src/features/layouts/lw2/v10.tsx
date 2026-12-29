// 10. Version 7 in green: white pages with very large light lettering set to the left. When the set begins, one calm green
// rises over the whole page and stays until the set is done, so the colour itself says that you are working.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, Pressable, ScrollView, View } from 'react-native';
import { capital, clock, current, lastLog, lastWorked, moveOf, planned, setNumber, setsLeft, weight, WORKOUT } from './data';
import { FEELS } from './feels';
import { Figure } from './Figure';
import { T, useCalm } from './text';
import { c, type, z } from './tokens';
import { Come, Finish, Gap, Main, Round, Sheet, Soft, UndoLine, useApi, useBig, useOpen } from './ui';

const light = { fontFamily: type.cue.fontFamily } as const;
export function V10() {
  const { s, act, top, bottom, short, height } = useApi(), { open, pause } = useOpen(), calm = useCalm(), [working, setWorking] = useState(false), [asking, setAsking] = useState(false), i = current(s), m = moveOf(i.move), big = useBig(), felt = lastWorked(s), feel = felt ? lastLog(felt)?.feel : undefined, green = s.phase === 'set' && working;
  const wash = useRef(new Animated.Value(0)).current;
  useEffect(() => { setWorking(false); setAsking(false); }, [i.move, i.done.length]);
  useEffect(() => { const a = Animated.timing(wash, { toValue: green ? 1 : 0, duration: calm ? 0 : 900, easing: Easing.bezier(0.4, 0, 0.1, 1), useNativeDriver: true }); a.start(); return () => a.stop(); }, [green, calm, wash]);
  if (s.phase === 'done' || s.phase === 'saved') return <Finish ground={c.white} />;
  const size = short ? 38 : 48, Say = ({ children }: { children: ReactNode }) => <T k="display" accessibilityRole="header" style={[light, big ? null : { fontSize: size, lineHeight: size * 1.1, letterSpacing: -z.n0_8 }]}>{children}</T>;
  let body: ReactNode, foot: ReactNode, key: string;
  if (s.phase === 'start') { key = 'start'; body = <><Say>{WORKOUT.name}</Say><T quiet style={{ marginTop: z.n10, marginBottom: short ? 18 : 40 }}>{`About ${WORKOUT.minutes} minutes`}</T>{s.items.map((x) => <View key={x.move} style={{ marginBottom: short ? 10 : 20 }}><T k="head" style={light}>{moveOf(x.move).name}</T><T k="note" quiet>{capital(planned(x))}</T></View>)}</>; foot = <Main label="Start this workout" onPress={() => act({ type: 'begin' })} testID="lw2-begin" />; }
  else if (s.phase === 'rest') { key = feel ? 'rest' : 'feel'; body = <><T k="huge" style={[light, { marginLeft: -z.n6, fontVariant: ['tabular-nums'] }, short && { fontSize: z.n96, lineHeight: z.n100 }]}>{clock(s.rest)}</T><T k="cue">{i.done.length ? `Rest, then set ${setNumber(s)} of ${i.sets}.` : `Rest, then ${m.name.toLowerCase()}.`}</T><Gap h={short ? 18 : 40} />{feel ? <T quiet>{`${i.reps} reps, ${weight(s.draft.kg, m.each)}. ${setsLeft(s)}.`}</T> : <><T quiet>How did that set feel?</T><Gap h={8} />{FEELS.map(([id, label]) => <Pressable key={id} accessibilityRole="button" onPress={() => act({ type: 'feel', feel: id })} testID={`lw2-feel-${id}`} style={({ pressed }) => [{ minHeight: z.n50, justifyContent: 'center' }, pressed && { opacity: z.n0_5 }]}><T k="head" color={c.accent} style={light}>{label}</T></Pressable>)}</>}</>; foot = <><UndoLine where={['log', 'weight']} /><Main label="I am ready" onPress={() => act({ type: 'ready' })} testID="lw2-ready" /></>; }
  else if (asking) { const n = s.draft; key = 'ask'; body = <><Say>What did you do?</Say><Gap h={short ? 14 : 36} />{(['reps', 'kg'] as const).map((what) => { const v = what === 'kg' ? n.kg : n.reps, by = what === 'kg' ? m.step : 1; if (v === null) return <T key={what} k="cue" quiet>Bodyweight</T>; const put = (to: number) => act(what === 'kg' ? { type: 'kg', to } : { type: 'reps', to }); return <View key={what} style={{ flexDirection: 'row', alignItems: 'center', gap: z.n10, marginBottom: z.n14 }}><View style={{ flex: 1 }}><T k="huge" style={[light, { fontSize: short ? 72 : 92, lineHeight: short ? 76 : 96, fontVariant: ['tabular-nums'] }]} testID={`lw2-${what}`}>{v}</T><T quiet>{what === 'kg' ? (m.each ? 'kg in each hand' : 'kg') : 'repetitions'}</T></View><Round size={60} icon="minus" label="Less" onPress={() => put(v - by)} testID={`lw2-${what}-less`} /><Round size={60} icon="plus" label="More" onPress={() => put(v + by)} testID={`lw2-${what}-more`} /></View>; })}</>; foot = <><Soft bare label="Go back to the set" onPress={() => setAsking(false)} testID="lw2-back" /><Main label="Save this set" onPress={() => act({ type: 'log' })} testID="lw2-log" /></>; }
  else if (working) { key = 'work'; body = <View style={{ flex: 1, justifyContent: 'center', gap: short ? 16 : 30 }}>{m.cues.map((q) => <T key={q} k="title" style={[light, big ? null : { fontSize: short ? 27 : 34, lineHeight: short ? 32 : 41 }]}>{q}</T>)}</View>; foot = <><T center>{`${i.reps} repetitions, ${weight(s.draft.kg, m.each)}`}</T><Gap h={12} /><Main label="I have finished" onPress={() => setAsking(true)} testID="lw2-next" /></>; }
  else { key = `ready${i.move}`; body = <><Say>{m.name}</Say><T k="cue" quiet style={{ marginTop: z.n10 }}>{m.ready}</T>{big ? null : <Figure move={i.move} ground={c.white} at={0} auto testID="lw2-figure" style={{ flex: 1, minHeight: z.n180, marginTop: z.n8 }} />}</>; foot = <><UndoLine where={['exercise', 'weight']} rest={<Soft bare label="Use another exercise" onPress={() => open('swap')} testID="lw2-swap" />} /><Main label={`Begin set ${setNumber(s)}`} onPress={() => setWorking(true)} testID="lw2-next" /></>; }
  return (
    <View style={{ flex: 1, backgroundColor: c.white }}>
      <Animated.View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: c.sage, transform: [{ translateY: wash.interpolate({ inputRange: [0, 1], outputRange: [height, 0] }) }] }} />
      <View style={{ flex: 1, paddingTop: top }}>
        {s.phase === 'start' ? <Gap h={short ? 14 : 40} /> : <View style={{ flexDirection: 'row', alignItems: 'center', paddingLeft: z.n28, paddingRight: z.n12, minHeight: z.n56 }}><Pressable accessibilityRole="button" accessibilityHint="Shows what is left" onPress={() => open('plan')} testID="lw2-plan" style={{ flex: 1, minHeight: z.n48, justifyContent: 'center' }}><T k="note" color={c.ink}>{`Set ${setNumber(s)} of ${i.sets}`}</T></Pressable><Round icon="message-circle" label="Ask for help" onPress={() => open('coach')} testID="lw2-help" tone={c.clear} color={c.ink} /><Round icon="pause" label="Pause" onPress={pause} testID="lw2-pause" tone={c.clear} color={c.ink} /></View>}
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1, paddingHorizontal: z.n28, paddingTop: z.n4 }}><Come key={key} from={18} ms={700} style={{ flex: 1 }}>{body}</Come></ScrollView>
        <View style={{ paddingHorizontal: z.n28, paddingBottom: bottom + 12, minHeight: z.n124, justifyContent: 'flex-end' }}>{foot}</View>
      </View>
      <Sheet />
    </View>
  );
}
