// 10. Open list, settled. The third layout as an index: every movement is a large name on a blue-grey page, and the open
// one is a raised white sheet with the movement across its full width. What is done turns green and draws in.
import { useEffect, useRef } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Icon } from '../../shared/icons';
import { moveOf, WORKOUT } from './data';
import { c, font, gutter, lift } from './look';
import { b, Btn, ChangeLine, DoneActions, Link, MainBtn, Movement, restWords, Rise, Sheet, Stepper, T, Tools, useDone } from './parts';
import { current, following, isDone, logsOf, logText, minutesLeft, planText, plural, restLeft, setNumber, setsLeft, useApi, type Item, inText } from './state';

export function V10() {
  const { s, act, now, top, bottom, calm, height } = useApi(), done = useDone(), list = useRef<ScrollView | null>(null), places = useRef<Record<string, number>>({}), item = current(s), started = s.phase === 'set' || s.phase === 'rest', key = started ? item.key : '', small = height < 780;
  const settle = (animated: boolean) => { const y = places.current[key]; if (key && y !== undefined) list.current?.scrollTo({ y: Math.max(0, y - 6), animated }); };
  useEffect(() => { const id = setTimeout(() => settle(!calm), 30); return () => clearTimeout(id); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [key, calm]);
  return (
    <View style={[b.fill, { backgroundColor: c.mist }]}>
      <View style={[p.head, { paddingTop: top + 4 }]}><View style={b.fill}><T v="strong" cap={1.4} header>{s.phase === 'done' ? done.title : WORKOUT.name}</T><T v="small" cap={1.4}>{s.phase === 'done' ? done.line : `${plural(setsLeft(s), 'set')}${started || s.away ? ' left' : ''}, about ${minutesLeft(s)} minutes`}</T></View>{started ? <Tools tone="#ffffffa8" /> : null}</View>
      <ScrollView ref={list} style={b.fill} contentContainerStyle={{ paddingTop: 6, paddingBottom: started ? height * 0.4 : 20 }} showsVerticalScrollIndicator={false}>
        {s.items.map((i, k) => <View key={i.key} onLayout={(e) => { places.current[i.key] = e.nativeEvent.layout.y; if (i.key === key) settle(false); }}>{started && k === s.at ? <Raised item={i} /> : Name({ item: i })}</View>)}
      </ScrollView>
      {started ? null : <View style={[p.dock, { paddingBottom: bottom + 8 }]}>{s.phase === 'done' ? <DoneActions /> : <><ChangeLine where={['time', 'order']}>{minutesLeft(s) > 20 ? <Link label="Only have 20 minutes?" onPress={() => act({ type: 'fit', minutes: 20 })} /> : null}</ChangeLine><Btn testID="lw3-start" label={s.away ? 'Carry on' : `Start with ${inText(item.name)}`} onPress={() => act({ type: 'start', now: Date.now() })} /></>}</View>}
      <Sheet />
    </View>
  );
  function Name({ item: i }: { item: Item }) {
    const ready = isDone(s, i), logs = logsOf(s, i), dead = ready || s.phase === 'done' || i === item;
    return (
      <Pressable disabled={dead} accessibilityRole={dead ? undefined : 'button'} accessibilityLabel={`${i.name}. ${ready ? 'Done' : planText(i)}`} onPress={() => act({ type: 'go-to', key: i.key })} style={({ pressed }) => [p.name, { paddingVertical: started ? 8 : small ? 9 : 15 }, pressed && b.faded]}>
        <View style={b.fill}><T v="title" size={started ? 26 : small ? 30 : 34} color={ready ? c.green : c.ink} style={ready ? undefined : { fontFamily: font.regular, letterSpacing: -0.6 }}>{i.name}</T><T v="small">{logs.length ? logs.map((l) => logText(i, l)).filter((x, k, all) => all.indexOf(x) === k).join(', then ') : planText(i)}</T></View>{ready ? <Icon name="check" size={24} color={c.green} /> : null}
      </Pressable>
    );
  }
}
function Raised({ item }: { item: Item }) {
  const { s, act, now, height } = useApi(), left = restLeft(s, now), n = setNumber(s), resting = s.phase === 'rest', small = height < 780, logs = logsOf(s, item);
  return (
    <Rise id={item.key} style={p.raised}>
      <View style={{ height: small ? 196 : 278, paddingTop: small ? 34 : 0 }}><Movement tone={c.white} style={[b.fill, { marginLeft: 34 }]} zoom={small ? 1.05 : 1} />
        <View pointerEvents="none" style={p.over}><T v="title" size={30} header>{item.name}</T><T v="small" color={c.soft}>{`Set ${n} of ${item.sets}${logs.length ? `, last one ${logText(item, logs[logs.length - 1])}` : ''}`}</T></View></View>
      <View style={{ paddingHorizontal: 20, gap: 10 }}>
        <View style={{ minHeight: 58, justifyContent: 'center' }}>{resting ? <View style={b.row}><View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 10 }}><T v="value" size={left > 0 ? 34 : 21} testID="lw3-rest">{restWords(left)}</T>{left > 0 ? <T>rest</T> : null}</View>{left > 0 ? <Link label="30 seconds more" onPress={() => act({ type: 'more-rest', now: Date.now() })} /> : null}</View> : <Pressable testID="lw3-next-cue" accessibilityRole="button" accessibilityHint="Shows the next cue" onPress={() => act({ type: 'cue', to: s.cue + 1 })} style={[b.row, { gap: 12, minHeight: 48 }]}><T v="strong" size={20} cap={1.5} style={b.fill} testID="lw3-cue">{moveOf(item.move).cues[s.cue]}</T><View style={{ flexShrink: 0 }}><Icon name="chevron-right" size={22} color={c.green} /></View></Pressable>}</View>
        <View style={p.pair}><Stepper what="reps" style={b.fill} size={48} /><Stepper what="weight" style={b.fill} size={48} /></View><MainBtn />
        <ChangeLine where={['log', 'weight', 'movement', 'order', 'time']}><View style={b.row}><Link label="Swap" testID="lw3-swap" onPress={() => act({ type: 'panel', to: 'swap', now })} />{following(s) ? <Link label="Do this later" testID="lw3-later-now" onPress={() => act({ type: 'later' })} /> : null}</View></ChangeLine>
      </View>
    </Rise>
  );
}
const p = StyleSheet.create({ head: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: gutter, paddingBottom: 6 }, dock: { paddingHorizontal: gutter, gap: 4 }, name: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: gutter }, raised: { marginHorizontal: 10, marginVertical: 6, borderRadius: 34, backgroundColor: c.white, boxShadow: lift, overflow: 'hidden', paddingBottom: 6 }, over: { position: 'absolute', left: 20, right: 20, top: 16 }, pair: { flexDirection: 'row', gap: 16 } });
