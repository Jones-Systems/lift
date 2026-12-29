// 5. Every set in one chart. The workout is one row of bars, a bar per set, as tall as its weight. Done bars are solid, last time
// is a short mark across each. Tap a bar to correct a set or go there. Brings: last time beside this time, set by set.
import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { CoachButton, EditSet, Enter, Finish, Icon, Main, MoreRest, Movement, PauseButton, RestClock, Round, s0, Stepper, SwapButton, T, Tap, Undo, useApi, useFlow } from './kit';
import { itemDone, kgText, loggedSets, logOf, minutesLeft, TITLE, totalSets } from './model';
import { useTheme } from './theme';
import { at, radius, size, space, stroke } from './tokens';

const BAR = 44, GAP = 6, GROUP = 26;
function Chart({ high, onPick, picked }: { high: number; onPick: (item: number, set: number) => void; picked: { item: number; set: number } | null }) {
  const { s, width, calm } = useApi(), th = useTheme(), roll = useRef<ScrollView | null>(null), top = Math.max(...s.items.map((it) => it.kg ?? 0), s.kg ?? 0, 1), room = high - 68, size = (kg: number | null) => (kg === null ? 0.34 : 0.3 + 0.7 * kg / top) * room;
  const left = s.items.slice(0, s.at).reduce((n, it) => n + it.sets * (BAR + GAP) + GROUP, 0) + (s.set - 1) * (BAR + GAP);
  useEffect(() => { const id = setTimeout(() => roll.current?.scrollTo({ x: s.phase === 'done' || s.phase === 'saved' ? 0 : Math.max(0, left - width * 0.34), animated: !calm }), 60); return () => clearTimeout(id); }, [left, width, calm, s.phase]);
  return (
    <ScrollView ref={roll} horizontal showsHorizontalScrollIndicator={false} style={{ height: high, flexGrow: 0, marginHorizontal: -space.s20 }} contentContainerStyle={st.chart} testID="lw1-chart">
      {s.items.map((it, i) => (
        <View key={`${it.id}${i}`} style={st.group}>
          <View style={st.bars}>{Array.from({ length: it.sets }, (_, k) => {
            const n = k + 1, log = logOf(s, i, n), now = s.phase !== 'start' && s.phase !== 'done' && s.phase !== 'saved' && i === s.at && n === s.set, kg = log ? log.kg : now ? s.kg : it.kg, last = it.last[k], chosen = picked?.item === i && picked.set === n;
            return (
              <Tap key={n} testID={`lw1-bar-${i}-${n}`} label={`${it.name}, set ${n}. ${log ? `${log.reps} reps at ${kgText(log.kg)} logged` : `${it.reps} reps at ${kgText(kg)} ${now ? 'now' : 'planned'}`}${last ? `. Last time ${last.reps} at ${kgText(last.kg)}` : ''}`} onPress={() => onPick(i, n)} style={[st.slot, { height: room }]}>
                <View style={[st.bar, { height: size(kg), backgroundColor: log ? th.accent : now ? th.surface : th.tint, borderColor: now || chosen ? th.accent : 'transparent' }, chosen && log ? { backgroundColor: th.ink } : null]}><T size={17} kind="strong" color={log ? th.onAccent : now ? th.accent : th.soft} center style={s0.tab}>{log ? log.reps : now ? s.reps : it.reps}</T></View>
                {last ? <View style={[st.last, { bottom: size(last.kg) - 2, backgroundColor: log ? '#9dc0d9' : th.soft }]} /> : null}
              </Tap>
            );
          })}</View>
          <T size={16} kind={i === s.at && s.phase !== 'start' ? 'strong' : 'body'} color={i === s.at && s.phase !== 'start' ? th.ink : th.soft} numberOfLines={1} style={{ width: it.sets * (BAR + GAP) + GROUP - 12 }}>{it.name}</T>
          <T size={16} color={th.soft} style={s0.tab} numberOfLines={1}>{it.skipped ? 'Skipped' : it.kg === null ? 'Bodyweight' : `${it.kg} kg`}</T>
        </View>
      ))}
    </ScrollView>
  );
}

