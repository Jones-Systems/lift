// 3. The programme. The whole workout is one running order with clock times, like an evening's programme, and the current
// movement opens in its own line with its cue. Feature: the time you will be finished is always in view, and the workout
// can be trimmed to be done sooner.
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View, type ScrollView } from 'react-native';
import { Arrive, Body, LogBar, Mover, Sets, st, Txt, Undo, useFlow, useLook, useRest, waysOf } from './kit';
import { cueOf, logsOf, minutesLeft, minutesOf, moveOf, movesOf, planLine, planOf, timeText, type PlanId } from './model';
import { EndPage, StartBar } from './parts';

const MINUTE = 60_000;
export function V3() {
  const { s, act, room } = useFlow(), look = useLook(), rest = useRest(), page = useRef<ScrollView | null>(null), tops = useRef<Record<number, number>>({}), [now, setNow] = useState(() => Date.now());
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 20_000); return () => clearInterval(id); }, []);
  useEffect(() => { const y = tops.current[s.at.move]; if (y !== undefined && s.screen === 'work') page.current?.scrollTo({ y: Math.max(0, y - 8), animated: !room.still }); }, [s.at.move, s.screen, room.still]);
  if (s.screen === 'done' || s.screen === 'later') return <EndPage />;
  const work = s.screen === 'work', moves = movesOf(s), cue = cueOf(s), current = moveOf(s), end = timeText(new Date(now + minutesLeft(s) * MINUTE));
  let ahead = 0;
  const rows = moves.map((m, i) => { const at = ahead; if (i >= s.at.move) ahead += i === s.at.move ? m.minutes * (m.sets - s.at.set) / m.sets : m.minutes; return { m, i, time: i < s.at.move ? 'Done' : i === s.at.move && (work || s.screen === 'resume') ? 'Now' : timeText(new Date(now + at * MINUTE)) }; });
  return (
    <View style={[st.fill, { paddingTop: room.top + (room.low ? 4 : 14), paddingBottom: room.bottom }]}>
      <View style={[v.head, { paddingHorizontal: room.side }]}>
        <View style={st.fill}><Txt size={work ? 'heading' : 'title'} header>{planOf(s).name}</Txt></View>
        <Pressable testID="lq2-sooner" accessibilityRole="button" accessibilityLabel={`Finished at ${end}. Change how long it takes`} onPress={() => act({ type: 'choose', open: !s.choosing })} style={({ pressed }) => [v.end, { backgroundColor: look.tint, borderRadius: look.round }, pressed && st.pressed]}>
          <Txt size="small" soft>Finished by</Txt><Txt size="heading" face="serifStrong" color={look.deep}>{end}</Txt>
        </Pressable>
      </View>
      <Body refTo={page} style={{ paddingHorizontal: room.side, paddingBottom: 16 }}>
        {s.choosing ? (
          <View style={v.trim}>
            <Txt size="lead">When would you like to be finished?</Txt>
            {(work ? [...waysOf(s.plan).filter((w) => (w.id === 'short' || w.id === 'full') && s.at.move < 2), { id: 'now', label: 'Finish here', note: 'Every set you did is saved', act: { type: 'finish' as const } }] : waysOf(s.plan)).map((w) => (
              <Pressable key={w.id} testID={`lq2-way-${w.id}`} accessibilityRole="button" accessibilityLabel={`${w.label}. ${w.note}`} onPress={() => act(w.act)} style={({ pressed }) => [v.line, pressed && st.pressed]}>
                <Txt size="lead" face="serifStrong" color={look.deep} style={v.time}>{w.id === 'later' ? 'Later' : w.id === 'now' ? 'Now' : timeText(new Date(now + (work ? minutesLeft({ ...s, plan: w.id as PlanId }) : minutesOf(w.id as PlanId)) * MINUTE))}</Txt>
                <View style={st.fill}><Txt size="label" face="strong" color={look.deep}>{w.label}</Txt><Txt size="small" soft>{w.note}</Txt></View>
              </Pressable>
            ))}
          </View>
        ) : null}
        {s.screen === 'open' || !s.note?.startsWith('Set') ? <Undo small /> : null}
        {rows.map(({ m, i, time }) => {
          const open = i === s.at.move, logs = logsOf(s, m.id);
          if (!open) return (
            <View key={m.id} style={v.row} onLayout={({ nativeEvent }) => { tops.current[i] = nativeEvent.layout.y; }}>
              <Txt size="body" soft style={v.time}>{time}</Txt>
              <View style={st.fill}><Txt size="lead" soft={i < s.at.move}>{m.name}</Txt><Txt size="small" soft>{i < s.at.move ? `${logs.length} of ${m.sets} sets, ${logs.map((l) => l.reps).join(', ')} reps` : planLine(m)}</Txt></View>
            </View>);
          return (
            <View key={m.id} style={v.open} onLayout={({ nativeEvent }) => { tops.current[i] = nativeEvent.layout.y; }}>
              <View style={v.row}><Txt size="label" face="strong" color={look.deep} style={v.time}>{time}</Txt><View style={st.fill}><Txt size="heading" face="serifStrong" color={look.deep}>{m.name}</Txt><Txt size="small" soft>{rest ? `You have rested ${rest}` : planLine(m)}</Txt></View></View>
              <View style={v.cueRow}>
                <Arrive id={`${cue.id}${s.at.set}`} style={room.big ? st.fill : v.cueWords}><Txt testID="lq2-cue" size={room.low ? 'heading' : 'cue'} face="serifStrong">{cue.lead}</Txt><Txt size="small" soft style={v.under}>{cue.more}</Txt></Arrive>
                {room.big ? null : <Mover style={[v.picture, room.low && v.pictureLow]} camera={{ zoom: 1.3 }} />}
              </View>
              {work || s.screen === 'resume' ? <Sets style={v.sets} /> : null}
              {work && current.id === m.id && s.note?.startsWith('Set') ? <Undo small /> : null}
            </View>);
        })}
      </Body>
      <View style={{ paddingHorizontal: room.side }}>{work ? <LogBar /> : <StartBar />}</View>
    </View>
  );
}
const v = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 8 }, end: { minHeight: 60, justifyContent: 'center', alignItems: 'flex-end', paddingHorizontal: 14, paddingVertical: 6 }, trim: { gap: 4, paddingVertical: 10 }, line: { flexDirection: 'row', gap: 12, minHeight: 58, alignItems: 'center' },
  row: { flexDirection: 'row', gap: 12, paddingVertical: 4, alignItems: 'baseline' }, time: { width: 62 }, open: { paddingVertical: 4 }, cueRow: { flexDirection: 'row', alignItems: 'center', marginTop: 6 }, cueWords: { flex: 1.25 }, picture: { flex: 1, height: 190, marginRight: -18 }, pictureLow: { height: 140 }, sets: { marginTop: 12 }, under: { marginTop: 6 },
});
