// 3. The whole workout, open. One page holds every movement; the one you are on opens in place, with its log inside it.
// Something extra: a movement can wait until later, so a busy rack does not stop the workout.
import { useEffect, useRef } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Icon } from '../../shared/icons';
import { moveOf, WORKOUT } from './data';
import { c, gutter } from './look';
import { b, Btn, ChangeLine, DoneActions, DoneList, Link, MainBtn, Movement, restWords, Sheet, Stepper, T, Thumb, Tools, useDone } from './parts';
import { current, following, isDone, logsOf, logText, minutesLeft, planText, plural, restLeft, setNumber, setsLeft, useApi, type Item, inText } from './state';

export function V3() {
  const { s, act, now, top, bottom, calm, height } = useApi(), done = useDone(), list = useRef<ScrollView | null>(null), places = useRef<Record<string, number>>({}), item = current(s), started = s.phase === 'set' || s.phase === 'rest';
  // The open movement always comes to the same height, so its controls stay under the same finger.
  const settle = (animated: boolean) => { const y = places.current[item.key]; if (started && y !== undefined) list.current?.scrollTo({ y: Math.max(0, y - 4), animated }); };
  const key = started ? item.key : ''; useEffect(() => { const id = setTimeout(() => settle(!calm), 30); return () => clearTimeout(id); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [key, calm]);
  return (
    <View style={b.fill}>
      <View style={[p.head, { paddingTop: top + 4 }]}>
        <View style={b.fill}><T v={started ? 'strong' : 'title'} cap={1.4} header>{s.phase === 'done' ? done.title : WORKOUT.name}</T><T v={started ? 'small' : 'body'} cap={started ? 1.4 : undefined} color={c.soft}>{s.phase === 'done' ? done.line : `${plural(setsLeft(s), 'set')}${started || s.away ? ' left' : ''}, about ${minutesLeft(s)} minutes`}</T></View>{started ? <Tools /> : null}
      </View>
      <ScrollView ref={list} style={b.fill} contentContainerStyle={{ paddingHorizontal: gutter, paddingTop: 10, paddingBottom: started ? height * 0.4 : 24 }} showsVerticalScrollIndicator={false}>
        {s.phase === 'done' ? <DoneList /> : s.items.map((i, k) => (
          <View key={i.key} onLayout={(e) => { places.current[i.key] = e.nativeEvent.layout.y; if (i.key === key) settle(false); }}>
            {started && k === s.at ? <Open item={i} /> : Closed({ item: i, started, onPress: () => act({ type: 'go-to', key: i.key }) })}
          </View>
        ))}
      </ScrollView>
      {started ? null : <View style={[p.dock, { paddingBottom: bottom + 8 }]}>{s.phase === 'done' ? <DoneActions /> : <><ChangeLine where={['time', 'order']}>{minutesLeft(s) > 20 ? <Link label="Only have 20 minutes?" onPress={() => act({ type: 'fit', minutes: 20 })} /> : null}</ChangeLine><Btn testID="lw3-start" label={s.away ? 'Carry on' : `Start with ${inText(item.name)}`} onPress={() => act({ type: 'start', now: Date.now() })} /></>}</View>}
      <Sheet />
    </View>
  );
  function Closed({ item: i, started: on, onPress }: { item: Item; started: boolean; onPress: () => void }) {
    const ready = isDone(s, i), had = logsOf(s, i);
    return (
      <Pressable accessibilityRole="button" accessibilityLabel={`${i.name}. ${ready ? 'Done' : planText(i)}`} accessibilityHint={ready ? undefined : on ? 'Do this one now' : 'Start with this one'} disabled={ready || (!on && k0(i))} onPress={onPress} style={({ pressed }) => [p.closed, pressed && b.faded]}>
        <Thumb move={i.move} size={on ? 52 : 68} /><View style={b.fill}><T v="strong" color={ready ? c.soft : c.ink}>{i.name}</T><T v="small" color={c.soft}>{ready ? had.map((l) => l.reps).join(', ') + (had[0].weight > 0 ? ` at ${had[had.length - 1].weight} kg` : ' reps') : planText(i)}</T></View>{ready ? <Icon name="check" size={22} color={c.green} /> : null}
      </Pressable>
    );
  }
  function k0(i: Item) { return s.items[s.at] === i; }
}

function Open({ item }: { item: Item }) {
  const { s, act, now, large, height } = useApi(), left = restLeft(s, now), cues = moveOf(item.move).cues, n = setNumber(s), logs = logsOf(s, item), small = height < 780;
  return (
    <View style={p.open} testID="lw3-open">
      <T v="name" header>{item.name}</T>
      <View style={[p.guide, { height: large ? undefined : small ? 172 : 190 }, large && { flexDirection: 'column' }]}>
        <View style={[b.fill, { justifyContent: 'center' }]}>
          {s.phase === 'rest' ? <><T v="strong" color={c.soft}>Rest</T><T v="title" size={left > 0 ? 50 : 28} testID="lw3-rest">{restWords(left)}</T>{left > 0 ? <Link label="30 seconds more" onPress={() => act({ type: 'more-rest', now: Date.now() })} /> : null}</> : <View style={{ gap: small ? 6 : 12 }}>{(large ? cues.slice(0, 1) : cues).map((q, i) => <T key={q} v={i ? 'small' : 'strong'} color={i ? c.soft : c.ink}>{q}</T>)}</View>}
        </View>
        <Movement style={[p.window, large && { width: '100%', height: 150 }]} />
      </View>
      <View style={{ marginTop: 8 }}>{Array.from({ length: item.sets }, (_, i) => { const log = logs[i], nowSet = i + 1 === n; return (
        <View key={i} style={p.set}><T cap={1.5} v={nowSet ? 'strong' : 'body'} color={log || nowSet ? c.ink : c.soft}>{`Set ${i + 1}`}</T><T cap={1.5} v={nowSet ? 'strong' : 'body'} color={log ? c.ink : nowSet ? c.green : c.soft} style={[b.shrink, { textAlign: 'right' }]}>{log ? logText(item, log) : nowSet ? (s.phase === 'rest' ? 'Next' : 'Now') : `${item.reps} planned`}</T></View>
      ); })}</View>
      <View style={p.pair}><Stepper what="reps" style={b.fill} size={48} /><Stepper what="weight" style={b.fill} size={48} /></View>
      <MainBtn />
      <ChangeLine where={['log', 'weight', 'movement', 'order', 'time']}><View style={b.row}><Link label="Swap" testID="lw3-swap" onPress={() => act({ type: 'panel', to: 'swap', now })} />{following(s) ? <Link label="Do this later" testID="lw3-later-now" onPress={() => act({ type: 'later' })} /> : null}</View></ChangeLine>
    </View>
  );
}
const p = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: gutter, paddingBottom: 6 }, dock: { paddingHorizontal: gutter, gap: 4 }, closed: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 9, minHeight: 72 },
  open: { paddingTop: 10, paddingBottom: 14 }, guide: { flexDirection: 'row', gap: 14, marginTop: 6 }, window: { width: '52%', borderRadius: 28 }, set: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12, minHeight: 32 }, pair: { flexDirection: 'row', gap: 16, marginVertical: 14 },
});
