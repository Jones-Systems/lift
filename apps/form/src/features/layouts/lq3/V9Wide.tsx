// 9. Version 6 in lettering alone: every line of the cue is as wide as the page, on plain paper. The number you tap opens
// into one calm tone that fills the page for the rest, and closes again when it is time for the next set.
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { across, Arrive, C, In, k, PAPER, Press, RestLine, Step, T, UndoNote, useBox, useRoom, Watch, Words, type Tone, type VersionProps } from './kit';
import { FAR } from './person/look';
import { agoWords, choicesOf, cueOf, loadWords, NAME, nowOf, restLeft, setNow, setsDone, setsLeft, totalWords, weightWords } from './plan';

const REST = '#d9e5e7';
export const WIDE: Tone = { ...PAPER, step: C.quiet };
const CALM: Tone = { ...PAPER, bg: REST, soft: '#3f5a55', step: '#eef4f5' };

export function V9Wide({ state, act }: VersionProps) {
  const room = useRoom(), on = state.phase === 'on', half = state.phase === 'half', x = nowOf(state), set = setNow(x), resting = on && restLeft(state, room.now) > 0, tone = resting ? CALM : WIDE, [see, setSee] = useState(false), mid = room.small ? 88 : 104, key = `${state.phase}-${x.id}-${set}`;
  const reach = Math.hypot(room.w, room.h) * 1.02, [from, setFrom] = useState({ x: room.w / 2, y: room.h * 0.8 }), open = useRef(new Animated.Value(resting ? 1 : 0)).current;
  useEffect(() => { Animated.timing(open, { toValue: resting ? 1 : 0, duration: room.calm ? 0 : resting ? 640 : 480, easing: Easing.bezier(0.3, 0.7, 0.2, 1), useNativeDriver: false }).start(); }, [resting, open, room.calm]);
  useEffect(() => setSee(false), [key]);
  return (
    <View style={[k.fill, s.paper]}>
      <Animated.View pointerEvents="none" style={[s.wave, { width: reach * 2, height: reach * 2, borderRadius: reach, left: from.x - reach, top: from.y - reach, transform: [{ scale: open }] }]} />
      <In tone={tone}>
        <View style={[k.fill, s.page, { paddingTop: room.top, paddingBottom: room.bottom }]}>
          <View style={[k.between, s.top]}>
            <T size={17} weight="600" color={tone.soft} most={1.35} style={k.shrink}>{on ? `${x.name}, set ${set + 1} of ${x.sets}` : half ? `You stopped ${agoWords(state.leftAt, room.now)}` : totalWords(state)}</T>
            {on ? <Words label={see ? 'Back to the cue' : 'Show me'} onPress={() => setSee(!see)} testID="lq3-see" /> : null}
          </View>
          {on ? <Lines key={key} state={state} see={see} /> : <Before state={state} act={act} />}
          <View style={[k.between, s.status]}>{on ? (state.restEnds || state.undo ? <><RestLine state={state} act={act} /><UndoNote state={state} act={act} about="set" /></> : <T size={17} weight="600" most={1.35} style={[k.fill, k.centre]}>Tap how many you did</T>) : <UndoNote state={state} act={act} about="plan" />}</View>
          <View style={[s.numbers, { height: mid }]}>
            {on ? [-2, -1, 0, 1, 2].map((d) => {
              const n = x.reps + d, size = d === 0 ? mid : 58;
              return (
                <Press key={d} testID={d === 0 ? 'lq3-log' : `lq3-did-${n}`} accessibilityLabel={`I did ${n}. Log set ${set + 1}`} style={[s.number, { width: size, height: size, borderRadius: size / 2 }, d === 0 && s.planned]}
                  onPress={() => { setFrom({ x: room.w / 2 + (d * (room.w - 40)) / 5, y: room.h - room.bottom - 62 - mid / 2 }); act({ type: 'log', now: Date.now(), reps: n }); }}>
                  <T size={d === 0 ? 50 : Math.abs(d) === 1 ? 34 : 24} weight="700" most={1.12} tight={1.08} color={d === 0 ? C.paper : C.ink} style={k.figures}>{n}</T>
                </Press>
              );
            }) : <Press onPress={() => act({ type: half ? 'carry-on' : 'start' })} testID={half ? 'lq3-carry' : 'lq3-start'} accessibilityLabel={half ? `Carry on with ${x.name}, set ${set + 1}` : 'Start workout'} style={[s.number, s.start, s.planned, { height: mid, borderRadius: mid / 2 }]}><T size={26} weight="700" most={1.2} color={C.paper}>{half ? 'Carry on' : 'Start workout'}</T></Press>}
          </View>
          <View style={[k.between, s.foot]}>
            {on ? (
              <>
                <View style={[k.row, s.weight]}>
                  <Step by={-1} name="weight" onStep={(by) => act({ type: 'step', field: 'weight', by })} testID="lq3-weight" size={46} />
                  <View accessible accessibilityLiveRegion="polite" testID="lq3-weight"><T size={18} weight="700" most={1.25}>{x.draft.weight ? weightWords(x, x.draft.weight).replace(' each hand', ' each') : 'Bodyweight'}</T></View>
                  <Step by={1} name="weight" onStep={(by) => act({ type: 'step', field: 'weight', by })} testID="lq3-weight" size={46} />
                </View>
                <Words label="Stop" onPress={() => act({ type: 'leave', now: Date.now() })} testID="lq3-leave" a11y="Stop here for now" />
              </>
            ) : (
              <>
                <Words label={half ? 'Start again' : state.choosing ? 'Keep it as it is' : 'Change it'} onPress={() => act(half ? { type: 'again' } : { type: 'choose', open: !state.choosing })} testID={half ? 'lq3-again' : state.choosing ? 'lq3-keep' : 'lq3-change'} />
                {half ? <Words label="Save what I did" onPress={() => act({ type: 'save' })} testID="lq3-save" /> : null}
              </>
            )}
          </View>
        </View>
      </In>
    </View>
  );
}

