// 9. One thing at a time, in version 3's order, told with color and scale. Looking is on cool white; doing fills the screen with
// one calm steel tone, and the count stands large on both sides of the person. A movement is three still moments side by side, not a loop.
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, ScrollView, StyleSheet, View } from 'react-native';
import { compare, Dose, PlaceRow } from './blocks';
import { Body, Btn, Icon, IconBtn, k_, leanOf, Levels, Plumb, Press, Rise, SeeLink, STEEL, T, Undo, unitOf, useCounter, useFlow, useLook, type Theme } from './kit';
import { againOn, COMMON, COUNT_IDS, COUNTS, countsDone, doseOf, doseWords, extraMinutes, findingOf, LAST, inline, LOOKS, lookOf, looksDone, MOVES, MUSCLES, nextCount, nextLook, placeWords, sideWord, SIDES, spares, type LookId } from './model';
import type { Shot } from './person/types';

/** The one full-screen tone, for the moments someone is moving. Dark words stay readable on it. */
const DOING = { bg: '#c3d5e2', ink: '#13283a', soft: '#33495c', lift: '#ffffff', number: '#9dbacd' } as const;
export const FIELD: Theme = { ...STEEL, bg: '#eef3f7', dress: 'field', tint: '#dbe6ee' };
const VIEW: Record<LookId, Shot> = { head: { yaw: Math.PI / 2, at: 1.36, zoom: 2.05 }, shoulders: { yaw: 0, at: 1.24, zoom: 1.75 }, hips: { yaw: 0, at: 0.98, zoom: 1.75 }, knees: { yaw: 0, at: 0.56, zoom: 1.7 }, feet: { yaw: 0.2, at: 0.36, zoom: 1.75 } };
const MOMENTS = ['Start', 'Halfway', 'Hold'] as const;

