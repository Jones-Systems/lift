// 6. Everything under your thumb. Words and controls all stand low, and the movement has the top to itself: numbers slide sideways low down, and the log
// button is tall and stands at the edge nearest your thumb. Something extra: it mirrors for the left hand.
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { moveOf, WORKOUT } from './data';
import { c, gutter, lift } from './look';
import { b, Btn, ChangeLine, DoneActions, DoneList, Link, MoreRest, Movement, restWords, Rise, Sheet, T, Thumb, Tools, useDone, useMain } from './parts';
import { current, minutesLeft, planText, plural, restLeft, setNumber, setsLeft, useApi, weightText, inText } from './state';

export function V6() {
  const { s, act, now, top, bottom, width, height } = useApi(), [lefty, setLefty] = useState(false), item = current(s), done = useDone(), main = useMain(), left = restLeft(s, now), resting = s.phase === 'rest', small = height < 780, side = 108, wheel = width - 40 - side - 14;
  const weights = Array.from({ length: 61 }, (_, i) => i * item.step), reps = Array.from({ length: 30 }, (_, i) => i + 1);
  if (s.phase === 'start') return (
    <View style={b.fill}>
      <View style={{ paddingHorizontal: gutter, paddingTop: top + 16 }}><T v="title" header>{WORKOUT.name}</T><T color={c.soft}>{`${plural(setsLeft(s), 'set')}${s.away ? ' left' : ''}, about ${minutesLeft(s)} minutes`}</T></View>
      <ScrollView style={b.fill} contentContainerStyle={{ flexGrow: 1, justifyContent: 'flex-end', paddingHorizontal: gutter, paddingBottom: 14, gap: small ? 6 : 12 }}>{s.items.map((i) => <View key={i.key} style={[b.option, lefty && { flexDirection: 'row-reverse' }]}><View style={b.fill}><T v="strong" style={lefty && p.end}>{i.name}</T><T v="small" color={c.soft} style={lefty && p.end}>{planText(i)}</T></View><Thumb move={i.move} size={small ? 54 : 64} /></View>)}</ScrollView>
      <View style={[p.dock, { paddingBottom: bottom + 8 }]}><ChangeLine where={['time']}><View style={b.row}><Hand lefty={lefty} onPress={() => setLefty(!lefty)} />{minutesLeft(s) > 20 ? <Link label="Only 20 minutes?" onPress={() => act({ type: 'fit', minutes: 20 })} /> : null}</View></ChangeLine><Btn testID="lw3-start" label={s.away ? 'Carry on' : 'Start this workout'} onPress={() => act({ type: 'start', now: Date.now() })} /></View>
    </View>
  );
  if (s.phase === 'done') return <View style={b.fill}><View style={{ paddingHorizontal: gutter, paddingTop: top + 16 }}><T v="title" header>{done.title}</T><T color={c.soft}>{done.line}</T></View><ScrollView style={b.fill} contentContainerStyle={{ flexGrow: 1, justifyContent: 'flex-end', padding: gutter }}><DoneList /></ScrollView><DoneActions style={[p.dock, { paddingBottom: bottom + 8 }]} /></View>;
  return (
    <View style={b.fill}>
      <Movement tone={c.paper} control={false} style={{ flex: 1, marginTop: top - 4 }} zoom={1.04} />
      <View style={[p.words, lefty && { flexDirection: 'row-reverse' }]}>
        <View style={b.fill}>
          {resting ? <Rise id="r" from="none"><View style={[b.clock, lefty && { justifyContent: 'flex-end' }]}><T v="title" size={left > 0 ? 46 : 26} testID="lw3-rest">{restWords(left)}</T><MoreRest /></View><T color={c.soft} style={lefty && p.end}>{setNumber(s) === 1 ? `Then ${inText(item.name)}` : `Then set ${setNumber(s)} of ${item.sets}`}</T></Rise>
            : <><T v="title" size={29} header style={lefty && p.end}>{item.name}</T><Pressable testID="lw3-next-cue" accessibilityRole="button" accessibilityHint="Shows the next cue" onPress={() => act({ type: 'cue', to: s.cue + 1 })} style={p.cue}><T live style={lefty && p.end} testID="lw3-cue">{moveOf(item.move).cues[s.cue]}</T></Pressable></>}
        </View>
        <Tools />
      </View>
      <View style={[p.pad, { paddingBottom: bottom + 8 }]}>
        <ChangeLine where={['log', 'weight', 'movement', 'order', 'time']}><View style={b.row}><Link label="Swap" testID="lw3-swap" onPress={() => act({ type: 'panel', to: 'swap', now })} /><Hand lefty={lefty} onPress={() => setLefty(!lefty)} /><Link label={`${setsLeft(s)} left`} testID="lw3-left" onPress={() => act({ type: 'panel', to: 'left', now })} /></View></ChangeLine>
        <View style={{ flexDirection: lefty ? 'row-reverse' : 'row', gap: 14 }}>
          <View style={{ width: wheel, gap: 10 }}>
            <Wheel label="Reps" values={reps} value={s.draft.reps} width={wheel} say={(v) => `${v} reps`} onPick={(v) => act({ type: 'set-draft', draft: { reps: v } })} testID="lw3-reps-wheel" />
            <Wheel key={item.move} label={weightText(item, 1).includes('each') ? 'Kilograms each' : item.bodyweight ? 'Bodyweight, plus kilograms' : 'Kilograms'} values={weights} value={s.draft.weight} width={wheel} say={(v) => weightText(item, v)} onPick={(v) => act({ type: 'set-draft', draft: { weight: v } })} testID="lw3-weight-wheel" />
          </View>
          <Pressable testID="lw3-main" accessibilityRole="button" accessibilityLabel={main.label} onPress={main.press} style={({ pressed }) => [p.tall, { width: side, backgroundColor: pressed ? c.greenDown : c.green }]}><T v="head" cap={1.2} color={c.onGreen} style={b.center}>{main.label.replace(/ (?=\d)/, '\u00a0')}</T></Pressable>
        </View>
      </View>
      <Sheet />
    </View>
  );
}
const Hand = ({ lefty, onPress }: { lefty: boolean; onPress: () => void }) => <Link testID="lw3-hand" label={lefty ? 'Right-handed' : 'Left-handed'} color={c.ink} onPress={onPress} />;

