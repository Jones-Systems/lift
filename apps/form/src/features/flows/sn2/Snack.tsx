// The snack itself: one deep tone, the person, one move a minute. The same two buttons stay in the same place throughout;
// only their words change when it is paused.
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, StyleSheet, View } from 'react-native';
import { selectionHaptic } from '../../shared/ui';
import { c, size } from './look';
import { keepNow, minutesOf, MOVES, READY_SECONDS, slotAt, WORK_SECONDS, type Action, type State } from './model';
import { Person } from './Person';
import { Button, T, useRoomy } from './ui';

const TICK_MS = 200;
const time = (left: number) => { const n = Math.ceil(left); return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`; };

export function Snack({ s, act, still, top, bottom }: { s: State; act: (a: Action) => void; still: boolean; top: number; bottom: number }) {
  const x = s.session, slot = x ? slotAt(s, x.key) : undefined, [again, setAgain] = useState(0), [live, setLive] = useState(false), [words, setWords] = useState({ top: 0, foot: 0 });
  const roomy = useRoomy(), running = !!x && !x.paused, last = useRef(0), onLive = useCallback((is: boolean) => setLive(is), []);
  useEffect(() => {
    if (!running) return undefined;
    last.current = Date.now();
    const timer = setInterval(() => { const now = Date.now(); act({ type: 'tick', seconds: (now - last.current) / 1000 }); last.current = now; }, TICK_MS);
    return () => clearInterval(timer);
  }, [running, act]);
  // A light tap on the phone when a minute starts or ends, for anyone not looking at it.
  const beat = x ? `${x.index}-${x.phase}` : '', felt = useRef(beat); useEffect(() => { if (beat && beat !== felt.current) selectionHaptic(); felt.current = beat; }, [beat]);
  // A call, a locked phone, another app: the minute waits.
  useEffect(() => { const sub = AppState.addEventListener('change', (state) => { if (state !== 'active') act({ type: 'pause' }); }); return () => sub.remove(); }, [act]);
  if (!x || !slot) return null;
  const move = MOVES[slot.moves[x.index]], total = minutesOf(slot), ready = x.phase === 'ready', keep = keepNow(x);
  return (
    <View testID="sn2-snack" style={st.page}>
      <Person move={move.id} light={x.paused ? 'rest' : x.phase} top={words.top} bottom={words.foot} again={again} reduceMotion={still} onLive={onLive} label={`A person showing the ${move.name.toLowerCase()}`} />
      <View pointerEvents="box-none" style={[st.head, { paddingTop: top + 4 }]} onLayout={(e) => { const high = e.nativeEvent.layout.height; setWords((w) => ({ ...w, top: high })); }}>
        <View style={st.bar}>
          <Button look="textDeep" label={roomy ? 'Back to my day' : 'My day'} testID="sn2-leave" onPress={() => act({ type: 'leave' })} />
          {live ? <Button look="textDeep" label="See it again" testID="sn2-again" onPress={() => setAgain((n) => n + 1)} /> : null}
        </View>
        <View style={st.blocks} accessibilityRole="progressbar" accessibilityLabel={`Minute ${x.index + 1} of ${total}`}>
          {slot.moves.map((_, i) => { const part = i < x.finished ? 1 : i === x.index && !ready ? 1 - x.left / WORK_SECONDS : 0; return <View key={i} style={st.block}><View style={[st.filled, { width: `${part * 100}%` }]} /></View>; })}
        </View>
      </View>
      <View style={st.fill} pointerEvents="none" />
      <View style={[st.foot, { paddingBottom: bottom + 10 }]} onLayout={(e) => { const high = e.nativeEvent.layout.height; setWords((w) => ({ ...w, foot: high })); }}>
        <T kind="small" color={c.onDeepSoft}>{x.paused ? `Paused in minute ${x.index + 1} of ${total}` : ready ? (x.index ? 'Next' : 'First') : `Minute ${x.index + 1} of ${total}`}</T>
        <View style={st.title}>
          <T kind="title" color={c.onDeep} accessibilityRole="header" accessibilityLiveRegion="polite" testID="sn2-move-name" style={st.shrink}>{move.name}</T>
          <T kind="timer" color={ready ? c.onDeepSoft : c.onDeep} testID="sn2-time" accessibilityLabel={ready ? `Starts in ${Math.ceil(Math.min(READY_SECONDS, x.left))} seconds` : `${Math.ceil(x.left)} seconds left`}>{time(x.left)}</T>
        </View>
        <T kind="strong" color={c.onDeep}>{ready ? move.ready : `${move.dose}, then rest until time’s up`}</T>
        <View style={st.cue}>{(ready ? [`${move.dose}. ${move.load}.`] : roomy ? move.cues : move.cues.slice(0, 1)).map((cue) => <T key={cue} color={c.onDeepSoft}>{cue}</T>)}</View>
        <View style={st.actions}>
          <Button look="outlineDeep" grow label={x.paused ? (keep ? `Stop, keep ${keep}` : 'Stop here') : 'Pause'} testID={x.paused ? 'sn2-stop' : 'sn2-pause'} onPress={() => act({ type: x.paused ? 'stop' : 'pause' })} />
          <Button look="light" grow label={x.paused ? 'Carry on' : ready ? 'Start now' : x.index + 1 < total ? 'Done, next' : 'Done'} testID="sn2-next" onPress={() => act({ type: x.paused ? 'resume' : 'next' })} />
        </View>
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  page: { flex: 1, backgroundColor: c.ink }, fill: { flex: 1 }, shrink: { flexShrink: 1 },
  head: { paddingHorizontal: size.gutter, gap: 6 }, bar: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', marginHorizontal: -8 }, blocks: { flexDirection: 'row', gap: 6 }, block: { flex: 1, height: 10, borderRadius: 3, backgroundColor: c.deepLine, overflow: 'hidden' }, filled: { height: 10, backgroundColor: c.onDeep },
  foot: { paddingHorizontal: size.gutter }, title: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 12, marginBottom: 6 }, cue: { marginTop: 2, minHeight: 48 }, actions: { flexDirection: 'row', gap: 12, marginTop: 14 },
});
