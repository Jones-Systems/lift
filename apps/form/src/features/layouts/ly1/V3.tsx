// 3. One thing at a time, from across the room. The phone leans on something; each step fills the screen with one close picture
// or one number and two large answers. Added: hands-free, which gets you ready, counts, and moves on by itself.
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, ScrollView, StyleSheet, View } from 'react-native';
import { compare, Dose, PlaceRow } from './blocks';
import { Body, Btn, Icon, IconBtn, k_, leanOf, Levels, Plumb, Press, Rise, SeeLink, T, Undo, unitOf, useCounter, useFlow, useLook } from './kit';
import { againOn, COMMON, COUNT_IDS, COUNTS, countsDone, doseWords, extraMinutes, findingOf, LAST, inline, LOOKS, lookOf, looksDone, MOVES, MUSCLES, nextCount, nextLook, other, placeWords, sideWord, SIDES, spares, type LookId } from './model';
import type { Shot } from './person/types';

/** Each question comes with its own close view of the place it asks about. */
const CLOSE: Record<LookId, Shot> = { head: { yaw: Math.PI / 2, at: 1.44, zoom: 2.4 }, shoulders: { yaw: 0, at: 1.34, zoom: 2.05 }, hips: { yaw: 0, at: 1.0, zoom: 2.2 }, knees: { yaw: 0, at: 0.48, zoom: 2.2 }, feet: { yaw: 0.25, at: 0.16, zoom: 2.9 } };
const READY = 3;

