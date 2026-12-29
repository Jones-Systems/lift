// 9. Design version of the cue layout: steel field. Heavy, wide lettering on clear cool white, with the figure standing straight on the
// page. When the set is logged the whole screen eases to one calm steel tone for the rest, and back again for the next set.
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, ScrollView, StyleSheet, View } from 'react-native';
import { useLarge, CoachButton, Effort, Enter, Finish, ListButton, Main, MoreRest, Movement, PauseButton, RestClock, s0, Sets, Stepper, SwapButton, T, Tap, Undo, useApi, useFlow } from './kit';
import { kgText, minutesLeft, TITLE, totalSets } from './model';
import { steel, ThemeContext, useTheme, type Theme } from './theme';
import { at, share, size, space, tone } from './tokens';

export const slate: Theme = {
  ...steel, id: 'slate', page: '#eff5f9', rest: '#b4cadb', surface: '#ffffff', sunken: '#dfe9f0', tint: '#d2e1ec', ink: '#13283a', soft: '#3f5669', accent: '#17527e', line: '#b9ccda',
  title: 'SchibstedGrotesk_700Bold', number: 'SchibstedGrotesk_800ExtraBold', radius: 30, button: 20, shadow: 'none',
  look: { ...steel.look, sky: ['#eff5f9', '#eff5f9'], mat: '#c5d6e3', matEdge: '#a8bfd0', top: tone.topField, trim: '#b7cad8', shorts: '#2b4256', shoe: '#476074', main: ['#7fa8c6', '#2f719f', '#0f4a76'] },
};
/** The same colours, tuned to stand on the steel field. */
const field: Theme = { ...slate, page: slate.rest, surface: '#d3e1ec', sunken: '#c5d7e4', tint: '#d9e6ef', soft: '#2c4356', line: '#8fabbf' };

export function V9() {
  const { s, act, top, bottom, height, width, calm } = useApi(), { it, cues, main, resting } = useFlow(), [cue, setCue] = useState(0), large = useLarge(), small = height < 720 || large, th = resting ? field : slate, tone = useRef(new Animated.Value(resting ? 1 : 0)).current, n = cue % cues.length;
  useEffect(() => { if (calm) tone.setValue(resting ? 1 : 0); else Animated.timing(tone, { toValue: resting ? 1 : 0, duration: 520, easing: Easing.inOut(Easing.ease), useNativeDriver: false }).start(); }, [resting, calm, tone]);
  useEffect(() => setCue(s.set - 1), [s.at, s.set]);
  const page = [st.page, { paddingTop: top, paddingBottom: bottom }];
  if (s.phase === 'done' || s.phase === 'saved') return <View style={page}><Finish /></View>;
  if (s.phase === 'start') return (
    <View style={page}>
      <View style={st.head}><T size={56} kind="number" accessibilityRole="header">{TITLE}</T><T size={18} color={th.soft} style={s0.tab}>{`${totalSets(s)} sets. About ${minutesLeft(s)} minutes.`}</T></View>
      <ScrollView style={s0.fill} contentContainerStyle={st.names} showsVerticalScrollIndicator={false}>{s.items.map((x) => <View key={x.id}><T size={28} kind="title">{x.name}</T><T size={17} color={th.soft} style={s0.tab}>{`${x.sets} × ${x.reps}, ${kgText(x.kg, x.each)}`}</T></View>)}</ScrollView>
      <Main label="Start workout" testID="lw1-start" onPress={() => act({ type: 'start', now: Date.now() })} />
    </View>
  );
  return (
    <ThemeContext.Provider value={th}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: tone.interpolate({ inputRange: [0, 1], outputRange: [slate.page, slate.rest] }) }]} />
      <View style={page}>
        <View style={s0.between}><PauseButton /><View style={s0.row8}><ListButton /><SwapButton /><CoachButton /></View></View>
        <T size={18} kind="strong" color={th.soft} accessibilityRole="header">{resting ? `Next: ${it.name.toLowerCase()}, set ${s.set} of ${it.sets}` : `${it.name}, set ${s.set} of ${it.sets}`}</T>
        <View style={st.top}>
          {resting ? <Enter key="rest" style={st.rest}><RestClock size={small ? 88 : 128} label="Breathe easy" />{large ? null : <Effort />}<View style={s0.row8}><MoreRest /></View></Enter> : (
            <Enter key={`${it.id}${n}`} side from={24} style={s0.fill}>
              <Tap label={`Cue ${n + 1} of ${cues.length}: ${cues[n]}. Tap for the next`} testID="lw1-cue" onPress={() => setCue(n + 1)} style={st.cue}><T size={small ? 32 : 44} kind="number" style={{ maxWidth: width - 40 }}>{cues[n]}</T></Tap>
            </Enter>
          )}
          {resting || (large && height < 720) ? null : <View style={[st.figure, small && st.figureSmall]}><Movement controls="none" auto style={s0.fill} /></View>}
          {resting ? null : <View style={st.dots}>{cues.map((c, i) => <Tap key={c} label={`Cue ${i + 1}`} on={i === n} onPress={() => setCue(i)} style={st.dotTap}><T size={22} kind="number" color={i === n ? th.accent : th.line}>{i + 1}</T></Tap>)}</View>}
        </View>
        <Sets compact />
        <View style={st.steps}><Stepper field="reps" size={34} style={s0.fill} /><Stepper field="kg" size={34} style={s0.fill} /></View>
        <Undo quiet={<T size={16} color={th.soft}>Tap the cue for the next one</T>} />
        <Main label={main.label} icon={main.icon} onPress={main.press} />
      </View>
    </ThemeContext.Provider>
  );
}
const st = StyleSheet.create({
  page: { flex: 1, paddingHorizontal: space.s20, gap: space.s10 }, head: { paddingTop: space.s16, gap: space.s8 }, names: { gap: space.s16, paddingVertical: space.s16 }, top: { flex: 1, minHeight: size.s190 }, cue: { alignSelf: 'stretch' }, rest: { flex: 1, justifyContent: 'center', gap: space.s22 },
  figure: { position: 'absolute', right: -at.s20, bottom: 0, width: share.p80, height: share.p66 }, figureSmall: { width: share.p52, height: share.p50 }, dots: { position: 'absolute', left: -at.s8, bottom: 0, flexDirection: 'row' }, dotTap: { alignItems: 'center', justifyContent: 'center' }, steps: { flexDirection: 'row', gap: space.s14 },
});
