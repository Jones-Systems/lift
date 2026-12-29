// 1. The body is the menu. Front and side stand together in the top two thirds; tap a place on them and answer below.
// The panel under them keeps its place and its height through the whole check.
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { compare, Dose, Flags, HurtLink, PlaceRow, ShareSheet, SwapRow } from './blocks';
import { Bar, Body, Btn, both, Icon, IconBtn, JOINT, k_, leanOf, Levels, Pick, Plumb, Press, Rise, SeeLink, sideColor, T, Undo, unitOf, useCounter, useFlow, useLook } from './kit';
import { COMMON, countsDone, COUNTS, extraMinutes, findingOf, LAST, LOOKS, lookOf, looksDone, MOVES, MUSCLES, nextCount, nextLook, placeWords, sideWord, TODAY, type LookId, type MoveId, type Step } from './model';

const QUARTER = Math.PI / 2;
const BACK: Partial<Record<Step, Step>> = { count: 'look', noticed: 'count', why: 'noticed', moves: 'noticed', place: 'moves', done: 'place' };

export function V1() {
  const f = useFlow(), { s, act, small, big } = f, c = useLook(), counter = useCounter();
  const [spot, setSpot] = useState<LookId>(() => nextLook(s) ?? 'shoulders'), [open, setOpen] = useState<MoveId>(s.moves[0]), [again, setAgain] = useState(0), [why, setWhy] = useState(false), [share, setShare] = useState(false);
  useEffect(() => { if (!s.moves.includes(open)) setOpen(s.moves[0]); }, [s.moves, open]);
  const look = lookOf(spot), finding = findingOf(s), next = nextCount(s), now = counter.running ?? next ?? { id: 'stand' as const, side: 'R' as const };
  const early = s.step === 'look' || s.step === 'count' || s.step === 'noticed' || s.step === 'why', stage = small ? (early ? 262 : 182) : early ? 470 : 340;
  const title = s.step === 'look' ? `${looksDone(s)} of ${LOOKS.length} places` : s.step === 'count' ? `${countsDone(s)} of 4 counts` : s.step === 'moves' ? MOVES[open].name : s.step === 'place' ? 'Where they go' : s.step === 'done' ? 'In your plan' : s.round === 2 ? 'Then and now' : 'What you noticed';
  const body = s.step === 'count'
    ? <Body key="count" style={k_.fill} pose={now.id === 'stand' ? 'hipstand' : 'heel'} mirror={now.side === 'L'} side="L" lit={[now.id === 'stand' ? 'hip' : 'calf']} shots={[{ w: 0.5, yaw: 0.12 }, { x: 0.5, w: 0.5, yaw: QUARTER }]} label={`${COUNTS[now.id].name}, from the front and the side`} />
    : s.step === 'moves'
      ? <Body key="move" style={k_.fill} pose={MOVES[open].id} play again={again} lit={[MOVES[open].muscle]} mirror shots={[{ w: 0.55, yaw: open === 'chin' ? 0.5 : Math.PI * 0.86 }, { x: 0.52, w: 0.48, yaw: QUARTER }]} label={`${MOVES[open].name}, shown twice`} />
      : (
        <Body key="stand" style={k_.fill} pose="stand" mirror lean={leanOf(s)} lit={s.step === 'look' || finding.key === 'close' ? [] : [finding.key]} side={finding.side ?? 'both'} shots={[{ w: 0.56, yaw: s.step === 'look' ? 0 : finding.key === 'neck' ? 0 : Math.PI }, { x: 0.54, w: 0.46, yaw: QUARTER }]} label="You from the front and from the side">
          {([front, side], box) => s.step !== 'look' ? <><Levels p={front} box={box} at={['shoulder', 'hip']} reach={18} /><Plumb p={side} box={box} /></> : (
            <>
              <Levels p={front} box={box} at={['shoulder', 'hip', 'knee']} strong={look.view === 'front' && spot !== 'feet' ? JOINT[spot] : null} />
              <Plumb p={side} box={box} color={spot === 'head' ? c.accent : c.ink} />
              {LOOKS.map((l) => {
                const at = l.view === 'side' ? side.ear.L : ([(front[JOINT[l.id]].L[0] + front[JOINT[l.id]].R[0]) / 2, front[JOINT[l.id]].L[1] + (l.id === 'feet' ? 10 : 0)] as const), on = spot === l.id, done = s.looks[l.id] !== null;
                const x = at[0] - (l.view === 'side' ? (small ? 44 : 66) : small ? 62 : 92);
                return (
                  <Press key={l.id} onPress={() => setSpot(l.id)} testID={`ly1-spot-${l.id}`} label={`${l.name}${done ? ', answered' : ''}`} accessibilityState={{ selected: on }} style={[p.spot, { left: x - 23, top: at[1] - 23 }]}>
                    <View style={[p.mark, { borderColor: on ? c.accent : c.main, backgroundColor: done ? c.main : c.panel }, on && [p.markOn, { backgroundColor: done ? c.accent : c.panel }]]}>{done ? <Icon name="check" size={14} color={c.onMain} /> : null}</View>
                  </Press>
                );
              })}
            </>
          )}
        </Body>
      );
  const answer = (a: Parameters<typeof act>[0]) => { act(a); const rest = LOOKS.find((l) => l.id !== spot && s.looks[l.id] === null); if (rest) setTimeout(() => setSpot(rest.id), f.calm ? 0 : 520); };
  return (
    <View style={[k_.fill, { paddingTop: f.top }]}>
      <View style={p.top}>
        {BACK[s.step] ? <IconBtn icon="chevron-left" label="Back" onPress={() => { counter.cancel(); act({ type: 'step', to: BACK[s.step]! }); }} testID="ly1-back" bg="transparent" style={p.backBtn} /> : null}
        <T size={20} w={2} accessibilityRole="header" style={k_.fill}>{title}</T>
        <T size={16} color={c.soft}>{s.round === 2 ? 'Jan 26' : TODAY}</T>
      </View>
      <View style={{ height: big ? stage * 0.62 : stage }}>
        {body}
        {s.step === 'moves' ? <IconBtn icon="rotate-ccw" label="Show it again" onPress={() => setAgain(again + 1)} bg={c.panel} style={p.replay} testID="ly1-again" /> : null}
      </View>
      <View style={[p.panel, { backgroundColor: c.panel }]}>
        <ScrollView contentContainerStyle={[p.inner, small && p.close, { paddingBottom: 8 }]}>
          {s.step === 'look' ? (
            <>
              <Rise k={spot} from={6} style={p.ask}><T size={small ? 20 : 22} w={2}>{look.ask}</T><T size={16} color={c.soft}>{look.how}</T></Rise>
              <View style={p.answers}>{look.options.map(([a, label]) => <Pick key={a} label={label} on={s.looks[spot] === a} onPress={() => answer({ type: 'look', id: spot, answer: a })} testID={`ly1-answer-${a}`} style={p.answer} />)}</View>
              {s.undo?.at.startsWith('look') ? <Undo at="look" /> : looksDone(s) === LOOKS.length ? <Btn label="Now count both sides" after="arrow-right" onPress={() => act({ type: 'step', to: 'count' })} testID="ly1-next" /> : <SeeLink />}
            </>
          ) : s.step === 'count' ? (
            <>
              <View style={p.ask}><T size={small ? 20 : 22} w={2}>{COUNTS[now.id].name}</T><T size={16} color={c.soft}>{COUNTS[now.id].how}</T></View>
              <View style={p.pair}>
                {both((side) => {
                  const live = counter.running?.side === side, n = live ? counter.n : s.counts[now.id][side];
                  return (
                    <View key={side} style={[p.half, { backgroundColor: live ? c.accentSoft : c.tint }]}>
                      <View style={k_.between}><T size={16} w={1}>{sideWord(side)}</T>{n !== null && !live ? <IconBtn icon="rotate-ccw" size={18} label={`Count ${sideWord(side).toLowerCase()} again`} onPress={() => act({ type: 'count', id: now.id, side, n: null })} style={p.redo} /> : null}</View>
                      <View style={k_.base}><T size={48} num color={n === null ? c.line : sideColor(c, side)}>{n ?? '0'}</T><T size={17} color={c.soft}>{unitOf(now.id, n ?? 0)}</T></View>
                      <T size={16} color={c.soft}>{`${LAST}: ${s.before[now.id][side]}`}</T>
                    </View>
                  );
                })}
              </View>
              {counter.running ? <Btn label={`Stop ${sideWord(counter.running.side).toLowerCase()}`} kind="accent" onPress={counter.stop} testID="ly1-stop" />
                : next ? <View style={k_.row8}><Btn label={`Start ${sideWord(next.side).toLowerCase()}`} onPress={() => counter.begin(next.id, next.side)} testID="ly1-start" style={k_.fill} /><Btn label="Use sample" kind="quiet" onPress={() => act({ type: 'fill' })} testID="ly1-fill" /></View>
                  : <Btn label="What stood out" after="arrow-right" onPress={() => act({ type: 'step', to: 'noticed' })} testID="ly1-next" />}
            </>
          ) : s.step === 'noticed' || s.step === 'why' ? (
            <>
              <T size={24} w={2}>{s.round === 2 ? compare(s).title : finding.title}</T>
              <View style={k_.gap8}>{both((side) => { const pair = s.counts[finding.count], n = pair[side] ?? 0; return <View key={side} style={p.barRow}><T size={16} w={1} style={p.barName}>{sideWord(side)}</T><View style={k_.fill}><Bar value={n} most={Math.max(pair.L ?? 1, pair.R ?? 1)} color={sideColor(c, side)} height={14} /></View><T size={20} num style={p.barN}>{`${n} ${unitOf(finding.count, n)}`}</T></View>; })}</View>
              {why ? <Rise><T>{finding.why}</T><T color={c.soft} style={p.gapTop}>{COMMON}</T><Flags /></Rise> : <Btn kind="bare" icon="chevron-down" label={`Why: ${finding.short.toLowerCase()}`} onPress={() => setWhy(true)} testID="ly1-why" style={p.left} />}
              <Btn label={s.added ? 'Back to my plan' : 'See three small exercises'} after="arrow-right" onPress={() => act({ type: 'step', to: s.added ? 'done' : 'moves' })} testID="ly1-next" />
              <SeeLink />
            </>
          ) : s.step === 'moves' ? (
            <>
              <View style={k_.row8}>{s.moves.map((id) => <Pick key={id} label={MOVES[id].short} on={open === id} onPress={() => setOpen(id)} testID={`ly1-move-${id}`} style={p.tab} />)}</View>
              <Undo at="move" />
              <Rise k={open} from={6} style={k_.gap8}>
                <T size={16} color={c.soft}>{`${MUSCLES[MOVES[open].muscle].name}, ${MUSCLES[MOVES[open].muscle].latin}`}</T>
                <T w={1}>{MOVES[open].cues[0]}. {MOVES[open].cues[1]}.</T>
                <Dose id={open} /><View style={k_.wrap}><SwapRow id={open} onSwap={setOpen} /><HurtLink id={open} /></View>
              </Rise>
              <Btn label={`Choose when, ${extraMinutes({ ...s, place: 'warmup' })} min`} after="arrow-right" onPress={() => act({ type: 'step', to: 'place' })} testID="ly1-next" />
            </>
          ) : s.step === 'place' ? (
            <><PlaceRow /><Undo at="place" /><Undo at="added" /><Btn label="Add to my plan" onPress={() => act({ type: 'commit' })} testID="ly1-next" /></>
          ) : (
            <>
              <T size={24} w={2}>{`${s.moves.length} exercises, ${extraMinutes(s) ? `${extraMinutes(s)} min` : 'no extra time'}`}</T>
              <T color={c.soft}>{placeWords(s)}. Next check in {s.weeks} weeks.</T>
              <View style={k_.row8}><Btn label="Change" kind="quiet" small onPress={() => act({ type: 'step', to: 'moves' })} style={k_.fill} testID="ly1-change" /><Btn label="Take out" kind="quiet" small onPress={() => act({ type: 'remove' })} style={k_.fill} testID="ly1-remove" /></View>
              <Btn label="Page for a professional" icon="share" kind="quiet" onPress={() => setShare(true)} testID="ly1-share" />
              <Btn label="Check again now" onPress={() => { act({ type: 'recheck' }); setSpot('head'); }} testID="ly1-recheck" />
            </>
          )}
        </ScrollView>
        <View style={{ height: f.bottom }} />
      </View>
      {share ? <ShareSheet onClose={() => setShare(false)} /> : null}
    </View>
  );
}
const p = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 22, minHeight: 46 }, backBtn: { marginLeft: -14 }, spot: { position: 'absolute', width: 46, height: 46, alignItems: 'center', justifyContent: 'center' },
  mark: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, alignItems: 'center', justifyContent: 'center' }, markOn: { width: 30, height: 30, borderRadius: 15, borderWidth: 3 }, replay: { position: 'absolute', right: 18, bottom: 12 },
  panel: { flex: 1, borderTopLeftRadius: 32, borderTopRightRadius: 32, overflow: 'hidden' }, inner: { padding: 22, paddingTop: 20, gap: 14, flexGrow: 1, justifyContent: 'space-between' }, close: { paddingTop: 14, gap: 9 }, ask: { gap: 4 },
  answers: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, answer: { flexGrow: 1, minWidth: '46%' }, pair: { flexDirection: 'row', gap: 10 }, half: { flex: 1, borderRadius: 24, paddingHorizontal: 18, paddingVertical: 10 }, redo: { width: 44, height: 44, marginRight: -12, backgroundColor: 'transparent' },
  tab: { flex: 1, paddingHorizontal: 6 }, barRow: { flexDirection: 'row', alignItems: 'center', gap: 12 }, barName: { minWidth: 44 }, barN: { minWidth: 54, textAlign: 'right' }, left: { alignSelf: 'flex-start', paddingHorizontal: 0 }, gapTop: { marginTop: 10 },
});