export function V3() {
  const f = useFlow(), { s, act, small, calm, tall } = f, c = useLook(), counter = useCounter(), [free, setFree] = useState(false), [ready, setReady] = useState<number | null>(null), [at, setAt] = useState(0), [why, setWhy] = useState(false);
  const look = nextLook(s), next = nextCount(s), finding = findingOf(s), total = LOOKS.length + 4, did = looksDone(s) + countsDone(s), go = useRef(counter); go.current = counter;
  // Hands-free gets someone into place first: three seconds, then it counts.
  useEffect(() => { if (ready === null || !next) return undefined; if (ready === 0) { setReady(null); go.current.begin(next.id, next.side); return undefined; } const t = setTimeout(() => setReady(ready - 1), 1000); return () => clearTimeout(t); }, [ready, next]);
  const was = useRef(countsDone(s));
  useEffect(() => { const n = countsDone(s); if (free && n > was.current && nextCount(s)) setReady(READY); was.current = n; }, [s, free]);
  const last = counter.running ? s.before[counter.running.id][counter.running.side] ?? 1 : 1, fill = useRef(new Animated.Value(0)).current;
  const share = counter.running ? Math.min(1, counter.n / Math.max(1, last * 1.35)) : 0;
  useEffect(() => { Animated.timing(fill, { toValue: share, duration: calm ? 0 : share ? 900 : 300, easing: Easing.linear, useNativeDriver: false }).start(); }, [share, calm, fill]);
  const back = () => { counter.cancel(); setReady(null); if (s.step === 'moves' && at > 0) return setAt(at - 1); if (s.step !== 'look' && s.step !== 'count') return act({ type: 'step', to: s.step === 'done' ? 'place' : s.step === 'place' ? 'moves' : s.step === 'moves' ? 'noticed' : 'look' }); return undoLast(); };
  const undoLast = () => { const c2 = [...COUNT_IDS].reverse().flatMap((id) => [...SIDES].map((side) => ({ id, side }))).find(({ id, side }) => s.counts[id][side] !== null); if (c2) act({ type: 'count', ...c2, n: null }); else { const l = [...LOOKS].reverse().find((x) => s.looks[x.id] !== null); if (l) act({ type: 'look', id: l.id, answer: null }); } };
  const early = s.step === 'look' || s.step === 'count', stage = early && look ? 'look' : early && (next || counter.running) ? 'count' : s.step === 'look' || s.step === 'count' ? 'noticed' : s.step, move = MOVES[s.moves[Math.min(at, s.moves.length - 1)]];
  const top = (
    <View style={p.top}>
      <IconBtn icon="chevron-left" label="Back one step" onPress={back} bg="transparent" testID="ly1-back" style={{ opacity: did || !early ? 1 : 0.3 }} />
      <View accessible accessibilityLabel={`Step ${did + 1} of ${total}`} style={p.steps}>{Array.from({ length: total }, (_, i) => <View key={i} style={[p.step, { backgroundColor: i < did ? c.main : c.line }]} />)}</View>
      <IconBtn icon="info" label="When to see someone" onPress={f.see} bg="transparent" testID="ly1-see" />
    </View>
  );
  if (stage === 'look' && look) {
    const q = lookOf(look), main = q.options.filter(([a]) => a !== 'skip');
    return (
      <View style={[k_.fill, { paddingTop: f.top }]}>{top}
        <View style={k_.fill}>
          <Body style={k_.fill} pose="stand" mirror fade lean={leanOf(s)} shots={[CLOSE[look]]} label={`A close view of the ${q.name.toLowerCase()}`}>{([b], box) => q.view === 'side' ? <Plumb p={b} box={box} /> : look === 'feet' ? null : <Levels p={b} box={box} at={[look === 'shoulders' ? 'shoulder' : look === 'hips' ? 'hip' : 'knee']} />}</Body>
        </View>
        <View style={[p.foot, { paddingBottom: f.bottom }]}>
          <Rise k={look} from={6}><T size={small ? 24 : 28} w={2}>{q.ask}</T><T color={c.soft}>{q.how}</T></Rise>
          <View style={main.length > 2 ? p.across : k_.gap8}>{main.map(([a, label]) => <Btn key={a} kind="quiet" small={small && main.length > 2} label={label} onPress={() => act({ type: 'look', id: look, answer: a })} testID={`ly1-answer-${a}`} style={[p.tall, main.length > 2 && p.third, { backgroundColor: c.panel }]} />)}</View>
          <View style={k_.between}><Btn kind="bare" label="Can’t tell" onPress={() => act({ type: 'look', id: look, answer: 'skip' })} testID="ly1-answer-skip" /><Undo at="look" /></View>
        </View>
      </View>
    );
  }
  if (stage === 'count' && (next || counter.running)) {
    const now = counter.running ?? next!, n = counter.running ? counter.n : ready ?? 0, k = COUNTS[now.id], done = s.counts[now.id][other(now.side)];
    return (
      <View style={[k_.fill, { backgroundColor: c.bg }]}>
        <Animated.View style={[p.rising, { backgroundColor: c.tint, height: fill.interpolate({ inputRange: [0, 1], outputRange: [0, tall] }) }]} />
        {counter.running ? <View style={[p.mark, { bottom: tall / 1.35, borderColor: c.main }]}><T size={16} w={1} color={c.main} style={{ backgroundColor: c.bg }}>{` ${LAST}: ${last} ${unitOf(now.id, last)} `}</T></View> : null}
        <View style={[k_.fill, { paddingTop: f.top }]}>{top}
          <Press onPress={counter.running ? counter.stop : () => (free ? setReady(READY) : counter.begin(now.id, now.side))} label={counter.running ? `Stop at ${n}` : `Start ${sideWord(now.side).toLowerCase()}`} testID={counter.running ? 'ly1-stop' : 'ly1-start'} style={p.field} down={k_.fill}>
            <T size={28} most={1.2} w={2} centre>{ready !== null ? 'Get into place' : `${sideWord(now.side)} leg`}</T>
            {counter.running || ready !== null ? <T size={small ? 150 : 200} num centre most={1} color={ready !== null ? c.soft : c.ink} accessibilityLiveRegion="polite">{n}</T>
              : <View style={{ height: f.big ? 250 : small ? 210 : 330, alignSelf: 'stretch' }}><Body style={k_.fill} pose={now.id === 'stand' ? 'hipstand' : 'heel'} play mirror={now.side === 'L'} side="L" lit={[now.id === 'stand' ? 'hip' : 'calf']} shots={[{ yaw: now.id === 'stand' ? 0.2 : 1.3 }]} label={k.name} /></View>}
            <T size={20} centre color={c.soft}>{counter.running ? 'Tap anywhere to stop' : ready !== null ? 'Counting starts by itself' : k.name}</T>
            {!counter.running && ready === null ? <T centre color={c.soft} most={1.6}>{k.how}</T> : null}
          </Press>
          <View style={[p.foot, { paddingBottom: f.bottom }]}>
            {counter.running || ready !== null ? <Btn kind="quiet" label="Start this one over" onPress={() => { counter.cancel(); setReady(null); }} style={{ backgroundColor: c.panel }} testID="ly1-over" /> : (
              <>
                <Press onPress={() => setFree(!free)} accessibilityRole="switch" accessibilityState={{ checked: free }} label="Hands-free" testID="ly1-free" style={[p.free, { backgroundColor: c.panel }]}><Icon name="volume-2" size={22} color={c.main} /><View style={k_.fill}><T w={1}>Hands-free</T>{f.big ? null : <T size={16} color={c.soft}>Counts you in and moves on by itself</T>}</View><View style={[p.track, { backgroundColor: free ? c.main : c.line }, free && p.trackOn]}><View style={p.knob} /></View></Press>
                <View style={k_.row8}><Btn label={`Start ${sideWord(now.side).toLowerCase()}`} onPress={() => (free ? setReady(READY) : counter.begin(now.id, now.side))} style={k_.fill} testID="ly1-begin" /><Btn kind="quiet" label="Sample" a11y="Use sample counts" onPress={() => act({ type: 'fill' })} testID="ly1-fill" /></View>
              </>
            )}
            {done !== null ? <T size={16} color={c.soft} centre>{`${sideWord(other(now.side))}: ${done} ${unitOf(now.id, done)}`}</T> : null}
          </View>
        </View>
      </View>
    );
  }
  if (stage === 'noticed' || stage === 'why') {
    const two = s.round === 2 ? compare(s) : null, u = unitOf(finding.count, 2);
    return (
      <View style={[k_.fill, { paddingTop: f.top }]}>{top}
        <ScrollView contentContainerStyle={p.scroll}>
          <Rise style={p.big}><T size={small ? 104 : 150} num most={1}>{two ? two.now : finding.gap}</T><T size={24} w={2} color={c.soft}>{two ? `${u === 's' ? 'seconds' : u} apart. It was ${two.was}` : finding.gap ? `${u === 's' ? 'seconds' : u} between left and right` : 'nothing stood out'}</T></Rise>
          <T size={28} w={2}>{two ? `Right went from ${two.from} to ${two.to}` : finding.title}</T>
          {why ? <Rise style={k_.gap12}><T size={18}>{finding.why}</T><T color={c.soft}>{COMMON}</T></Rise> : null}
        </ScrollView>
        <View style={[p.foot, { paddingBottom: f.bottom }]}>{why ? null : <Btn kind="quiet" label="Why?" onPress={() => setWhy(true)} testID="ly1-why" style={[p.tall, { backgroundColor: c.panel }]} />}<Btn label={s.added ? 'Back to my plan' : 'Show me the first exercise'} onPress={() => { setAt(0); act({ type: 'step', to: s.added ? 'done' : 'moves' }); }} style={p.tall} testID="ly1-next" /></View>
      </View>
    );
  }
  if (stage === 'moves') {
    const spare = spares(s)[0], end = at >= s.moves.length - 1;
    return (
      <View style={[k_.fill, { paddingTop: f.top }]}>{top}
        <View style={k_.fill}><Body style={k_.fill} pose={move.id} play lit={[move.muscle]} mirror shots={[{ yaw: move.id === 'chin' ? 1.35 : move.id === 'hipstand' ? 0.35 : Math.PI * 0.8, ...(move.id === 'chin' ? { at: 1.45, zoom: 2.4 } : {}) }]} label={`${move.name}, shown twice`} /></View>
        <View style={[p.foot, { paddingBottom: f.bottom }]}>
          <Rise k={move.id} from={6} style={p.tight}><T size={16} color={c.soft}>{`${Math.min(at, s.moves.length - 1) + 1} of ${s.moves.length}, ${MUSCLES[move.muscle].name.toLowerCase()}`}</T><T size={small ? 26 : 32} w={2}>{move.name}</T><T size={18}>{move.cues[0]}. {move.cues[1]}.</T></Rise>
          <Dose id={move.id} />
          <Undo at="move" />
          <View style={k_.row8}>{spare ? <Btn kind="quiet" label="Swap" a11y={`Swap for ${inline(spare)}`} onPress={() => act({ type: 'swap', from: move.id, to: spare })} style={[p.tall, { backgroundColor: c.panel }]} testID="ly1-swap" /> : null}<Btn label={end ? 'Keep, then choose when' : 'Keep, next one'} onPress={() => (end ? act({ type: 'step', to: 'place' }) : setAt(at + 1))} style={[p.tall, k_.fill]} testID="ly1-next" /></View>
          <Press onPress={() => { act({ type: 'hurt', id: move.id }); setAt(0); f.see(); }} label={`${move.name} hurts`} testID="ly1-hurt" style={k_.link}><T size={16} w={1} color={c.soft}>This one hurts</T></Press>
        </View>
      </View>
    );
  }
  return (
    <View style={[k_.fill, { paddingTop: f.top }]}>{top}
      {stage === 'place' ? <ScrollView contentContainerStyle={p.scroll}><T size={32} w={2}>When will you do them?</T><PlaceRow /><Undo at="place" /><Undo at="added" /></ScrollView>
        : <ScrollView contentContainerStyle={[p.scroll, p.low]}><View style={p.lines}>{s.moves.map((id) => <View key={id} style={k_.between}><T size={20} w={1} style={k_.shrink}>{MOVES[id].name}</T><T size={18} num color={c.soft}>{doseWords(s, id)}</T></View>)}</View><T size={small ? 80 : 110} num most={1}>{extraMinutes(s) || s.moves.length}</T><T size={28} w={2}>{extraMinutes(s) ? `minutes, ${s.moves.length} exercises` : 'exercises, no extra time'}</T><T size={18} color={c.soft}>{`${placeWords(s)}. Next check ${againOn(s)}.`}</T><SeeLink /></ScrollView>}
      <View style={[p.foot, { paddingBottom: f.bottom }]}>{stage === 'place' ? <Btn label="Add to my plan" onPress={() => act({ type: 'commit' })} style={p.tall} testID="ly1-next" />
        : <><Btn kind="quiet" label="Change something" onPress={() => { setAt(0); act({ type: 'step', to: 'moves' }); }} style={[p.tall, { backgroundColor: c.panel }]} testID="ly1-change" /><Btn label="Check again now" onPress={() => { setWhy(false); act({ type: 'recheck' }); }} style={p.tall} testID="ly1-recheck" /></>}</View>
    </View>
  );
}
const p = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, gap: 4 }, steps: { flex: 1, flexDirection: 'row', gap: 4 }, step: { flex: 1, height: 5, borderRadius: 3 }, foot: { paddingHorizontal: 22, paddingTop: 10, gap: 12 }, tight: { gap: 2 },
  tall: { minHeight: 64, borderRadius: 32 }, across: { flexDirection: 'row', gap: 8 }, third: { flex: 1, paddingHorizontal: 6 }, rising: { position: 'absolute', left: 0, right: 0, bottom: 0 }, mark: { position: 'absolute', left: 0, right: 0, borderTopWidth: 2, alignItems: 'flex-end', paddingRight: 18 },
  field: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 28 }, free: { flexDirection: 'row', alignItems: 'center', gap: 14, borderRadius: 26, minHeight: 68, paddingHorizontal: 20, paddingVertical: 10 }, track: { width: 52, height: 30, borderRadius: 15, padding: 3, alignItems: 'flex-start' }, trackOn: { alignItems: 'flex-end' }, knob: { width: 24, height: 24, borderRadius: 12, backgroundColor: '#ffffff' },
  scroll: { paddingHorizontal: 24, paddingTop: 12, paddingBottom: 12, gap: 14, flexGrow: 1 }, low: { justifyContent: 'flex-end' }, lines: { flexGrow: 1, gap: 18 }, big: { flexGrow: 1, justifyContent: 'center' },
});
