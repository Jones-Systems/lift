// 4. The whole workout on a time rail. Every exercise sits at the minute it is expected, done ones close up, and the one being
// done opens in place with its cues and movement. Brings: a time limit that takes sets out of the end, with Undo.
import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useLarge, CoachButton, EditSet, Enter, Finish, Icon, Main, MoreRest, Movement, PauseButton, Quiet, s0, Sets, Stepper, SwapButton, T, Tap, Undo, useApi, useFlow } from './kit';
import { clock, elapsed, itemDone, kgText, setsDone, TITLE, totalSets } from './model';
import { useTheme } from './theme';
import { radius, size, space } from './tokens';

export function V4() {
  const { s, act, now, top, bottom, height } = useApi(), th = useTheme(), { cues, main, resting, left, minutes } = useFlow(), [fix, setFix] = useState<number | null>(null), rail = useRef<ScrollView | null>(null), at = useRef<Record<number, number>>({}), small = height < 720, large = useLarge(), start = s.phase === 'start';
  useEffect(() => { const id = setTimeout(() => rail.current?.scrollTo({ y: Math.max(0, (at.current[s.at] ?? 0) - 74), animated: true }), 60); return () => clearTimeout(id); }, [s.at, s.phase]);
  const page = [st.page, { paddingTop: top, paddingBottom: bottom }];
  if (s.phase === 'done' || s.phase === 'saved') return <View style={page}><Finish /></View>;
  const gone = Math.round(elapsed(s, now) / 60); let mark = gone;
  const limits = [40, 30, 20].filter((m) => m < minutes).slice(0, 2);
  return (
    <View style={page}>
      {start ? <View style={st.head}><T size={36} kind="title" accessibilityRole="header">{TITLE}</T></View> : <View style={s0.between}><PauseButton /><View style={s0.row8}><SwapButton /><CoachButton /></View></View>}
      <View style={[s0.between, st.limit]}><T size={17} style={s0.tab}>{`${start ? '' : 'About '}${minutes} min ${start ? `· ${totalSets(s)} sets` : 'left'}`}</T><View style={s0.row8}>{limits.map((m) => <Quiet key={m} label={`Fit ${m}`} icon="clock-3" testID={`lw1-fit-${m}`} onPress={() => act({ type: 'fit', minutes: m })} />)}</View></View>
      <ScrollView ref={rail} style={s0.fill} contentContainerStyle={st.list} showsVerticalScrollIndicator={false}>
        {s.items.map((it, i) => {
          const over = itemDone(s, i), here = i === s.at && !start, when = mark, share = setsDone(s, i) / it.sets; if (!over) mark += Math.round((it.sets - setsDone(s, i)) * (45 + it.rest) / 60);
          return (
            <View key={`${it.id}${i}`} style={st.row} onLayout={(e) => { at.current[i] = e.nativeEvent.layout.y; }}>
              <View style={[st.when, large && st.whenLarge]}><T size={16} color={here ? th.accent : th.soft} kind={here ? 'strong' : 'body'} style={s0.tab}>{over ? 'Done' : here ? 'Now' : `${when}′`}</T></View>
              <View style={[st.rail, { backgroundColor: th.line }]}><View style={[st.railOn, { flex: share, backgroundColor: th.accent }]} /><View style={{ flex: 1 - share }} /></View>
              {here ? (
                <Enter key={it.id} style={[st.open, { backgroundColor: th.surface, borderRadius: th.radius }]}>
                  <T size={26} kind="title" accessibilityRole="header">{it.name}</T>
                  {fix ? <EditSet item={i} set={fix} onClose={() => setFix(null)} /> : <Sets compact tight={small} onPick={setFix} />}
                  <View style={[st.how, large && st.howLarge]}>{large && (resting || small) ? null : <Movement style={[st.stage, small && st.stageSmall, large && st.stageLarge]} controls="play" />}
                    <View style={st.words}>{resting ? <><T size={44} kind="number" testID="lw1-rest">{left ? clock(left) : 'Ready'}</T><T size={16} color={th.soft}>Rest before set {s.set}</T><MoreRest /></> : (small ? cues.slice(0, 2) : cues).map((c, k) => <T key={c} size={k ? 16 : 18} kind={k ? 'body' : 'strong'} color={k ? th.soft : th.ink}>{c}</T>)}</View></View>
                </Enter>
              ) : (
                <Tap label={`${it.name}, ${it.sets} sets of ${it.reps}`} disabled={over || start} plain onPress={() => act({ type: 'jump', to: i })} testID={`lw1-line-${i}`} style={st.closed}><View style={s0.fill}><T size={19} kind="strong" color={over ? th.soft : th.ink}>{it.name}</T><T size={16} color={th.soft} style={s0.tab}>{it.skipped ? 'Skipped' : `${it.sets} × ${it.reps} · ${kgText(it.kg, it.each)}`}</T></View>{over || start ? null : <Icon name="chevron-right" size={20} color={th.soft} />}</Tap>
              )}
            </View>
          );
        })}
        <View style={st.row}><View style={[st.when, large && st.whenLarge]}><T size={16} color={th.soft} style={s0.tab}>{`${gone + minutes}′`}</T></View><View style={[st.dot, { backgroundColor: th.accent }]} /><T size={17} kind="strong" style={st.finish}>Finish</T></View>
      </ScrollView>
      {start ? null : <View style={st.steps}><Stepper field="reps" size={30} style={s0.fill} /><Stepper field="kg" size={30} style={s0.fill} /></View>}
      <Undo quiet={<T size={16} color={th.soft}>{start ? 'Times are estimates with rests included.' : 'Tap another to do it now.'}</T>} />
      {start ? <Main label="Start workout" testID="lw1-start" onPress={() => act({ type: 'start', now: Date.now() })} /> : <Main label={main.label} icon={main.icon} onPress={main.press} />}
    </View>
  );
}
const st = StyleSheet.create({
  page: { flex: 1, paddingHorizontal: space.s18, gap: space.s8 }, head: { paddingTop: space.s12 }, limit: { minHeight: size.s46, flexWrap: 'wrap' }, list: { paddingVertical: space.s4, gap: space.s8 }, row: { flexDirection: 'row', gap: space.s10 }, when: { width: size.s44, paddingTop: space.s8 }, whenLarge: { width: size.s58 },
  rail: { width: size.s6, borderRadius: radius.s3, overflow: 'hidden' }, railOn: { borderRadius: radius.s3 }, open: { flex: 1, padding: space.s14, gap: space.s12 }, closed: { flex: 1, minHeight: size.s58, flexDirection: 'row', alignItems: 'center', paddingVertical: space.s4, paddingHorizontal: space.s6 }, how: { flexDirection: 'row', gap: space.s12 },
  stage: { width: size.s126, height: size.s190, borderRadius: radius.s20 }, stageSmall: { width: size.s104, height: size.s140 }, howLarge: { flexDirection: 'column' }, stageLarge: { width: '100%', height: size.s130 }, words: { flexGrow: 1, flexShrink: 1, gap: space.s8, justifyContent: 'center' }, dot: { width: size.s12, height: size.s12, borderRadius: radius.s6, marginLeft: -space.s3, marginTop: space.s12 }, finish: { paddingTop: space.s6 }, steps: { flexDirection: 'row', gap: space.s14 },
});
