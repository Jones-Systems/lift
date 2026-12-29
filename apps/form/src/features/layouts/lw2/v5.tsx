// 5. The whole workout on one page. Every exercise is a line in one column, done ones above and coming ones below, and the
// one you are doing stands open between them. The numbers come first, directly under the name, with the cues below them.
// Added feature: Do this later. When a place or a weight is taken, the exercise moves to the end and the next one opens.
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { capital, clock, current, isOver, moveOf, planned, setNumber, setsLeft, WORKOUT } from './data';
import { Figure } from './Figure';
import { Icon, T } from './text';
import { c, z } from './tokens';
import { Come, Finish, Gap, joined, Main, PanelBody, PanelTop, restWord, Round, SetsRow, Soft, Steps, UndoLine, useApi, useBig, useOpen } from './ui';

export function V5() {
  const { s, act, top, bottom, short, width } = useApi(), { open, pause } = useOpen(), [peek, setPeek] = useState<number | null>(0), i = current(s), m = moveOf(i.move), resting = s.phase === 'rest', start = s.phase === 'start', big = useBig();
  if (s.phase === 'done' || s.phase === 'saved') return <Finish />;
  const before = s.items.filter((x) => isOver(x)), after = s.items.map((x, n) => ({ x, n })).filter(({ x, n }) => n !== s.at && !isOver(x));
  const line = (x: typeof i, n: number, last: boolean) => { const mv = moveOf(x.move), on = peek === n; return (
    <View key={`${x.move}-${n}`} style={last ? undefined : { marginBottom: start ? 6 : 0 }}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: on }} onPress={() => setPeek(on ? null : n)} testID={`lw2-line-${n}`} style={{ minHeight: z.n54, flexDirection: 'row', alignItems: 'center', gap: z.n12 }}><View style={{ flex: 1 }}><T k={start ? 'head' : 'strong'} color={start ? c.ink : c.soft}>{mv.name}</T>{on || start ? <T k="note" quiet>{capital(planned(x))}</T> : null}</View><Icon name={on ? 'chevron-up' : 'chevron-down'} color={c.accent} size={20} /></Pressable>
      {on ? <Come from={0} style={{ flexDirection: 'row', alignItems: 'center', gap: z.n14, paddingBottom: z.n10 }}>{big ? null : <Figure move={x.move} ground={c.paper} at={mv.far} style={{ width: z.n112, height: z.n112 }} />}<T style={{ flex: 1 }}>{mv.cues[0]}</T></Come> : null}
    </View>
  ); };
  if (start) {
    return (
      <View style={{ flex: 1, backgroundColor: c.paper, paddingTop: top }}>
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: z.n26, paddingTop: short ? 10 : 24, paddingBottom: z.n12 }}><T k="display" accessibilityRole="header">{WORKOUT.name}</T><T quiet style={{ marginTop: z.n4, marginBottom: z.n14 }}>{`Ten sets, about ${WORKOUT.minutes} minutes. Open any line to look ahead.`}</T>{s.items.map((x, n) => line(x, n, n === s.items.length - 1))}</ScrollView>
        <View style={{ paddingHorizontal: z.n26, paddingBottom: bottom + 12 }}><Main label="Start this workout" onPress={() => { setPeek(null); act({ type: 'begin' }); }} testID="lw2-begin" /></View>
      </View>
    );
  }
  const panelHere = s.panel === 'swap' || s.panel === 'coach' || s.panel === 'end';
  return (
    <View style={{ flex: 1, backgroundColor: c.paper, paddingTop: top }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingLeft: z.n26, paddingRight: z.n12, minHeight: z.n52 }}><View style={{ flex: 1 }}><T k="note" quiet numberOfLines={big ? 2 : 1}>{before.length ? `Done: ${joined(before.map((x) => moveOf(x.move).name.toLowerCase()))}` : `${WORKOUT.name}. ${setsLeft(s)}.`}</T></View><Round icon="message-circle" label="Ask for help" onPress={() => open('coach')} testID="lw2-help" tone={c.clear} color={c.ink} /><Round icon="pause" label="Pause" onPress={pause} testID="lw2-pause" tone={c.clear} color={c.ink} /></View>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1, paddingBottom: bottom + 10 }}>
        <View style={{ backgroundColor: c.white, borderRadius: z.n30, marginHorizontal: z.n10, paddingHorizontal: z.n18, paddingTop: z.n14, paddingBottom: z.n14 }}>
          <View style={{ flexDirection: big ? 'column' : 'row', alignItems: big ? 'flex-start' : 'center', gap: z.n10, minHeight: z.n76 }}><T k={width < 390 || m.name.length > 14 ? 'head' : 'title'} accessibilityRole="header" style={big ? undefined : { flex: 1 }}>{m.name}</T><SetsRow /></View>
          <Steps /><Gap h={10} />
          {resting ? <Main label={i.done.length ? `Start set ${setNumber(s)}` : `Start ${m.name.toLowerCase()}`} onPress={() => act({ type: 'ready' })} testID="lw2-ready" /> : <Main label="Save this set" icon="check" onPress={() => act({ type: 'log' })} testID="lw2-log" />}
          <UndoLine where={['log', 'exercise', 'weight']} rest={<View style={{ flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap' }}><Soft bare label="Do this later" onPress={() => act({ type: 'later' })} testID="lw2-later" /><Soft bare label="Use another exercise" onPress={() => open('swap')} testID="lw2-swap" /></View>} />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: z.n8, minHeight: short ? 150 : 188 }}>
            {resting ? <Come key="r" style={{ flex: 1 }}><T k="cue">{`${restWord(s.rest)}${s.rest > 0 ? `, ${clock(s.rest)}` : ''}`}</T><T quiet style={{ marginTop: z.n4 }}>{i.done.length ? `Set ${setNumber(s)} is next. ${m.cues[2]}` : `${m.name} is next. ${m.ready}`}</T><Soft bare left label="Thirty seconds more" onPress={() => act({ type: 'more-rest' })} testID="lw2-more" /></Come> : <View style={{ flex: 1, gap: z.n8 }}>{m.cues.map((q) => <T key={q} k={short ? 'note' : 'body'}>{q}</T>)}</View>}
            {big ? null : <Figure move={i.move} ground={c.white} at={0} auto={!resting} zoom={1.08} testID="lw2-figure" style={{ width: short ? 124 : 146, height: short ? 150 : 188 }} />}
          </View>
          {panelHere ? <Come key={s.panel} from={0} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: c.white, borderRadius: z.n30, overflow: 'hidden' }}><PanelTop /><ScrollView contentContainerStyle={{ paddingHorizontal: z.n24, paddingBottom: z.n16 }}><PanelBody /></ScrollView></Come> : null}
        </View>
        <View style={{ paddingHorizontal: z.n28, paddingTop: z.n10 }}>{after.length ? <T k="note" quiet>Still to come</T> : null}{after.map(({ x, n }, k) => line(x, n, k === after.length - 1))}<Soft bare left label="Finish the workout here" onPress={() => open('end')} testID="lw2-end" /></View>
      </ScrollView>
    </View>
  );
}
