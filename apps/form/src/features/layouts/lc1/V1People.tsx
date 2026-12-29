// 1. One person at a time. Pages go sideways; each page puts the two of you on the same scales.
import { useRef, useState } from 'react';
import { Animated, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { inCommon, nameOf, near, STORIES, type NearId, type StoryId } from './data';
import { Btn, c, Ease, IconBtn, Panel, Screen, T, Undo, useCalm, useGlide } from './kit';
import { HiddenNote } from './kit';
import { useStore } from './store';

const SCALES = [{ key: 'age', name: 'Age', min: 50, max: 75, unit: '' }, { key: 'years', name: 'Years training', min: 0, max: 10, unit: '' }, { key: 'days', name: 'Days a week', min: 1, max: 5, unit: '' }] as const;
function Scale({ row, id, low }: { row: (typeof SCALES)[number]; id: NearId; low: boolean }) {
  const at = (n: number) => (n - row.min) / (row.max - row.min), me = near('you')[row.key], they = near(id)[row.key], x = useGlide(at(they)), same = me === they;
  return (
    <View accessible accessibilityLabel={`${row.name}: ${nameOf(id)} ${they}, you ${me}`} style={{ gap: low ? 2 : 6 }}>
      <View style={z.between}><T r="small" soft>{row.name}</T><T r="smallStrong">{same ? `Both ${they}` : `${they}  ·  you ${me}`}</T></View>
      <View style={z.track}><View style={z.lane}>
        <View style={[z.me, { left: `${at(me) * 100}%` }]} />
        <Animated.View style={[z.they, { left: x.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]} />
      </View></View>
    </View>
  );
}
export function V1() {
  const { s, open, visible, act } = useStore(), calm = useCalm(), pager = useRef<ScrollView>(null), [w, setW] = useState(0), [i, setI] = useState(0), [more, setMore] = useState(false), low = useWindowDimensions().height < 740;
  const ids = (['ruth', 'daniel', 'mei', 'pia'] as NearId[]).filter(visible), at = Math.min(i, ids.length - 1), id = ids[at], hello = s.hellos.includes(id), member = id !== 'pia';
  const go = (n: number) => { const next = Math.max(0, Math.min(ids.length - 1, n)); setI(next); setMore(false); pager.current?.scrollTo({ x: next * w, animated: !calm }); };
  return (
    <Screen title="People like you" note={`${at + 1} of ${ids.length}, closest first`} pad={false} pinned={(
      <><Undo at={`note-${id}`} /><Undo at={`hello-${id}`} />
        <View style={z.row}>
          <IconBtn icon="chevron-left" label="Previous person" id="prev" tone="quiet" style={at === 0 && z.off} onPress={() => go(at - 1)} />
          {member ? <Btn label={`Write to ${nameOf(id)}`} id="write" style={z.flex} onPress={() => open('note', id)} /> : <Btn label={hello ? 'Hello sent' : `Say hello to ${nameOf(id)}`} disabled={hello} id="write" style={z.flex} onPress={() => act(`hello-${id}`, `Hello sent to ${nameOf(id)}`, { hellos: [...s.hellos, id] })} />}
          <IconBtn icon="chevron-right" label="Next person" id="next" tone="quiet" style={at === ids.length - 1 && z.off} onPress={() => go(at + 1)} />
        </View></>
    )}>
      <View style={z.side}><Undo at="people" />{s.hidden.map((h) => <HiddenNote key={h} id={h} />)}<Undo at="asked" /></View>
      <View style={z.flex} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
        <ScrollView ref={pager} horizontal pagingEnabled showsHorizontalScrollIndicator={false} testID="people" onMomentumScrollEnd={(e) => w && setI(Math.round(e.nativeEvent.contentOffset.x / w))} onScroll={(e) => { if (w) { const n = Math.round(e.nativeEvent.contentOffset.x / w); if (n !== at) { setI(n); setMore(false); } } }} scrollEventThrottle={64}>
          {ids.map((p) => { const who = near(p), same = inCommon(p), story = p in STORIES ? STORIES[p as StoryId] : null; return (
            <View key={p} style={[z.page, { width: w || 402 }]}>
              <Panel style={[z.card, low && z.cardLow]}>
                <View style={z.top}><View style={z.flex}><T r="num" header>{who.name}, {who.age}</T><T r="strong" color={c.accent}>{same.length} of 4 in common</T></View>
                  <IconBtn icon="flag" label={`Report or hide ${who.name}`} id={`flag-${p}`} onPress={() => open('report', p)} /></View>
                <T soft>{same.join(', ')}</T>
                <View style={[z.scales, low && z.scalesLow]}>{SCALES.map((row) => <Scale key={row.key} row={row} id={p} low={low} />)}</View>
              </Panel>
              <View style={z.worked}>
                {story ? <><T r="small" soft>What worked for {who.name}</T><T r="head">{story.title}</T><T>{story.line}</T>
                  {more && p === id ? <Ease style={z.steps}>{story.steps.map((x) => <View key={x.week} style={z.step}><T r="head" color={c.accent} style={z.reps}>{x.reps}</T><View style={z.flex}><T r="smallStrong">Week {x.week}, reps each</T><T r="small" soft>{x.note}</T></View></View>)}</Ease> : null}
                  <View style={z.wrap}><Btn small tone="quiet" icon={more ? 'chevron-up' : 'chevron-down'} label={more ? 'Fewer details' : 'See the 4 steps'} id={`steps-${p}`} onPress={() => setMore(!more)} /><Btn small tone="bare" label="Ask about it" id={`askp-${p}`} onPress={() => open('ask')} /></View></>
                : <><T r="small" soft>{who.name} asks</T><T r="lead">{p === 'mei' ? 'My hip is stiff on Thursdays. Do you train anyway?' : 'Anyone else starting again after a long break?'}</T>{p === 'mei' ? <><Btn small tone="quiet" label={s.answer ? 'Change your answer' : 'Answer'} id="answer" style={z.start} onPress={() => open('answer')} /><Undo at="answer" /></> : null}</>}
              </View>
            </View>); })}
        </ScrollView>
      </View>
    </Screen>
  );
}
const z = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 }, side: { paddingHorizontal: 20 }, row: { flexDirection: 'row', alignItems: 'center', gap: 10 }, wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 }, start: { alignSelf: 'flex-start', marginTop: 8 }, off: { opacity: 0.35 },
  page: { paddingHorizontal: 20, gap: 14 }, card: { gap: 4 }, cardLow: { paddingVertical: 12 }, top: { flexDirection: 'row', alignItems: 'flex-start' }, between: { flexDirection: 'row', justifyContent: 'space-between' }, scales: { gap: 18, marginTop: 18 }, scalesLow: { gap: 8, marginTop: 8 },
  track: { height: 22, borderRadius: 11, backgroundColor: c.tint, paddingHorizontal: 11 }, lane: { flex: 1 }, they: { position: 'absolute', top: 3, width: 16, height: 16, marginLeft: -8, borderRadius: 8, backgroundColor: c.accent }, me: { position: 'absolute', top: 0, width: 22, height: 22, marginLeft: -11, borderRadius: 11, backgroundColor: c.white, borderWidth: 2, borderColor: c.steelDeep },
  worked: { paddingHorizontal: 6, gap: 4 }, steps: { gap: 10, marginTop: 8 }, step: { flexDirection: 'row', gap: 12 }, reps: { width: 34 },
});
