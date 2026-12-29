// 4. Line by line. The whole workout reads as one text. The line for this set stands large, the one before keeps what was
// done beside it, and the one to come waits below; logging moves the text up by a line. Feature: keep a line that helped,
// and it carries a mark on the opening page next time.
import { useEffect, useRef, type ReactNode } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { LogBar, Mover, st, Txt, Undo, Upper, useFlow, useLook, useRest } from './kit';
import { cueFor, cueOf, moveOf, movesOf } from './model';
import { EndPage, StartBar, Stop, useOpening, Ways } from './parts';

/** The text moves up by about one line when the set changes, and stands still again. */
function Text({ id, children, style }: { id: string; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { room } = useFlow(), v = useRef(new Animated.Value(1)).current, first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return undefined; }
    if (room.still) { v.setValue(1); return undefined; }
    v.setValue(0); const run = Animated.timing(v, { toValue: 1, duration: 640, easing: Easing.out(Easing.cubic), useNativeDriver: false }); run.start(); return () => run.stop();
  }, [id, room.still, v]);
  return <Animated.View style={[style, { opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0.35, 1] }), transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [96, 0] }) }] }]}>{children}</Animated.View>;
}

export function V4() {
  const { s, act, room } = useFlow(), look = useLook(), rest = useRest(), opening = useOpening();
  if (s.screen === 'done' || s.screen === 'later') return <EndPage />;
  const pad = { paddingTop: room.top + (room.low ? 2 : 14), paddingBottom: room.bottom, paddingHorizontal: room.side }, m = moveOf(s), cue = cueOf(s), kept = s.kept.includes(cue.id);
  if (s.screen !== 'work') {
    // The lines still to come, movement by movement. The next one to do is dark; the page fades out where the button stands.
    const from = movesOf(s).slice(s.at.move);
    return (
      <View style={[st.fill, pad]}>
        <Upper>
          <Txt size="small" soft>{opening.time}</Txt>
          <Txt size={room.low ? 'title' : 'display'} header>{opening.title}</Txt>
          <Txt size="body" soft style={v.near}>{opening.line}</Txt>
          <Undo small />
          {s.choosing ? <Ways style={v.ways} /> : (
            <View style={[v.poem, room.big && v.poemBig]}>
              {from.map((one, i) => (
                <View key={one.id} style={v.verse}>
                  <Txt size="small" face="strong" soft>{one.name}</Txt>
                  {Array.from({ length: one.sets }, (_, set) => {
                    const c = cueFor(one, set), next = i === 0 && set === s.at.set, done = i === 0 && set < s.at.set, mark = s.kept.includes(c.id);
                    return <View key={set} style={v.keptRow}>{mark ? <View style={[v.mark, { backgroundColor: look.deep }]} /> : null}<View style={st.shrink}><Txt size={room.low ? 'lead' : 'heading'} face={next ? 'serifStrong' : 'serif'} color={mark && !next ? look.deep : undefined} soft={!next}>{c.lead}</Txt>{done ? <Txt size="small" soft>Done</Txt> : mark ? <Txt size="small" soft>You kept this last time</Txt> : null}</View></View>;
                  })}
                </View>
              ))}
            </View>
          )}
        </Upper>
        <View style={[v.edge, { backgroundColor: look.room, boxShadow: `0 -14px 22px 14px ${look.room}` }]}><StartBar begin={s.screen === 'open' ? 'Begin' : undefined} /></View>
      </View>
    );
  }
  const last = s.logs[s.logs.length - 1], before = last ? movesOf(s).flatMap((one) => one.cues).find((c) => c.id === last.cue) : undefined;
  const place = `Set ${s.at.set + 1} of ${m.sets}`, more = s.at.set + 1 < m.sets, then = more ? undefined : movesOf(s)[s.at.move + 1], coming = more ? cueFor(m, s.at.set + 1) : then ? cueFor(then, 0) : undefined;
  return (
    <View style={[st.fill, pad]}>
      <View style={v.top}><View style={st.fill}><Txt size="lead" face="serifStrong" header>{m.name}</Txt>{room.big ? <Txt size="small" soft>{place}</Txt> : null}</View>{room.big ? null : <Txt size="small" soft>{place}</Txt>}<Stop /></View>
      <View style={v.clip}>
        <Upper>
          <Text id={`${s.logs.length}`} style={st.fill}>
            {before ? <View style={v.before}><Txt size="lead" soft>{room.low && !room.big ? before.short : before.lead}</Txt>{s.note ? <Undo small /> : <Txt size="small" soft>{`${last.reps} reps done`}</Txt>}</View> : <View style={v.air} />}
            <Txt testID="lq2-cue" size={room.low ? 'title' : 'display'}>{cue.lead}</Txt>
            {room.low ? null : <Txt size="body" soft style={v.near}>{s.at.set === 0 ? m.setup : cue.more}</Txt>}
            <View style={v.foot}>
              <Pressable testID="lq2-keep" accessibilityRole="button" accessibilityState={{ selected: kept }} accessibilityLabel={kept ? 'Kept for next time. Let it go' : 'Keep this line for next time'} onPress={() => act({ type: 'keep', cue: cue.id })} style={({ pressed }) => [v.keep, pressed && st.pressed]}>
                <View style={[v.ribbon, { backgroundColor: kept ? look.deep : look.tint }]} /><Txt size="small" face="strong" color={look.deep}>{kept ? 'Kept for next time' : 'Keep this line'}</Txt>
              </Pressable>
              {rest ? <Txt size="small" soft>{`Rested ${rest}`}</Txt> : null}
            </View>
            {room.big ? null : <Mover camera={BIG} style={v.picture} />}
            {coming ? <View style={v.coming}>{then ? <Txt size="small" face="strong" soft>{then.name}</Txt> : null}<Txt size={room.low ? 'lead' : 'heading'} soft>{room.low && !room.big ? coming.short : coming.lead}</Txt></View> : <View style={v.coming}><Txt size="lead" soft>This is the last line.</Txt></View>}
          </Text>
        </Upper>
      </View>
      <LogBar />
    </View>
  );
}
const BIG = { zoom: 1.2 };
const v = StyleSheet.create({
  near: { marginTop: 6 }, ways: { marginTop: 24, flex: 1 }, poem: { flex: 1, flexBasis: 0, overflow: 'hidden', gap: 16, marginTop: 22 }, poemBig: { flexBasis: 'auto', overflow: 'visible' }, verse: { gap: 6 }, keptRow: { flexDirection: 'row', gap: 10 }, mark: { width: 6, borderRadius: 3, marginVertical: 5 }, edge: { zIndex: 1 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48, zIndex: 1 }, clip: { flex: 1, overflow: 'hidden', marginBottom: 10 }, before: { paddingBottom: 12 }, air: { height: 12 }, foot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 48 },
  keep: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48 }, ribbon: { width: 9, height: 22, borderBottomRightRadius: 5 }, picture: { flex: 1, minHeight: 90, marginHorizontal: -20 }, coming: { paddingTop: 8 },
});
