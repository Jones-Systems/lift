// 4. Turning pages. The workout is a slim book: a contents page, then one sentence to a page, turned sideways, with the edge
// of the next page in view. Feature: keep a sentence that helped, and it is waiting on the first page next time.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Btn, LogBar, Mover, st, Txt, Undo, useFlow, useLook, useRest } from './kit';
import { allCues, cueFor, cueOf, logsOf, movesOf, planLine } from './model';
import { EndPage, StartBar, Stop, useOpening, Ways } from './parts';

/** Room for the edge of the next page, and what lies before each page. */
const EDGE = 38, BEFORE = 16;
export function V4() {
  const { s, act, room } = useFlow(), look = useLook(), rest = useRest(), opening = useOpening(), pager = useRef<ScrollView | null>(null), [seen, setSeen] = useState(0);
  const pages = useMemo(() => movesOf(s).flatMap((m, move) => Array.from({ length: m.sets }, (_, set) => ({ m, move, set }))), [s.plan]); // eslint-disable-line react-hooks/exhaustive-deps
  const work = s.screen === 'work', here = pages.findIndex((p) => p.move === s.at.move && p.set === s.at.set) + 1, wide = room.w - EDGE, target = work ? here : 0;
  const last = useRef(target);
  useEffect(() => { const turned = last.current !== target; last.current = target; pager.current?.scrollTo({ x: target * wide, animated: turned && !room.still }); setSeen(target); }, [target, wide, room.still]);
  if (s.screen === 'done' || s.screen === 'later') return <EndPage />;
  const kept = allCues().filter((c) => s.kept.includes(c.id)), sheet = [v.sheet, { backgroundColor: '#FFFEFA', borderRadius: 18 }], turnTo = (page: number) => pager.current?.scrollTo({ x: page * wide, animated: !room.still });
  return (
    <View style={[st.fill, { backgroundColor: look.tint, paddingTop: room.top + (room.low ? 0 : 8), paddingBottom: room.bottom }]}>
      <ScrollView ref={pager} testID="lq2-pages" horizontal pagingEnabled showsHorizontalScrollIndicator={false} style={st.fill} scrollEventThrottle={32} scrollEnabled={!s.choosing}
        onScroll={({ nativeEvent }) => setSeen(Math.round(nativeEvent.contentOffset.x / wide))}>
        <View style={[v.page, { width: wide }]}>
          <ScrollView style={sheet} contentContainerStyle={[st.grow, v.inside]} showsVerticalScrollIndicator={false}>
            <Txt size="small" soft>{s.choosing ? 'Another way for today' : opening.time}</Txt>
            <Txt size={room.low ? 'title' : 'display'} header style={v.near}>{s.choosing ? 'What would suit you?' : opening.title}</Txt>
            {s.screen === 'resume' ? <Txt size="lead" soft style={v.near}>{opening.line}</Txt> : null}
            <Undo small />
            {s.choosing ? <Ways style={v.near} /> : (
              <View style={[v.contents, room.low && v.contentsLow]}>
                {movesOf(s).map((m, i) => { const page = pages.findIndex((p) => p.move === i) + 1; return (
                  <Pressable key={m.id} accessibilityRole="button" accessibilityLabel={`${m.name}, ${planLine(m)}. Read page ${page}`} onPress={() => turnTo(page)} style={({ pressed }) => [v.entry, pressed && st.pressed]}>
                    <View style={st.fill}><Txt size="heading">{m.name}</Txt><Txt size="small" soft>{planLine(m)}</Txt></View>
                    <Txt size="lead" soft>{String(page)}</Txt>
                  </Pressable>); })}
              </View>
            )}
            {kept.length && !s.choosing ? <View style={v.kept}><Txt size="small" face="strong" soft>You kept this last time</Txt>{kept.slice(0, 1).map((c) => <Txt key={c.id} size="lead" face="italic" color={look.deep}>{c.lead}</Txt>)}</View> : null}
          </ScrollView>
        </View>
        {pages.map(({ m, move, set }, i) => {
          const page = i + 1, now = page === here && work, cue = now ? cueOf(s) : cueFor(m, set), log = logsOf(s, m.id).find((l) => l.set === set), near = Math.abs(seen - page) < 1, keeps = s.kept.includes(cue.id);
          return (
            <View key={`${m.id}${set}`} style={[v.page, { width: wide }]}>
              <ScrollView style={sheet} contentContainerStyle={[st.grow, v.inside]} showsVerticalScrollIndicator={false}>
                <Txt size="small" soft>{`${m.name}, set ${set + 1} of ${m.sets}`}</Txt>
                <Txt testID={now ? 'lq2-cue' : undefined} size={room.low ? 'title' : 'display'} style={v.sentence}>{cue.lead}</Txt>
                <Txt size="body" soft style={v.near}>{set === 0 && !room.low ? `${m.setup} ${cue.more}` : set === 0 ? m.setup : cue.more}</Txt>
                <View style={v.picture}>{near && !room.big ? <Mover move={m.id} at={cue.at} quiet={!now} camera={{ zoom: 1.18 }} style={v.bleed} /> : null}</View>
                <View style={v.foot}>
                  <Pressable testID={now ? 'lq2-keep' : undefined} accessibilityRole="button" accessibilityState={{ selected: keeps }} accessibilityLabel={keeps ? 'Kept for next time. Let it go' : 'Keep this sentence for next time'} onPress={() => act({ type: 'keep', cue: cue.id })} style={({ pressed }) => [v.keep, pressed && st.pressed]}>
                    <View style={[v.ribbon, { backgroundColor: keeps ? look.deep : look.tint }]} /><Txt size="small" face="strong" color={look.deep}>{keeps ? 'Kept for next time' : 'Keep this sentence'}</Txt>
                  </Pressable>
                  <Txt size="small" soft>{log ? `${log.reps} reps done` : String(page)}</Txt>
                </View>
              </ScrollView>
            </View>
          );
        })}
      </ScrollView>
      <View style={{ paddingHorizontal: BEFORE }}>
        {work ? (
          <>
            <View style={v.under}>{seen !== here ? <Btn testID="lq2-return" kind="plain" label={`Return to set ${s.at.set + 1} of the ${movesOf(s)[s.at.move].name.toLowerCase()}`} onPress={() => turnTo(here)} /> : s.note ? <Undo small style={v.note} /> : <View style={v.foot}><Txt size="small" soft style={st.fill}>{rest ? `Rested ${rest}` : 'Turn the page to read ahead.'}</Txt><Stop /></View>}</View>
            <LogBar />
          </>
        ) : <StartBar style={v.start} begin={s.screen === 'open' ? 'Begin on page 1' : undefined} />}
      </View>
    </View>
  );
}
const v = StyleSheet.create({
  page: { paddingLeft: BEFORE, paddingTop: 6, paddingBottom: 14 }, sheet: { flex: 1, boxShadow: '0 2px 14px rgba(25, 61, 56, 0.10)' }, inside: { paddingHorizontal: 24, paddingTop: 22, paddingBottom: 8 }, near: { marginTop: 8 }, sentence: { marginTop: 10 },
  contents: { flex: 1, justifyContent: 'space-evenly', paddingVertical: 12 }, contentsLow: { justifyContent: 'flex-start', paddingVertical: 2 }, entry: { flexDirection: 'row', alignItems: 'center', minHeight: 60, gap: 12 }, kept: { gap: 2, paddingBottom: 14 },
  picture: { flex: 1, minHeight: 130 }, bleed: { position: 'absolute', top: 0, bottom: 0, left: -20, right: -20 }, foot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 48 },
  keep: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48 }, ribbon: { width: 9, height: 22, borderBottomRightRadius: 5 }, under: { minHeight: 48, justifyContent: 'center' }, note: { justifyContent: 'center' }, start: { paddingTop: 2 },
});