/** Numbers that slide sideways under a finger, or are tapped. The middle one is the choice. */
const CELL = 62;
function Wheel({ label, values, value, width, say, onPick, testID }: { label: string; values: readonly number[]; value: number; width: number; say: (v: number) => string; onPick: (v: number) => void; testID: string }) {
  const { calm } = useApi(), ref = useRef<ScrollView | null>(null), rest = useRef<ReturnType<typeof setTimeout> | null>(null), at = Math.max(0, values.indexOf(value)), shown = useRef(at), pad = (width - CELL) / 2;
  useEffect(() => { const id = setTimeout(() => ref.current?.scrollTo({ x: at * CELL, animated: false }), 20); return () => clearTimeout(id); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);
  useEffect(() => { if (shown.current !== at) { shown.current = at; ref.current?.scrollTo({ x: at * CELL, animated: !calm }); } }, [at, calm]);
  useEffect(() => () => { if (rest.current) clearTimeout(rest.current); }, []);
  const settle = (x: number) => { if (rest.current) clearTimeout(rest.current); rest.current = setTimeout(() => { const i = Math.min(values.length - 1, Math.max(0, Math.round(x / CELL))); if (Math.abs(x - i * CELL) > 1) ref.current?.scrollTo({ x: i * CELL, animated: !calm }); if (i !== shown.current) { shown.current = i; onPick(values[i]); } }, 130); };
  const by = (d: number) => { const v = values[at + d]; if (v !== undefined) onPick(v); };
  return (
    <View style={[p.wheel, { width }]} accessible accessibilityRole="adjustable" accessibilityLabel={label} accessibilityValue={{ text: say(value) }} accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={(e) => by(e.nativeEvent.actionName === 'increment' ? 1 : -1)}>
      <View pointerEvents="none" style={[p.mark, { left: pad - 4 }]} />
      <ScrollView ref={ref} testID={testID} horizontal showsHorizontalScrollIndicator={false} scrollEventThrottle={32} onScroll={(e) => settle(e.nativeEvent.contentOffset.x)} contentContainerStyle={{ paddingHorizontal: pad }}>
        {values.map((v, i) => <Pressable key={v} accessibilityLabel={say(v)} onPress={() => onPick(v)} style={p.cell}><T v={i === at ? 'value' : 'body'} size={i === at ? 29 : 20} cap={1.15} color={i === at ? c.ink : c.soft} lines={1}>{v}</T></Pressable>)}
      </ScrollView>
      <T v="small" cap={1.15} color={c.soft} style={b.center} lines={1}>{label}</T>
    </View>
  );
}
const p = StyleSheet.create({
  end: { textAlign: 'right' }, dock: { paddingHorizontal: gutter, gap: 4 }, words: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: gutter, paddingBottom: 12, minHeight: 100 }, cue: { minHeight: 48, justifyContent: 'center' },
  pad: { paddingHorizontal: 20, paddingTop: 6, gap: 6, backgroundColor: c.white, borderTopLeftRadius: 30, borderTopRightRadius: 30, boxShadow: lift }, tall: { borderRadius: 34, alignItems: 'center', justifyContent: 'center', padding: 10 },
  wheel: { overflow: 'hidden' }, mark: { position: 'absolute', top: 0, height: 56, width: CELL + 8, borderRadius: 22, backgroundColor: c.wash }, cell: { width: CELL, height: 56, alignItems: 'center', justifyContent: 'center' },
});
