// 7. Movement stage, one-handed log. The figure fills the screen and everything a thumb needs is in the sheet at the foot: slide
// or tap a number, then the round log button on your own side. Brings: a left- or right-handed layout.
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { useLarge, CoachButton, Effort, Enter, Finish, Icon, Line, ListButton, Main, MoreRest, Movement, PauseButton, Round, s0, Sets, SwapButton, T, Tap, Undo, useApi, useFlow } from './kit';
import { clock, minutesLeft, TITLE, totalSets } from './model';
import { useTheme } from './theme';
import { at, fade, radius, size, space, tone } from './tokens';

const CELL = 58;
/** Five neighbouring numbers. Tap one or slide the row; the chosen number always stands in the middle. */
function Strip({ field }: { field: 'reps' | 'kg' }) {
  const { s, act } = useApi(), th = useTheme(), large = useLarge(), it = s.items[s.at], value = field === 'reps' ? s.reps : s.kg, step = field === 'reps' ? 1 : it.step, floor = field === 'reps' ? 0 : it.bar ? 20 : 0;
  const slide = useMemo(() => { let from = 0; return Gesture.Pan().runOnJS(true).activeOffsetX([-10, 10]).failOffsetY([-14, 14]).onBegin(() => { from = 0; }).onUpdate((e) => { const n = Math.round(-e.translationX / CELL); if (n !== from) { act({ type: field, by: n - from }); from = n; } }); }, [act, field]);
  if (value === null) return <View style={[st.strip, st.none]}><T size={20} kind="strong">Bodyweight</T></View>;
  return (
    <GestureDetector gesture={slide}><View style={st.strip} accessibilityRole="adjustable" accessibilityLabel={field === 'reps' ? 'Reps' : 'Weight in kilos'} accessibilityValue={{ text: String(value) }}>
      {(large ? [-1, 0, 1] : [-2, -1, 0, 1, 2]).map((by) => { const n = value + by * step, off = n < floor; return <Tap key={by} label={by === 0 ? `${n} ${field === 'reps' ? 'reps' : 'kilos'}, chosen` : `Change to ${n}`} disabled={off || by === 0} plain onPress={() => act({ type: field, by })} testID={`lw1-${field}-${by}`} style={[st.cell, { opacity: off ? 0 : 1 }, Math.abs(by) === 2 && st.edge, large && st.cellLarge]}><T size={by === 0 ? 34 : 19} kind={by === 0 ? 'number' : 'body'} color={by === 0 ? th.ink : th.soft} center numberOfLines={1} style={s0.tab} testID={by === 0 ? `lw1-${field}` : undefined}>{n}</T></Tap>; })}
    </View></GestureDetector>
  );
}