export function V9() {
  const f = useFlow(), { s, act, small, calm, wide } = f, c = useLook(), counter = useCounter(), [at, setAt] = useState(0), [why, setWhy] = useState(false), [live, setLive] = useState(0);
  const look = nextLook(s), next = nextCount(s), now = counter.running ?? next, early = s.step === 'look' || s.step === 'count', stage = early ? (look ? 'look' : now ? 'count' : 'noticed') : s.step, finding = findingOf(s), two = s.round === 2;
  const doing = stage === 'count' || stage === 'moves', tone = useRef(new Animated.Value(doing ? 1 : 0)).current;
  useEffect(() => { Animated.timing(tone, { toValue: doing ? 1 : 0, duration: calm ? 0 : 420, easing: Easing.inOut(Easing.quad), useNativeDriver: false }).start(); }, [doing, calm, tone]);
  const move = MOVES[s.moves[Math.min(at, s.moves.length - 1)]], ink = doing ? DOING.ink : c.ink, soft = doing ? DOING.soft : c.soft, plain = { backgroundColor: '#ffffff' };
  const back = () => {
    counter.cancel(); setLive(0);
    if (stage === 'moves' && at > 0) return setAt(at - 1);
    if (!early) return act({ type: 'step', to: s.step === 'done' ? 'place' : s.step === 'place' ? 'moves' : s.step === 'moves' ? 'noticed' : 'look' });
    const last = [...COUNT_IDS].reverse().flatMap((id) => SIDES.map((side) => ({ id, side }))).find((x) => s.counts[x.id][x.side] !== null); if (last) return act({ type: 'count', ...last, n: null });
    const l = [...LOOKS].reverse().find((x) => s.looks[x.id] !== null); if (l) act({ type: 'look', id: l.id, answer: null });
  };
  // Tens on one side of the person, ones on the other, so neither is hidden.
  const count = counter.running ? counter.n : now ? s.before[now.id][now.side] ?? 0 : 0;
  const q = look ? lookOf(look) : null, did = looksDone(s) + countsDone(s);
  return (
    <Animated.View style={[k_.fill, { paddingTop: f.top, backgroundColor: tone.interpolate({ inputRange: [0, 1], outputRange: [c.bg, DOING.bg] }) }]}>
      <View style={p.top}>
        <IconBtn icon="chevron-left" label="Back one step" bg="transparent" onPress={back} testID="ly1-back" color={ink} style={did || !early ? null : p.faint} />
        <T size={16} w={1} color={soft} style={k_.fill} centre>{early && stage !== 'noticed' ? `${did + 1} of ${LOOKS.length + 4}` : stage === 'moves' ? `${Math.min(at, s.moves.length - 1) + 1} of ${s.moves.length}` : ''}</T>
        <IconBtn icon="info" label="When to see someone" bg="transparent" onPress={f.see} testID="ly1-see" color={ink} />
      </View>
      {stage === 'look' && q && look ? (
        <>
          <Body style={k_.fill} pose="stand" mirror fade={look !== 'feet'} lean={leanOf(s)} shots={[VIEW[look]]} label={`A close view of the ${q.name.toLowerCase()}`}>{([b], box) => q.view === 'side' ? <Plumb p={b} box={box} color={c.main} /> : look === 'feet' ? null : <Levels p={b} box={box} at={[look === 'shoulders' ? 'shoulder' : look === 'hips' ? 'hip' : 'knee']} reach={90} color={c.main} />}</Body>
          <View style={[p.foot, { paddingBottom: f.bottom + 4 }]}>
            <Rise k={look} from={14}><T size={small ? 28 : 36} w={2} centre>{q.ask}</T></Rise>
            <View style={p.stack}>{q.options.filter(([a]) => a !== 'skip').map(([a, label], i) => <Rise key={`${look}${a}`} from={14} delay={40 * i} style={small && q.options.length > 3 ? k_.fill : null}><Btn kind="quiet" label={label} onPress={() => act({ type: 'look', id: look, answer: a })} testID={`ly1-answer-${a}`} style={[small ? p.tight : p.wide, plain]} /></Rise>)}</View>
            <Btn kind="bare" label="Can’t tell" onPress={() => act({ type: 'look', id: look, answer: 'skip' })} testID="ly1-answer-skip" />
          </View>
        </>
      ) : stage === 'count' && now ? (
        <>
          <View style={k_.fill}>
            <View accessible accessibilityLiveRegion="polite" accessibilityLabel={`${count}`} style={p.behind}>{[count > 9 ? `${Math.floor(count / 10)}` : ' ', `${count % 10}`].map((digit, i) => <T key={i} size={small ? 210 : 280} num most={1} color={DOING.number}>{digit}</T>)}</View>
            <Body style={k_.fill} pose={now.id === 'stand' ? 'hipstand' : 'heel'} mirror={now.side === 'L'} side="L" lit={[now.id === 'stand' ? 'hip' : 'calf']} shots={[{ yaw: now.id === 'stand' ? 0.18 : 1.2, zoom: 1.04 }]} label={COUNTS[now.id].name} />
            {counter.running ? null : <T size={16} most={1.2} w={1} color={DOING.soft} style={p.lastly}>{`${LAST}, ${unitOf(now.id, 2) === 's' ? 'seconds' : 'reps'}`}</T>}
          </View>
          <View style={[p.foot, { paddingBottom: f.bottom + 4 }]}>
            <Rise k={now.id + now.side} from={14}><T size={small ? 28 : 36} w={2} centre color={ink}>{`${sideWord(now.side)} leg`}</T><T centre color={soft}>{COUNTS[now.id].how}</T></Rise>
            {counter.running ? <Btn label={`Stop at ${counter.n}`} onPress={counter.stop} style={p.wide} testID="ly1-stop" /> : <View style={k_.row8}><Btn label="Start" a11y={`Start ${sideWord(now.side).toLowerCase()}`} onPress={() => counter.begin(now.id, now.side)} style={[p.wide, k_.fill]} testID="ly1-begin" /><Btn kind="quiet" label="Sample" a11y="Use sample counts" onPress={() => act({ type: 'fill' })} style={[p.wide, plain]} testID="ly1-fill" /></View>}
          </View>
        </>
      ) : stage === 'noticed' || stage === 'why' ? (
        <>
          <View style={k_.fill}><Body style={k_.fill} pose="stand" mirror lean={leanOf(s)} lit={finding.key === 'close' ? [] : [finding.key]} side={finding.side ?? 'both'} shots={[{ yaw: finding.key === 'neck' ? 1.1 : Math.PI * 0.86, ...(why ? { at: finding.key === 'calf' ? 0.4 : finding.key === 'hip' ? 1 : 1.4, zoom: 2 } : { zoom: 1.02 }) }]} label="The muscle this is about, on the body" /></View>
          <View style={[p.foot, { paddingBottom: f.bottom + 4 }]}>
            <Rise from={14}><T size={small ? 28 : 36} w={2} centre>{two ? compare(s).title : finding.title}</T></Rise>
            {why ? <Rise style={k_.gap8}><T centre>{finding.why}</T>{f.big ? null : <T size={16} centre color={soft}>{COMMON}</T>}</Rise> : <T size={20} centre color={soft}>{SIDES.map((x) => `${sideWord(x)} ${s.counts[finding.count][x]}`).join(', ')} {finding.count === 'stand' ? 'seconds' : 'reps'}</T>}
            <View style={k_.row8}>{why ? null : <Btn kind="quiet" label="Why?" onPress={() => setWhy(true)} style={[p.wide, plain]} testID="ly1-why" />}<Btn label={s.added ? 'Back to my plan' : 'Three exercises'} onPress={() => { setAt(0); act({ type: 'step', to: s.added ? 'done' : 'moves' }); }} style={[p.wide, k_.fill]} testID="ly1-next" /></View>
          </View>
        </>
      ) : stage === 'moves' ? (
        <>
          <View style={k_.fill}>
            <Body key={move.id} style={k_.fill} pose={move.id} play={live > 0} again={live} lit={[move.muscle]} mirror dress="field" shots={live ? [{ yaw: move.id === 'chin' ? 1.35 : Math.PI * 0.82 }] : [0, 0.5, 1].map((moment, i) => ({ moment, x: i * 0.31, w: 0.38, yaw: move.id === 'hipstand' ? 0.25 : move.id === 'yraise' ? Math.PI : 1.35, ...(move.id === 'chin' ? { at: 1.42, zoom: 1.7 } : { zoom: move.id === 'hipstand' ? (small ? 1.15 : 1.5) : 1.05 }) }))} label={`${move.name}: start, halfway and held`} />
            {live ? null : <View style={p.marks}>{MOMENTS.map((m) => <T key={m} size={16} w={1} centre color={DOING.soft} style={k_.fill}>{m === 'Hold' && move.unit === 's' ? `Hold ${doseOf(s, move.id).n} s` : m === 'Hold' ? 'Top' : m}</T>)}</View>}
          </View>
          <View style={[p.foot, { paddingBottom: f.bottom + 4 }]}>
            <Rise k={move.id} from={14}><T size={small ? 28 : 36} w={2} centre color={ink}>{move.name}</T><T centre color={soft}>{`${MUSCLES[move.muscle].name}. ${move.cues[1]}.`}</T></Rise>
            <Dose id={move.id} style={p.middle} /><Undo at="move" />
            <View style={k_.row8}><Btn kind="quiet" icon={live ? 'x' : 'play'} label={live ? 'Stills' : 'Play'} a11y={live ? 'Show the three moments' : 'Play the movement'} onPress={() => setLive(live ? 0 : 1)} style={[p.wide, plain, p.slim]} testID="ly1-play" /><Btn label={at >= s.moves.length - 1 ? 'Choose when' : 'Next'} onPress={() => { setLive(0); if (at >= s.moves.length - 1) act({ type: 'step', to: 'place' }); else setAt(at + 1); }} style={[p.wide, k_.fill]} testID="ly1-next" /></View>
            <View style={k_.between}>{spares(s)[0] ? <Btn kind="bare" label={`Swap for ${inline(spares(s)[0])}`} onPress={() => act({ type: 'swap', from: move.id, to: spares(s)[0] })} testID="ly1-swap" /> : <View />}<Btn kind="bare" label="This hurts" onPress={() => { act({ type: 'hurt', id: move.id }); setAt(0); f.see(); }} testID="ly1-hurt" /></View>
          </View>
        </>
      ) : (
        <>
          <ScrollView contentContainerStyle={[p.page, { minWidth: wide }]}>{stage === 'place' ? <><T size={36} w={2}>When will you do them?</T><PlaceRow /><Undo at="place" /><Undo at="added" /></> : <><T size={36} w={2}>{`${s.moves.length} exercises are in your plan`}</T><T size={20} color={soft}>{`${placeWords(s)}, ${extraMinutes(s) ? `${extraMinutes(s)} more minutes` : 'no extra time'}.`}</T><View style={[p.note, { backgroundColor: DOING.bg }]}><Icon name="calendar" size={22} color={DOING.ink} /><T w={1} color={DOING.ink} style={k_.shrink}>{`Next check ${againOn(s)}`}</T></View><View style={p.lines}>{s.moves.map((id) => <View key={id} style={k_.between}><T size={18} w={1} style={k_.shrink}>{MOVES[id].name}</T><T num color={soft}>{doseWords(s, id)}</T></View>)}</View><SeeLink /></>}</ScrollView>
          <View style={[p.foot, { paddingBottom: f.bottom + 4 }]}>{stage === 'place' ? <Btn label="Add to my plan" onPress={() => act({ type: 'commit' })} style={p.wide} testID="ly1-next" /> : <><Btn kind="quiet" label="Change something" onPress={() => { setAt(0); act({ type: 'step', to: 'moves' }); }} style={[p.wide, plain]} testID="ly1-change" /><Btn label="Check again now" onPress={() => { setWhy(false); act({ type: 'recheck' }); }} style={p.wide} testID="ly1-recheck" /></>}</View>
        </>
      )}
      {stage === 'count' && counter.running ? <Press onPress={counter.stop} label="Stop" style={p.anywhere}><View /></Press> : null}
    </Animated.View>
  );
}
const p = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, zIndex: 3 }, faint: { opacity: 0.25 }, foot: { paddingHorizontal: 22, paddingTop: 10, gap: 12 }, stack: { gap: 8 }, wide: { minHeight: 62, borderRadius: 31 }, tight: { minHeight: 52 }, slim: { paddingHorizontal: 20 }, middle: { alignSelf: 'stretch' },
  behind: { position: 'absolute', left: 8, right: 8, top: 0, bottom: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, lastly: { position: 'absolute', left: 24, bottom: 8 }, marks: { flexDirection: 'row', paddingHorizontal: 8, paddingTop: 2 }, page: { paddingHorizontal: 24, paddingTop: 24, gap: 16 }, lines: { gap: 16, paddingVertical: 8 }, note: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 28, padding: 20 },
  anywhere: { position: 'absolute', left: 0, right: 0, top: 70, height: '45%', zIndex: 2 },
});
