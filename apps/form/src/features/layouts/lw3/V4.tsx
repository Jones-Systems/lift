// 4. Along the clock. The workout runs sideways through real time, from now to the minute it ends.
// Something extra: pick when you need to be finished, and the workout fits itself to that, with Undo.
import { useEffect, useRef } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { MINUTES_PER_SET, moveOf, WORKOUT } from './data';
import { c, gutter } from './look';
import { b, Btn, ChangeLine, DoneActions, DoneList, Link, MainBtn, Movement, restWords, Rise, Sheet, Stepper, T, Tools, useDone } from './parts';
import { current, isDone, logsOf, minutesLeft, plural, restLeft, setNumber, setsLeft, useApi } from './state';
import { Still } from './Still';

const timeAt = (ms: number) => { const d = new Date(ms), h = d.getHours() % 12 || 12; return `${h}:${String(d.getMinutes()).padStart(2, '0')}`; };
const SET = 58, GAP = 5;
export function V4() {
  const { s, act, now, top, bottom, height, large } = useApi(), item = current(s), done = useDone(), small = height < 780, left = restLeft(s, now), resting = s.phase === 'rest', mins = minutesLeft(s), end = timeAt(now + mins * 60000);
  if (s.phase === 'done') return <View style={b.fill}><ScrollView contentContainerStyle={{ paddingTop: top + 16, paddingHorizontal: gutter, paddingBottom: 20 }}><T v="title" header>{done.title}</T><T color={c.soft} style={{ marginBottom: 24 }}>{`${done.line} You finished at ${timeAt(now)}.`}</T><DoneList /></ScrollView><DoneActions style={[p.dock, { paddingBottom: bottom + 8 }]} /></View>;
  const starting = s.phase === 'start';
  return (
    <View style={b.fill}>
      <View style={[p.head, { paddingTop: top + 4 }]}>
        <View style={b.fill}>{starting ? <><T v="strong" color={c.soft}>{WORKOUT.name}</T><T v="title" size={36} header style={{ marginTop: 4 }}>{`${s.away ? 'Carry on' : 'Start'} now, done by ${end}`}</T></> : <><T v="strong">{`Done about ${end}`}</T><T v="small" color={c.soft}>{`${plural(setsLeft(s), 'set')} left`}</T></>}</View>{starting ? null : <Tools />}
      </View>
      <Strip tall={starting && !small} />
      {starting ? (
        <ScrollView style={b.fill} contentContainerStyle={{ paddingHorizontal: gutter, paddingTop: 14, paddingBottom: 12 }}>
          <T v="head">When do you need to be done?</T>
          <View style={[b.wrap, { marginTop: 14 }]}>{[25, 15].filter((m) => m < mins - 3).map((m) => <Btn key={m} slim kind="line" testID={`lw3-fit-${m}`} label={`By ${timeAt(now + m * 60000)}, ${m} minutes`} onPress={() => act({ type: 'fit', minutes: m })} />)}</View>
          <ChangeLine where={['time', 'order']} style={{ marginTop: 6 }}><T color={c.soft}>{`No rush? This is the whole plan, about ${mins} minutes.`}</T></ChangeLine>
        </ScrollView>
      ) : (
        <View style={[p.middle, large && { flexDirection: 'column-reverse' }]}>
          <Movement style={large ? p.windowLarge : p.window} tone={c.paper} control={false} zoom={0.92} />
          <View pointerEvents="box-none" style={large ? { paddingHorizontal: gutter } : p.words}>
            {resting ? <Rise id="r" from="none"><T v="strong" color={c.soft}>Rest</T><T v="title" size={left > 0 ? 52 : 28} testID="lw3-rest">{restWords(left)}</T><T v="small">{setNumber(s) === 1 ? `Then ${item.name.toLowerCase()}` : `Then set ${setNumber(s)} of ${item.sets}`}</T></Rise>
              : <><T v="name" size={28} header>{item.name}</T><T color={c.soft}>{`Set ${setNumber(s)} of ${item.sets}`}</T><Pressable accessibilityRole="button" accessibilityHint="Shows the next cue" testID="lw3-next-cue" onPress={() => act({ type: 'cue', to: s.cue + 1 })} style={p.cue}><Rise id={`${item.move}${s.cue}`} from="none"><T testID="lw3-cue">{moveOf(item.move).cues[s.cue]}</T></Rise><T v="smallStrong" color={c.green}>Next cue</T></Pressable></>}
          </View>
        </View>
      )}
      <View style={[p.dock, { paddingBottom: bottom + 8 }]}>
        {starting ? <Btn testID="lw3-start" label={s.away ? 'Carry on' : 'Start this workout'} onPress={() => act({ type: 'start', now: Date.now() })} /> : <>
          <ChangeLine where={['log', 'weight', 'movement', 'order', 'time']}><View style={b.row}><Link label="Swap" testID="lw3-swap" onPress={() => act({ type: 'panel', to: 'swap', now })} />{mins > 15 ? <Link label={`Finish by ${timeAt(now + 15 * 60000)}`} testID="lw3-sooner" onPress={() => act({ type: 'fit', minutes: 15 })} /> : null}</View></ChangeLine>
          <View style={p.pair}><Stepper what="reps" style={b.fill} size={48} /><Stepper what="weight" style={b.fill} size={48} /></View><MainBtn /></>}
      </View>
      <Sheet />
    </View>
  );
}
/** Every set is a length of time. What is done has gone past to the left; now is always near the left edge. */
function Strip({ tall }: { tall: boolean }) {
  const { s, act, now, calm } = useApi(), scroll = useRef<ScrollView | null>(null), before = s.items.slice(0, s.at).reduce((n, i) => n + i.sets * SET + GAP * 2, 0) + logsOf(s, current(s)).length * SET, started = s.phase !== 'start';
  useEffect(() => { const id = setTimeout(() => scroll.current?.scrollTo({ x: started ? Math.max(0, before - 8) : 0, animated: !calm }), 40); return () => clearTimeout(id); }, [before, started, calm]);
  let ahead = 0; const art = tall ? 118 : 74;
  return (
    <ScrollView ref={scroll} horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={p.strip} testID="lw3-strip">
      {s.items.map((i, k) => {
        const done = logsOf(s, i).length, at = ahead; ahead += Math.max(0, i.sets - done); const here = k === s.at && started, wide = Math.max(i.sets * SET, 116);
        return (
          <Pressable key={i.key} accessibilityRole="button" accessibilityLabel={`${i.name}, ${isDone(s, i) ? 'done' : here ? 'now' : `at about ${timeAt(now + at * MINUTES_PER_SET * 60000)}`}`} disabled={here || isDone(s, i)} onPress={() => act({ type: 'go-to', key: i.key })} style={{ width: wide, marginRight: GAP * 2 }}>
            <Still move={i.move} style={{ width: art, height: art, opacity: isDone(s, i) ? 0.4 : 1 }} />
            <View style={{ flexDirection: 'row', gap: GAP, marginTop: 4 }}>{Array.from({ length: i.sets }, (_, n) => <View key={n} style={[p.set, { backgroundColor: n < done ? c.green : here && n === done ? c.ink : c.mistDeep }]} />)}</View>
            <T v="smallStrong" cap={1.2} lines={1} style={{ marginTop: 8 }}>{i.name}</T><T v="small" cap={1.2} color={c.soft}>{isDone(s, i) ? 'Done' : here ? 'Now' : timeAt(now + at * MINUTES_PER_SET * 60000)}</T>
          </Pressable>
        );
      })}
      <View style={{ width: 240 }} />
    </ScrollView>
  );
}
const p = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: gutter, paddingBottom: 8 }, strip: { paddingHorizontal: gutter, paddingTop: 4, paddingBottom: 8 }, set: { flex: 1, height: 10, borderRadius: 5 },
  middle: { flex: 1, flexDirection: 'row' }, words: { width: '50%', paddingLeft: gutter, justifyContent: 'center' }, window: { position: 'absolute', right: -34, width: '66%', top: 0, bottom: 0 }, windowLarge: { flex: 1, minHeight: 60 }, cue: { marginTop: 12, gap: 6, minHeight: 80 }, dock: { paddingHorizontal: gutter, gap: 8 }, pair: { flexDirection: 'row', gap: 26 },
});
