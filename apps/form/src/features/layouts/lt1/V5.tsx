// 5. The deck. One thing at a time, sideways: the day, then each movement on its own page with its lighter first sets. You read
// it before starting and work through the same pages.
import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { liftOf, setsIn, warmUpFor } from './data';
import { useDay } from './day';
import { Bar, Btn, Credit, DayLine, Fig, H, k, lastText, LogPad, Notice, Num, Page, Plates, RestLine, Round, Sets, T, useApp, Week, WorkHead } from './kit';
import { useLook } from './look';
import { SnackRow } from './parts';

/** Where you are in the pages: a segment each, longer for the one in view. */
function Segments({ at, of, share }: { at: number; of: number; share?: (i: number) => number }) {
  const look = useLook();
  return <View style={v.segs} accessible accessibilityLabel={`${at + 1} of ${of}`}>{Array.from({ length: of }, (_, i) => <Bar key={i} height={6} share={share ? share(i) : i <= at ? 1 : 0} color={i === at ? look.accent : look.strong} style={{ flex: i === at ? 2 : 1 }} />)}</View>;
}
export function DeckToday() {
  const { s, act, size, low, big, calm } = useApp(), look = useLook(), day = useDay(), [at, setAt] = useState(0), [high, setHigh] = useState(0), ref = useRef<ScrollView | null>(null), w = Math.min(size.width, 440), pages = day.mode === 'ready' || day.mode === 'going' ? s.plan.length + 1 : 1, go = (i: number) => { ref.current?.scrollTo({ x: i * w, animated: !calm }); setAt(i); };
  useEffect(() => { if (at >= pages) { ref.current?.scrollTo({ x: 0, animated: false }); setAt(0); } }, [at, pages]);
  const e = at > 0 ? s.plan[at - 1] : null, l = e ? liftOf(e.id) : null, warm = l ? warmUpFor(l) : [];
  return (
    <Page testID="today" scroll={false} foot={<View style={v.foot}>
      <Notice place={['plan', 'week', 'snack']} />
      <View style={v.go}>{pages > 1 ? <Round icon="chevron-left" label="Page before" size={56} disabled={!at} onPress={() => go(at - 1)} testID="page-back" /> : null}<Btn label={day.main.label === 'Start' ? 'Start workout' : day.mode === 'going' ? 'Continue workout' : day.main.label} onPress={day.main.go} style={k.grow} testID="start" />{pages > 1 ? <Round icon="chevron-right" label="Next page" size={56} disabled={at >= pages - 1} onPress={() => go(at + 1)} testID="page-next" /> : null}</View>
    </View>}>
      <Week /><DayLine />{pages > 1 ? <Segments at={at} of={pages} /> : null}
      <View style={k.grow} onLayout={(x) => setHigh(x.nativeEvent.layout.height)}>
        {pages > 1 && !big ? <View style={v.stage}><Fig move={e?.id ?? s.plan[0].id} at={0} play={!!e} bare={!!l && !l.kg} zoom={0.94} ground={look.page} testID="figure" /></View> : null}
        <ScrollView ref={ref} horizontal pagingEnabled showsHorizontalScrollIndicator={false} scrollEventThrottle={16} onScroll={(x) => { const i = Math.round(x.nativeEvent.contentOffset.x / w); if (i !== at && i < pages) setAt(i); }} style={k.fill} testID="deck" pointerEvents={e ? 'box-none' : 'auto'}>
          <ScrollView style={{ width: w, height: high || undefined }} contentContainerStyle={v.first} showsVerticalScrollIndicator={false}>
            <View><H role="exerciseTitle">{day.title}</H>{day.line || pages > 1 ? <T c="soft">{day.line || `Starts with ${liftOf(s.plan[0].id).name.toLowerCase()}`}</T> : null}</View>{pages > 1 ? <View style={k.grow} /> : null}
            {day.mode === 'ready' ? <View style={k.between}><Num size={low ? 44 : 56} unit="min">{s.minutes}</Num><Num size={low ? 30 : 38} unit="sets">{day.sets}</Num></View> : day.mode === 'going' ? <View style={v.big}><Num size={low ? 72 : 112} unit={`of ${day.sets} sets`}>{day.logged}</Num></View> : <><View style={k.grow} /><Num size={56} unit="next workout">{day.next}</Num><View style={k.grow} /><T role="bodyStrong" c="soft">Bodyweight, starts at once</T><SnackRow /></>}
                        {day.side ? <View style={k.wrap}><Btn small kind="soft" label={day.side.label} onPress={day.side.go} testID="change" />{day.mode === 'ready' ? <Btn small kind="soft" label="2 minutes instead" onPress={() => act({ type: 'sheet', sheet: 'snacks' })} testID="short" /> : null}</View> : null}
          </ScrollView>
          {pages > 1 ? s.plan.map((x, i) => { const m = liftOf(x.id); return (
            <View key={i} style={[v.page, { width: w }, high ? { height: high } : null]} pointerEvents="none">
              <View><H role="exerciseTitle">{m.name}</H><T c="soft">{s.first ? m.cues[0] : lastText(m.id)}</T></View>
              <View style={v.low}>
                <View style={k.between}><Num size={low ? 44 : 56} unit={`× ${m.reps} reps`}>{x.sets}</Num><Num size={low ? 30 : 38} unit={m.kg ? 'kg' : undefined}>{m.kg || 'Bodyweight'}</Num></View>
                {i + 1 === at || big ? <View style={v.warm}><T role="bodyStrong" c="soft">First, lighter</T>{warm.map((q, j) => <View key={j} style={[v.pill, { backgroundColor: look.panel }]}><T role="bodyStrong" cap={1.3} style={look.number}>{`${q.reps} × ${q.kg || 'bodyweight'}`}</T></View>)}</View> : null}
              </View>
            </View>
          ); }) : null}
        </ScrollView>
      </View>
    </Page>
  );
}
export function DeckWork() {
  const { s, act, low } = useApp(), look = useLook(), l = liftOf(s.plan[s.move].id), done = (i: number) => s.log.filter((x) => x.move === s.plan[i].id).length / s.plan[i].sets;
  return (
    <View style={[k.fill, { backgroundColor: look.stage }]} testID="work">
      <WorkHead tone={look.panel}><T role="bodyStrong" c="soft" style={look.number}>{`${s.log.length}/${setsIn(s.plan)}`}</T></WorkHead><Segments at={s.move} of={s.plan.length} share={done} />
      <View style={v.title}><H role="exerciseTitle" style={k.grow}>{l.name}</H><Round icon="chevron-left" label="Movement before" size={44} tone={look.panel} disabled={!s.move} onPress={() => act({ type: 'goto', move: s.move - 1 })} testID="prev-move" /><Round icon="chevron-right" label="Next movement" size={44} tone={look.panel} disabled={s.move >= s.plan.length - 1} onPress={() => act({ type: 'goto', move: s.move + 1 })} testID="next-move" /></View>
      <View style={k.grow}><Fig move={l.id} play={s.pausedAt === null} bare={!l.kg} testID="figure" /></View>
      <View style={v.cue}><T role={low ? 'bodyStrong' : 'sectionTitle'} center>{l.cues[Math.min(s.set, 2)]}</T><Plates kg={s.kg} bar={l.bar} /></View>
      <View style={{ backgroundColor: look.panel }}><Sets move={s.move} style={v.sets} /><RestLine /></View><LogPad style={v.flat} />{low ? null : <Credit style={{ backgroundColor: look.panel, paddingTop: 0 }} />}
    </View>
  );
}
const v = StyleSheet.create({
  segs: { flexDirection: 'row', gap: 5, paddingHorizontal: 20, paddingVertical: 8 }, foot: { paddingHorizontal: 20, paddingTop: 6, paddingBottom: 6, gap: 8 }, go: { flexDirection: 'row', gap: 10 }, first: { paddingHorizontal: 24, paddingTop: 6, paddingBottom: 6, gap: 8, flexGrow: 1, justifyContent: 'space-between' }, big: { gap: 0 },
  stage: { position: 'absolute', left: 0, right: 0, top: 60, bottom: 104 }, page: { justifyContent: 'space-between', paddingHorizontal: 24, paddingTop: 6, paddingBottom: 6 }, low: { gap: 4 }, warm: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }, pill: { borderRadius: 16, paddingHorizontal: 12, paddingVertical: 5 },
  title: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 20 }, cue: { alignItems: 'center', gap: 6, paddingHorizontal: 20, paddingVertical: 10 }, sets: { paddingHorizontal: 20, paddingTop: 12 }, flat: { borderTopLeftRadius: 0, borderTopRightRadius: 0, paddingTop: 0 },
});