export function V5() {
  const { s, act, top, bottom, height } = useApi(), th = useTheme(), { it, cues, main, resting } = useFlow(), [fix, setFix] = useState<{ item: number; set: number } | null>(null), [big, setBig] = useState(false), small = height < 720, page = [st.page, { paddingTop: top, paddingBottom: bottom }];
  const pick = (item: number, set: number) => { if (logOf(s, item, set)) { setFix({ item, set }); return; } setFix(null); if (s.phase !== 'start' && !itemDone(s, item)) act({ type: 'jump', to: item }); };
  const key = <View style={[s0.row8, st.key]} accessible accessibilityLabel="Bar height is weight, the number is reps, and the short mark is last time"><View style={[st.keyBar, { backgroundColor: th.accent }]} /><T size={16} color={th.soft}>Done</T><View style={[st.keyMark, { backgroundColor: th.soft }]} /><T size={16} color={th.soft}>Last time</T></View>;
  if (s.phase === 'done' || s.phase === 'saved') return <View style={page}><Finish><View style={s0.gap}><Chart high={small ? 210 : 290} onPick={pick} picked={fix} />{fix && s.phase === 'done' ? <EditSet {...fix} onClose={() => setFix(null)} /> : key}</View></Finish></View>;
  if (s.phase === 'start') return (
    <View style={page}>
      <View style={st.head}><T size={36} kind="title" accessibilityRole="header">{TITLE}</T><T size={17} color={th.soft} style={s0.tab}>{`${totalSets(s)} sets in ${s.items.length} exercises · about ${minutesLeft(s)} min`}</T></View>
      <View style={st.mid}><Chart high={small ? 270 : 360} onPick={pick} picked={null} />{key}</View>
      <T size={17} color={th.soft}>{s.items.map((x) => x.name).join(', ')}.</T>
      <Main label="Start workout" testID="lw1-start" onPress={() => act({ type: 'start', now: Date.now() })} />
    </View>
  );
  return (
    <View style={page}>
      <View style={s0.between}><PauseButton /><T size={16} color={th.soft} style={s0.tab}>{`${loggedSets(s)} of ${totalSets(s)}`}</T><View style={s0.row8}><SwapButton /><CoachButton /></View></View>
      <Chart high={small ? 176 : 250} onPick={pick} picked={fix} />
      {fix ? <EditSet {...fix} onClose={() => setFix(null)} /> : null}
      <View style={[st.panel, { backgroundColor: resting ? th.tint : th.surface, borderRadius: th.radius, boxShadow: resting ? undefined : th.shadow }]}>
        {resting ? <Enter key="rest" style={st.rest}><RestClock size={small ? 48 : 64} label={`Rest, then ${it.name.toLowerCase()}`} /><MoreRest fill={th.surface} /></Enter> : big ? <><Movement style={StyleSheet.absoluteFill} /><View style={st.shut}><Round icon="minus" size={44} label="Make the movement small" onPress={() => setBig(false)} testID="lw1-shrink" /></View></> : (
          <Enter key={it.id} style={st.now}><View style={st.words}><T size={small ? 22 : 26} kind="title" accessibilityRole="header">{it.name}</T><T size={18} kind="strong">{cues[(s.set - 1) % cues.length]}</T>{small ? null : <T size={16} color={th.soft}>{cues[s.set % cues.length]}</T>}</View>
            <Tap label="Show the movement larger" onPress={() => setBig(true)} testID="lw1-grow" style={st.pip}><View pointerEvents="none" style={s0.fill}><Movement auto={false} controls="none" style={s0.fill} /></View><View style={[st.grow, { backgroundColor: th.surface }]}><Icon name="plus" size={16} color={th.ink} /></View></Tap></Enter>)}
      </View>
      <View style={st.steps}><Stepper field="reps" size={30} style={s0.fill} /><Stepper field="kg" size={30} style={s0.fill} /></View>
      <Undo quiet={key} />
      <Main label={main.label} icon={main.icon} onPress={main.press} />
    </View>
  );
}
const st = StyleSheet.create({
  page: { flex: 1, paddingHorizontal: space.s20, gap: space.s10 }, head: { paddingTop: space.s12, gap: space.s4 }, mid: { flex: 1, justifyContent: 'center', gap: space.s10 }, chart: { paddingHorizontal: space.s20, paddingTop: space.s6 }, group: { width: undefined, paddingRight: GROUP - GAP }, bars: { flexDirection: 'row', gap: GAP, alignItems: 'flex-end', marginBottom: space.s6 },
  slot: { width: BAR, justifyContent: 'flex-end' }, bar: { borderRadius: radius.s16, borderWidth: stroke.s2, justifyContent: 'flex-end', paddingBottom: space.s8 }, last: { position: 'absolute', left: at.s7, right: at.s7, height: size.s4, borderRadius: radius.s2 }, key: { minHeight: size.s26 }, keyBar: { width: size.s14, height: size.s14, borderRadius: radius.s5 }, keyMark: { width: size.s20, height: size.s4, borderRadius: radius.s2, marginLeft: space.s10 },
  panel: { flex: 1, minHeight: size.s104, overflow: 'hidden' }, now: { flex: 1, flexDirection: 'row' }, words: { flex: 1, padding: space.s16, gap: space.s6, justifyContent: 'center' }, pip: { width: size.s124 }, grow: { position: 'absolute', right: at.s10, top: at.s10, width: size.s28, height: size.s28, borderRadius: radius.s14, alignItems: 'center', justifyContent: 'center' }, shut: { position: 'absolute', right: at.s10, top: at.s10 },
  rest: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: space.s6, justifyContent: 'space-between', alignItems: 'center', padding: space.s18 }, steps: { flexDirection: 'row', gap: space.s14 },
});