/** Breaks a cue into up to four lines of about the same length, so each can be as wide as the page. */
export function split(words: string): string[] {
  const lines: string[] = [], most = Math.max(8, Math.ceil(words.length / 3) + 1);
  for (const w of words.split(' ')) { const last = lines[lines.length - 1]; if (last !== undefined && `${last} ${w}`.length <= most) lines[lines.length - 1] = `${last} ${w}`; else lines.push(w); }
  return lines;
}

function Lines({ state, see }: { state: VersionProps['state']; see: boolean }) {
  const x = nowOf(state), cue = cueOf(x), [box, onBox] = useBox(), lines = split(cue.say), share = (box.h - 104) / lines.length, sizes = lines.map((l) => across(l, box.w, Math.min(112, share / 0.98)));
  return (
    <View style={k.fill} onLayout={onBox}>
      {see ? <Arrive key="see" style={k.fill} y={0}><T size={21} weight="600">{cue.say}</T><Watch move={x.id} rest={FAR[x.id]} greet style={[k.fill, s.person]} hide /></Arrive>
        : box.w ? (
          <View style={[k.fill, s.lines]}>
            <View accessible accessibilityRole="header" accessibilityLabel={cue.say} testID="lq3-cue">{lines.map((l, i) => <Arrive key={l + String(i)} y={44} ms={520} wait={120 + i * 70}><T title size={sizes[i]} tight={0.98} most={1} numberOfLines={1} style={s.line}>{l}</T></Arrive>)}</View>
            <Arrive wait={360} y={10}><T size={20} most={1.35} style={s.more}>{cue.more}</T></Arrive>
          </View>
        ) : null}
    </View>
  );
}

function Before({ state, act }: VersionProps) {
  const room = useRoom(), tone = WIDE, half = state.phase === 'half', big = room.small ? 60 : 84, width = room.w - 44;
  if (state.choosing) return (
    <View style={[k.fill, s.lines, s.picks]} testID="lq3-choices">
      {choicesOf(state).map((c, i) => { const word = c.pick === 'short' ? 'Shorter' : c.pick === 'upper' ? 'Upper body' : c.pick === 'full' ? 'Full body' : 'Tomorrow'; return <Arrive key={c.pick} y={30} wait={i * 60}><Press onPress={() => act({ type: 'pick', pick: c.pick })} testID={`lq3-pick-${c.pick}`} accessibilityLabel={`${c.say}. ${c.more}`}><T weight="700" size={across(word, width, room.small ? 40 : 54)} tight={1.05} most={1} color={C.green} numberOfLines={1} style={s.line}>{word}</T><T size={17} color={tone.soft} most={1.35}>{c.more}</T></Press></Arrive>; })}
    </View>
  );
  return (
    <View style={[k.fill, s.lines]}>
      <View accessible accessibilityRole="header" accessibilityLabel={NAME[state.plan]}>{NAME[state.plan].split(' ').map((w) => <T key={w} title size={across(w, width, big)} tight={0.98} most={1} numberOfLines={1} style={s.line}>{w}</T>)}</View>
      <View style={s.list}>{state.exs.map((e) => { const did = e.logged.length; return <View key={e.id} style={s.item}><T size={room.small ? 18 : 21} weight="600" most={1.3} color={did >= e.sets ? tone.soft : tone.ink}>{e.name}</T><T size={17} color={tone.soft} most={1.3}>{did >= e.sets ? 'done' : did ? `${did} of ${e.sets} done` : `${e.sets} × ${e.reps}`}</T></View>; })}</View>
      <T size={17} color={tone.soft} most={1.35} style={s.more}>{half ? `${setsDone(state)} sets done, ${setsLeft(state)} to go` : `First, ${loadWords(state.exs[0]).replace(/^./, (c) => c.toLowerCase())}`}</T>
    </View>
  );
}

const s = StyleSheet.create({
  paper: { backgroundColor: C.paper }, wave: { position: 'absolute', backgroundColor: REST }, page: { paddingHorizontal: 22 }, top: { minHeight: 44, gap: 10 }, lines: { justifyContent: 'center' }, line: { overflow: 'visible' }, picks: { gap: 24 }, more: { marginTop: 14, maxWidth: 320 }, person: { marginHorizontal: -22 }, list: { marginTop: 22, gap: 6 }, item: { flexDirection: 'row', alignItems: 'baseline', gap: 10 },
  status: { minHeight: 46 }, numbers: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, number: { alignItems: 'center', justifyContent: 'center' }, planned: { backgroundColor: C.green }, start: { flex: 1 }, foot: { minHeight: 56, marginTop: 6 }, weight: { gap: 12 },
});