export function V7() {
  const { s, act, top, bottom, height } = useApi(), th = useTheme(), { it, cues, main, resting, left } = useFlow(), [hand, setHand] = useState<'left' | 'right'>('right'), [cue, setCue] = useState(0), [words, setWords] = useState(false), small = height < 720;
  const page = [st.pad, s0.fill, { paddingTop: top, paddingBottom: bottom }];
  if (s.phase === 'done' || s.phase === 'saved') return <View style={page}><Finish /></View>;
  if (s.phase === 'start') return (
    <View style={s0.fill}>
      <Movement style={{ height: height * (small ? 0.3 : 0.4) }} controls="none" top={top} bottom={20} />
      <View style={[st.sheet, s0.fill, { backgroundColor: th.surface, paddingBottom: bottom }]}>
        <View style={s0.between}><T size={30} kind="title" accessibilityRole="header">{TITLE}</T><T size={16} color={th.soft} style={s0.tab}>{`${totalSets(s)} sets · ${minutesLeft(s)} min`}</T></View>
        <ScrollView style={s0.fill} showsVerticalScrollIndicator={false}>{s.items.map((x, i) => <Line key={x.id} i={i} />)}</ScrollView>
        <Main label="Start workout" testID="lw1-start" onPress={() => act({ type: 'start', now: Date.now() })} />
      </View>
    </View>
  );
  const go = <Tap label={main.label} onPress={main.press} testID="lw1-main" style={[st.go, { backgroundColor: th.accent }]}><Icon name={main.icon} size={30} color={th.onAccent} /><T size={17} kind="strong" color={th.onAccent} center>{resting ? 'Start' : 'Log'}</T></Tap>, n = cue % cues.length;
  return (
    <View style={s0.fill}>
      <View style={s0.fill}>
        {words ? <Enter style={[s0.fill, st.pad, { paddingTop: top + 56 }]}><ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s0.gap16}>{cues.map((c, i) => <View key={c} style={st.long}><T size={28} kind="number" color={th.accent}>{i + 1}</T><T size={small ? 20 : 24} kind="strong" style={s0.fill}>{c}</T></View>)}</ScrollView></Enter>
          : <Movement style={s0.fill} top={top + 50} bottom={small ? 74 : 92} marks={!resting} />}
        <View style={[st.bar, { top }]} pointerEvents="box-none"><PauseButton /><View style={s0.row8}><ListButton /><SwapButton /><CoachButton /></View></View>
        <View pointerEvents="box-none" style={st.over}>
          {resting ? <Enter key="rest" style={[st.glass, st.restGlass]}><T size={40} kind="number" testID="lw1-rest">{left ? clock(left) : 'Ready'}</T><MoreRest /></Enter>
            : words ? null : <Tap label={`Cue ${n + 1}: ${cues[n]}. Tap for the next`} onPress={() => setCue(n + 1)} testID="lw1-cue" style={st.glass}><T size={18} kind="strong">{cues[n]}</T></Tap>}
        </View>
      </View>
      <View style={[st.sheet, { backgroundColor: th.surface, paddingBottom: bottom, boxShadow: th.lift }]}>
        <View style={s0.between}><View style={s0.shrink}><T size={24} kind="title" accessibilityRole="header">{it.name}</T></View><Tap label={words ? 'Show the movement' : 'Read all the cues'} onPress={() => setWords(!words)} testID="lw1-words" style={st.link}><T size={16} kind="strong" color={th.accent}>{words ? 'Movement' : 'All cues'}</T></Tap></View>
        {resting && !small ? <Effort /> : <Sets compact />}
        <View style={[st.thumb, hand === 'left' && st.left]}>
          <View style={s0.fill}><Strip field="reps" /><T size={16} color={th.soft} center>reps</T><Strip field="kg" /><T size={16} color={th.soft} center>{it.kg === null ? ' ' : it.each ? 'kg each' : 'kg'}</T></View>
          <View style={st.goBox}>{go}<Round icon={hand === 'right' ? 'arrow-left' : 'arrow-right'} size={44} fill={th.sunken} label={`Move the log button to the ${hand === 'right' ? 'left' : 'right'}`} testID="lw1-hand" onPress={() => setHand(hand === 'right' ? 'left' : 'right')} /></View>
        </View>
        <Undo quiet={<T size={16} color={th.soft}>Slide or tap a number to change it</T>} />
      </View>
    </View>
  );
}
const st = StyleSheet.create({
  pad: { paddingHorizontal: space.s20 }, sheet: { borderTopLeftRadius: radius.s34, borderTopRightRadius: radius.s34, marginTop: -space.s28, paddingHorizontal: space.s20, paddingTop: space.s16, gap: space.s8 }, bar: { position: 'absolute', left: at.s18, right: at.s18, flexDirection: 'row', justifyContent: 'space-between' }, over: { position: 'absolute', left: at.s18, right: at.s68, bottom: at.s40 },
  glass: { alignSelf: 'flex-start', backgroundColor: tone.glass88, borderRadius: radius.s24, paddingHorizontal: space.s18, paddingVertical: space.s12 }, restGlass: { flexDirection: 'row', alignItems: 'center', gap: space.s16 }, link: { justifyContent: 'center', paddingHorizontal: space.s6 }, long: { flexDirection: 'row', gap: space.s16 },
  thumb: { flexDirection: 'row', alignItems: 'center', gap: space.s14 }, left: { flexDirection: 'row-reverse' }, strip: { flexDirection: 'row', height: size.s48, justifyContent: 'center', alignItems: 'center', overflow: 'hidden' }, none: { justifyContent: 'center' }, cellLarge: { width: size.s82 }, cell: { width: CELL, minWidth: 0, justifyContent: 'center', flexShrink: 1 }, edge: { opacity: fade.s0_7 },
  go: { width: size.s88, height: size.s88, borderRadius: radius.s44, alignItems: 'center', justifyContent: 'center' }, goBox: { alignItems: 'center', gap: space.s8 },
});
