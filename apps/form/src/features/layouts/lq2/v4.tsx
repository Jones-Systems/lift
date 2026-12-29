// 4. Turning pages. The workout is a slim book: one sentence to a page, turned sideways, with the edge of the next page in
// view. Feature: keep a sentence that helped, and it is waiting on the title page next time.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Btn, LogBar, Mover, st, Txt, Undo, useFlow, useLook, useRest } from './kit';
import { allCues, cueFor, cueOf, logsOf, movesOf, setText } from './model';
import { EndPage, StartBar, useOpening, Ways } from './parts';

const EDGE = 38;
export function V4() {
  const { s, act, room } = useFlow(), look = useLook(), rest = useRest(), opening = useOpening(), pager = useRef<ScrollView | null>(null), [seen, setSeen] = useState(0);
  const pages = useMemo(() => movesOf(s).flatMap((m, move) => Array.from({ length: m.sets }, (_, set) => ({ m, move, set }))), [s.plan]); // eslint-disable-line react-hooks/exhaustive-deps
  const work = s.screen === 'work', here = pages.findIndex((p) => p.move === s.at.move && p.set === s.at.set) + 1, wide = room.w - EDGE, target = work ? here : 0;
  const began = useRef(target);
  useEffect(() => { const turned = began.current !== target; began.current = target; pager.current?.scrollTo({ x: target * wide, animated: turned && !room.still }); setSeen(target); }, [target, wide, room.still]);
  if (s.screen === 'done' || s.screen === 'later') return <EndPage />;
  const kept = allCues().filter((c) => s.kept.includes(c.id));
  return (
    <View style={[st.fill, { paddingTop: room.top + (room.low ? 4 : 14), paddingBottom: room.bottom }]}>
      <ScrollView ref={pager} testID="lq2-pages" horizontal pagingEnabled showsHorizontalScrollIndicator={false} style={st.fill} scrollEventThrottle={32} scrollEnabled={!s.choosing}
        onScroll={({ nativeEvent }) => setSeen(Math.round(nativeEvent.contentOffset.x / wide))}>
        <ScrollView style={{ width: wide }} contentContainerStyle={[st.grow, v.page, { paddingLeft: room.side }]} showsVerticalScrollIndicator={false}>
          {s.choosing ? <><Txt size="title" header>What would suit you today?</Txt><Ways style={v.space} /></> : (
            <View style={v.cover}>
              <Txt size="body" soft>{opening.time}</Txt>
              <Txt size="display" header style={v.space}>{opening.title}</Txt>
              <Txt size="lead" soft style={v.space}>{opening.line}</Txt>
              {kept.length ? <View style={v.kept}><Txt size="small" face="strong" soft>You kept this for today</Txt>{kept.slice(0, 2).map((c) => <Txt key={c.id} size="heading" face="italic" color={look.deep}>{c.lead}</Txt>)}</View> : null}
              <Undo small style={v.space} />
            </View>
          )}
        </ScrollView>
        {pages.map(({ m, move, set }, i) => {
          const page = i + 1, now = page === here && work, cue = now ? cueOf(s) : cueFor(m, set), log = logsOf(s, m.id).find((l) => l.set === set), near = Math.abs(seen - page) < 1, keeps = s.kept.includes(cue.id);
          return (
            <ScrollView key={`${m.id}${set}`} style={{ width: wide }} contentContainerStyle={[st.grow, v.page, { paddingLeft: room.side }]} showsVerticalScrollIndicator={false}>
              <Txt size="small" soft>{`${m.name}, set ${set + 1} of ${m.sets}${now && rest ? `. Rested ${rest}` : ''}`}</Txt>
              <Txt testID={now ? 'lq2-cue' : undefined} size={room.low ? 'title' : 'display'} style={v.sentence}>{cue.lead}</Txt>
              <Txt size="body" soft style={v.space}>{set === 0 ? m.setup : cue.more}</Txt>
              <View style={v.picture}>{near && !room.big ? <Mover move={m.id} at={cue.at} quiet={!now} style={StyleSheet.absoluteFill} /> : null}</View>
              <View style={v.foot}>
                <Pressable testID={now ? 'lq2-keep' : undefined} accessibilityRole="button" accessibilityState={{ selected: keeps }} accessibilityLabel={keeps ? 'Kept for next time. Let it go' : 'Keep this sentence for next time'} onPress={() => act({ type: 'keep', cue: cue.id })} style={({ pressed }) => [v.keep, pressed && st.pressed]}>
                  <View style={[v.ribbon, { backgroundColor: keeps ? look.deep : look.tint }]} /><Txt size="small" face="strong" color={look.deep}>{keeps ? 'Kept for next time' : 'Keep this sentence'}</Txt>
                </Pressable>
                <Txt size="small" soft>{log ? `Done: ${log.reps}` : move === s.at.move && set === s.at.set ? '' : 'Later'}</Txt>
              </View>
              {log ? <Txt size="small" soft>{`You did ${setText(m, log.reps, log.load)}.`}</Txt> : null}
            </ScrollView>
          );
        })}
      </ScrollView>
      <View style={{ paddingHorizontal: room.side }}>
        {work ? (
          <>
            <View style={v.under}>{seen !== here ? <Btn testID="lq2-return" kind="plain" label={`Return to page ${here}`} onPress={() => pager.current?.scrollTo({ x: here * wide, animated: !room.still })} /> : s.note ? <Undo small /> : <Txt size="small" soft style={v.folio}>{`Page ${here} of ${pages.length}`}</Txt>}</View>
            <LogBar />
          </>
        ) : <StartBar begin={s.screen === 'open' ? 'Turn to the first page' : undefined} />}
      </View>
    </View>
  );
}
const v = StyleSheet.create({
  page: { paddingRight: 14 }, cover: { flex: 1, justifyContent: 'center', paddingBottom: 30 }, space: { marginTop: 12 }, kept: { marginTop: 34, gap: 6 }, sentence: { marginTop: 14 }, picture: { flex: 1, minHeight: 150 }, foot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 48 },
  keep: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48 }, ribbon: { width: 10, height: 22, borderBottomLeftRadius: 1, borderBottomRightRadius: 5 }, under: { minHeight: 50, justifyContent: 'center' }, folio: { textAlign: 'center' },
});
