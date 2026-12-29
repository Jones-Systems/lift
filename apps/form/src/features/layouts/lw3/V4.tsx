// 4. Along the clock. The workout is one line through real time. The movement you are on stands large on its part of the
// line, the next ones wait to the right, and everything slides past as sets are logged.
// Something extra: pick when you need to be finished, and the workout fits itself to that, with Undo.
import { useEffect, useRef } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { MINUTES_PER_SET, moveOf, WORKOUT } from './data';
import { c, gutter } from './look';
import { b, Btn, ChangeLine, DoneActions, DoneList, Link, MainBtn, MoreRest, Movement, restWords, Rise, Sheet, Stepper, T, Tools, useDone } from './parts';
import { current, inText, isDone, listText, logsOf, minutesLeft, plural, restLeft, setNumber, setsLeft, useApi } from './state';
import { Still } from './Still';

// The preview's status bar says 9:41, so its clock starts there. A phone uses its own time.
const SHIFT = Platform.OS === 'web' ? new Date(2026, 9, 7, 9, 41).getTime() - Date.now() : 0;
const timeAt = (ms: number) => { const d = new Date(ms + SHIFT); return `${d.getHours() % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')}`; };
const GAP = 5, SPACE = 14;

export function V4() {
  const { s, act, now, top, bottom, height } = useApi(), item = current(s), done = useDone(), small = height < 780, left = restLeft(s, now), resting = s.phase === 'rest', mins = minutesLeft(s), end = timeAt(now + mins * 60000), n = setNumber(s);
  if (s.phase === 'done') return <View style={b.fill}><ScrollView contentContainerStyle={{ paddingTop: top + 16, paddingHorizontal: gutter, paddingBottom: 20 }}><T v="title" header>{done.title}</T><T color={c.soft} style={{ marginBottom: 24 }}>{`${done.line} You finished at ${timeAt(now)}.`}</T><DoneList /></ScrollView><DoneActions style={[p.dock, { paddingBottom: bottom + 8 }]} /></View>;
  if (s.phase === 'start') return (
    <View style={b.fill}>
      <View style={{ paddingHorizontal: gutter, paddingTop: top + 14 }}><T v="strong" color={c.soft}>{WORKOUT.name}</T><T v="title" size={small ? 32 : 38} header style={{ marginTop: 4 }}>{`${s.away ? 'Carry on now,' : 'Start now,'}\ndone by ${end}`}</T><T style={{ marginTop: 10 }}>{listText(s.items)}</T></View>
      <Line />
      <View style={[p.dock, { paddingBottom: bottom + 8 }]}>
        <T v="strong">Need to be done sooner?</T>
        <ChangeLine where={['time', 'order']}><View style={[b.row, { gap: 10 }]}>{[25, 15].map((m) => m < mins - 3 ? <Btn key={m} slim kind="line" style={b.fill} testID={`lw3-fit-${m}`} label={`By ${timeAt(now + m * 60000)}`} onPress={() => act({ type: 'fit', minutes: m })} /> : null)}</View></ChangeLine>
        <Btn testID="lw3-start" label={s.away ? 'Carry on' : 'Start this workout'} onPress={() => act({ type: 'start', now: Date.now() })} />
      </View>
    </View>
  );
  return (
    <View style={b.fill}>
      <View style={[p.head, { paddingTop: top + 6 }]}>
        <View style={b.fill}>
          {resting ? <Rise id="r" from="none"><View style={b.clock}><T v="title" size={left > 0 ? 46 : 26} testID="lw3-rest">{restWords(left)}</T><MoreRest /></View><T>{n === 1 ? `Rest, then ${inText(item.name)}` : `Rest, then set ${n} of ${item.sets}`}</T></Rise>
            : <><T v="title" size={29} header>{item.name}</T><T cap={1.4} color={c.soft}>{`Set ${n} of ${item.sets}. Done about ${end}`}</T></>}
        </View><Tools />
      </View>
      <Pressable accessibilityRole="button" accessibilityHint="Shows the next cue" testID="lw3-next-cue" onPress={() => act({ type: 'cue', to: s.cue + 1 })} style={p.cue}><Rise id={`${item.move}${s.cue}`} from="right" style={b.fill}><T v="strong" size={small ? 18 : 20} cap={1.5} live testID="lw3-cue">{moveOf(item.move).cues[s.cue]}</T></Rise><T v="smallStrong" cap={1.3} color={c.green}>Next cue</T></Pressable>
      <Line />
      <View style={[p.dock, { paddingBottom: bottom + 8 }]}>
        <ChangeLine where={['log', 'weight', 'movement', 'order', 'time']}><View style={b.row}><Link label="Swap" testID="lw3-swap" onPress={() => act({ type: 'panel', to: 'swap', now })} />{mins > 15 ? <Link label={`Finish by ${timeAt(now + 15 * 60000)}`} testID="lw3-sooner" onPress={() => act({ type: 'fit', minutes: 15 })} /> : null}</View></ChangeLine>
        <View style={p.pair}><Stepper what="reps" style={b.fill} size={48} /><Stepper what="weight" style={b.fill} size={48} /></View><MainBtn />
      </View>
      <Sheet />
    </View>
  );
}
/** Every set is a length of time. Done sets turn green, and a finished movement slides away to the left. */
function Line() {
  const { s, act, now, calm, width, height } = useApi(), scroll = useRef<ScrollView | null>(null), started = s.phase !== 'start', big = width - 110, wide = (k: number) => (started && k === s.at ? big : started ? 128 : Math.max(height < 780 ? 128 : 150, s.items[k].sets * (height < 780 ? 60 : 78)));
  const before = s.items.slice(0, s.at).reduce((sum, _, k) => sum + wide(k) + SPACE, 0), from = started ? before : 0;
  useEffect(() => { const id = setTimeout(() => scroll.current?.scrollTo({ x: from, animated: !calm }), 40); return () => clearTimeout(id); }, [from, calm]);
  let ahead = 0;
  return (
    <ScrollView ref={scroll} horizontal showsHorizontalScrollIndicator={false} style={b.fill} contentContainerStyle={{ paddingHorizontal: gutter, paddingBottom: 6 }} testID="lw3-strip">
      {s.items.map((i, k) => {
        const did = logsOf(s, i).length, at = ahead, over = isDone(s, i), here = started && k === s.at; ahead += Math.max(0, i.sets - did);
        const when = over ? 'Done' : here ? 'Now' : timeAt(now + at * MINUTES_PER_SET * 60000);
        return (
          <Pressable key={i.key} accessibilityRole={here || over ? undefined : 'button'} accessibilityLabel={`${i.name}, ${here || over ? when : `about ${when}`}`} accessibilityHint={here || over ? undefined : 'Do this one first'} disabled={here || over} onPress={() => act({ type: 'go-to', key: i.key })} style={{ width: wide(k), marginRight: SPACE, justifyContent: 'flex-end' }}>
            {here ? <Movement tone={c.paper} control={false} style={[b.fill, { marginRight: -6, marginLeft: -14 }]} zoom={1.02} /> : <Still move={i.move} style={{ width: '100%', height: started ? (height < 780 ? 104 : 140) : height < 780 ? 170 : 260, opacity: over ? 0.4 : 1 }} />}
            <View style={{ flexDirection: 'row', gap: GAP, marginTop: 6 }}>{Array.from({ length: i.sets }, (_, x) => <View key={x} style={[p.set, { backgroundColor: x < did ? c.green : here && x === did ? c.ink : c.mistDeep }]} />)}</View>
            <T v="strong" cap={1.15} lines={1} style={{ marginTop: 6 }}>{when}</T><T v="small" cap={1.15} color={c.soft} lines={1}>{here ? plural(i.sets - did, 'set') + ' here' : i.name}</T>
          </Pressable>
        );
      })}
      <View style={{ width: width / 2 }} />
    </ScrollView>
  );
}
const p = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'flex-start', paddingHorizontal: gutter, minHeight: 84 }, set: { flex: 1, height: 10, borderRadius: 5 }, cue: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 64, paddingTop: 6, paddingHorizontal: gutter },
  dock: { paddingHorizontal: gutter, gap: 8, paddingTop: 8 }, pair: { flexDirection: 'row', gap: 16 },
});
