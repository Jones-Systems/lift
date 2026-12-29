// 1. Numbers lead. Reps and weight are the biggest things on screen, one set at a time. The cue sits above them with a small
// movement that opens over the cue. Also brings: which plates to load on each side of the bar.
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useLarge, CoachButton, Effort, EditSet, Enter, Finish, Line, ListButton, Main, MoreRest, Movement, PauseButton, RestClock, Round, s0, Sets, Stepper, SwapButton, T, Tap, Undo, useApi, useFlow, Icon } from './kit';
import { minutesLeft, plates, target, TITLE, totalSets } from './model';
import { useTheme } from './theme';
import { at, radius, size, space } from './tokens';

export function Plates() {
  const { s } = useApi(), th = useTheme(), it = s.items[s.at];
  if (!it.bar || s.kg === null) return <T size={16} color={th.soft}>{it.kg === null ? 'No equipment' : 'One in each hand'}</T>;
  const side = plates(s.kg);
  return (
    <View style={s0.row8} accessible accessibilityLabel={side.length ? `Load ${side.join(' and ')} kilos on each side of a 20 kilo bar` : 'Empty 20 kilo bar'} testID="lw1-plates">
      <View style={st.bar}><View style={[st.rod, { backgroundColor: th.line }]} />{side.map((p, i) => <View key={i} style={{ width: 6 + p / 5, height: 14 + p * 1.1, borderRadius: radius.s4, backgroundColor: th.accent }} />)}<View style={[st.end, { backgroundColor: th.line }]} /></View>
      <T size={16} color={th.soft} style={[s0.tab, s0.shrink]}>{side.length ? `${side.join(' + ')} each side` : 'Bar only, 20 kg'}</T>
    </View>
  );
}

export function V1() {
  const { s, act, top, bottom, height } = useApi(), th = useTheme(), { it, cues, main, resting } = useFlow(), [cue, setCue] = useState(0), [show, setShow] = useState(false), [fix, setFix] = useState<number | null>(null);
  const page = [st.page, { paddingTop: top, paddingBottom: bottom }], small = height < 720, large = useLarge();
  if (s.phase === 'done' || s.phase === 'saved') return <View style={page}><Finish /></View>;
  if (s.phase === 'start') return (
    <View style={page}>
      <View style={st.startHead}><T size={17} color={th.soft}>Today</T><T size={40} kind="title" accessibilityRole="header">{TITLE}</T>
        <View style={st.big}><View><T size={small ? 56 : 72} kind="number">{totalSets(s)}</T><T size={17} color={th.soft}>sets</T></View><View><T size={small ? 56 : 72} kind="number">{minutesLeft(s)}</T><T size={17} color={th.soft}>min, about</T></View></View></View>
      <ScrollView showsVerticalScrollIndicator={false} style={s0.fill}>{s.items.map((x, i) => <Line key={x.id} i={i} />)}</ScrollView>
      <Main label="Start workout" testID="lw1-start" onPress={() => act({ type: 'start', now: Date.now() })} />
    </View>
  );
  const n = cue % cues.length;
  return (
    <View style={page}>
      <View style={s0.between}><PauseButton /><View style={s0.row8}><ListButton /><SwapButton /><CoachButton /></View></View>
      <View><T size={30} kind="title" accessibilityRole="header">{it.name}</T><T size={16} color={th.soft} style={s0.tab}>{`${target(it)}${it.last[0] && !large ? `  ·  last time ${it.last.map((l) => l.reps).join(' ')}${it.last[0].kg ? ` at ${it.last[0].kg}` : ''}` : ''}`}</T></View>
      {fix ? <EditSet item={s.at} set={fix} onClose={() => setFix(null)} /> : <Sets compact={large && small} onPick={setFix} />}
      <View style={[st.middle, { backgroundColor: resting ? th.tint : th.surface, borderRadius: th.radius, boxShadow: resting ? undefined : th.shadow }]}>
        {resting ? <Enter key="rest" style={st.rest}><View style={s0.between}><RestClock size={small ? 44 : 60} /><MoreRest fill={th.surface} /></View>{small ? null : <Effort fill={th.surface} />}</Enter>
          : show ? <><Movement style={StyleSheet.absoluteFill} /><View style={st.shut}><Round icon="minus" label="Make the movement small" onPress={() => setShow(false)} testID="lw1-shrink" size={44} /></View></>
          : <Enter key={it.id} style={st.cueRow}><Tap label={`Cue ${n + 1} of ${cues.length}: ${cues[n]}. Tap for the next`} onPress={() => setCue(n + 1)} testID="lw1-cue" style={st.cue}><T size={large && small ? 16 : small ? 19 : 28} kind="strong">{cues[n]}</T><T size={16} color={th.soft} style={s0.tab}>{`Cue ${n + 1} of ${cues.length}`}</T></Tap>
            <Tap label="Show the movement" onPress={() => setShow(true)} testID="lw1-grow" style={[st.pip, !small && st.pipWide, large && small && st.pipSlim]}><View style={s0.fill} pointerEvents="none"><Movement controls="none" auto={false} style={s0.fill} /></View><View style={[st.grow, { backgroundColor: th.surface }]}><Icon name="plus" size={16} color={th.ink} /></View></Tap></Enter>}
      </View>
      <View style={st.numbers}><Stepper field="reps" size={small ? 68 : 92} stacked /><Stepper field="kg" size={small ? 68 : 92} stacked /></View>
      <Undo quiet={<Plates />} />
      <Main label={main.label} icon={main.icon} onPress={main.press} />
    </View>
  );
}
const st = StyleSheet.create({
  page: { flex: 1, paddingHorizontal: space.s20, gap: space.s10 }, startHead: { gap: space.s4, paddingTop: space.s12 }, big: { flexDirection: 'row', gap: space.s44, marginVertical: space.s8 },
  middle: { flex: 1, minHeight: size.s100, overflow: 'hidden' }, rest: { flex: 1, padding: space.s18, justifyContent: 'space-between' }, cueRow: { flex: 1, flexDirection: 'row' }, cue: { flex: 1, padding: space.s18, justifyContent: 'space-between', gap: space.s6 },
  pip: { width: size.s128, overflow: 'hidden' }, pipWide: { width: size.s164 }, pipSlim: { width: size.s92 }, grow: { position: 'absolute', right: at.s10, top: at.s10, width: size.s28, height: size.s28, borderRadius: radius.s14, alignItems: 'center', justifyContent: 'center' }, shut: { position: 'absolute', right: at.s10, top: at.s10 },
  numbers: { flexDirection: 'row', gap: space.s12 }, bar: { flexDirection: 'row', alignItems: 'center', gap: space.s2, minHeight: size.s42 }, rod: { width: size.s26, height: size.s4, borderRadius: radius.s2 }, end: { width: size.s8, height: size.s6, borderRadius: radius.s3 },
});
