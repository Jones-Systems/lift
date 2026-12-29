// 9. The poster of version 6 made of colour and lettering alone. Every line of the cue is set as wide as the page. The
// number you tap opens out into the next colour, so your answer is what brings the next cue.
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { across, Arrive, Choices, In, k, Press, RestLine, Step, T, UndoNote, useBox, useRoom, Watch, Words, type Tone, type VersionProps } from './kit';
import { FAR } from './person/look';
import { agoWords, atOf, cueOf, NAME, nowOf, setNow, setsDone, setsLeft, totalWords, weightWords } from './plan';

type Field = Tone & { near: string };
/** Four grown-up fields: green, night ink, clear morning blue and warm paper. */
const FIELDS: readonly Field[] = [
  { bg: '#0b6957', ink: '#fcfbf7', soft: '#cfe6de', link: '#ffffff', step: '#08574a', stepInk: '#fcfbf7', fill: '#fcfbf7', onFill: '#0b6957', near: '#2a7f6e' },
  { bg: '#193d38', ink: '#e6f0ec', soft: '#b5cbc5', link: '#d9efe7', step: '#28524b', stepInk: '#fcfbf7', fill: '#d5e8e1', onFill: '#193d38', near: '#2f5a53' },
  { bg: '#bfd3da', ink: '#14352f', soft: '#33524c', link: '#0a4f42', step: '#d3e1e6', stepInk: '#14352f', fill: '#14352f', onFill: '#fcfbf7', near: '#d3e1e6' },
];
export const FIRST: Tone = FIELDS[0];

export function V9Fields({ state, act }: VersionProps) {
  const room = useRoom(), on = state.phase === 'on', half = state.phase === 'half', x = nowOf(state), set = setNow(x), [see, setSee] = useState(false), mid = room.small ? 88 : 104;
  const index = on ? (atOf(state) + set) % 3 : 0, tone = FIELDS[index], key = `${state.phase}-${x.id}-${set}`;
  // The last colour stays underneath while the new one opens out from the number that was tapped.
  const [under, setUnder] = useState(tone.bg), was = useRef(tone.bg), from = useRef({ x: room.w / 2, y: room.h * 0.78 }), open = useRef(new Animated.Value(1)).current, reach = Math.hypot(room.w, room.h) * 1.02;
  useEffect(() => {
    if (was.current === tone.bg) return;
    setUnder(was.current); was.current = tone.bg; open.setValue(room.calm ? 1 : 0);
    if (!room.calm) Animated.timing(open, { toValue: 1, duration: 620, easing: Easing.bezier(0.3, 0.7, 0.2, 1), useNativeDriver: false }).start();
  }, [tone.bg, open, room.calm]);
  useEffect(() => setSee(false), [key]);
  return (
    <View style={[k.fill, { backgroundColor: under }]}>
      <Animated.View pointerEvents="none" style={[s.wave, { width: reach * 2, height: reach * 2, borderRadius: reach, left: from.current.x - reach, top: from.current.y - reach, backgroundColor: tone.bg, transform: [{ scale: open }] }]} />
      <In tone={tone}>
        <View style={[k.fill, s.page, { paddingTop: room.top, paddingBottom: room.bottom }]}>
          <View style={[k.between, s.top]}>
            <T size={17} weight="600" most={1.35} style={k.shrink}>{on ? `${x.name}, set ${set + 1} of ${x.sets}` : half ? `You stopped ${agoWords(state.leftAt, room.now)}` : totalWords(state)}</T>
            {on ? <Words label={see ? 'Back to the cue' : 'Show me'} onPress={() => setSee(!see)} testID="lq3-see" /> : null}
          </View>
          {on ? <Lines key={key} words={cueOf(x).say} more={cueOf(x).more} state={state} act={act} see={see} /> : <Before state={state} act={act} />}
          <View style={[k.between, s.status]}>{on ? (state.restEnds || state.undo ? <><RestLine state={state} act={act} /><UndoNote state={state} act={act} about="set" /></> : <T size={17} weight="600" most={1.35} style={[k.fill, k.centre]}>Tap how many you did</T>) : <UndoNote state={state} act={act} about="plan" />}</View>
          <View style={[s.numbers, { height: mid }]}>
            {on ? [-2, -1, 0, 1, 2].map((d) => {
              const n = x.reps + d, size = d === 0 ? mid : 56;
              return (
                <Press key={d} testID={d === 0 ? 'lq3-log' : `lq3-did-${n}`} accessibilityLabel={`I did ${n}. Log set ${set + 1}`} style={[s.number, { width: size, height: size, borderRadius: size / 2 }, d === 0 && { backgroundColor: tone.fill }]}
                  onPress={() => { from.current = { x: room.w / 2 + d * (room.w - 60) / 5, y: room.h - room.bottom - 62 - mid / 2 }; act({ type: 'log', now: Date.now(), reps: n }); }}>
                  <T size={d === 0 ? 54 : Math.abs(d) === 1 ? 36 : 25} weight="700" most={1.12} tight={1.08} color={d === 0 ? tone.onFill : tone.ink} style={k.figures}>{n}</T>
                </Press>
              );
            }) : <Press onPress={() => act({ type: half ? 'carry-on' : 'start' })} testID={half ? 'lq3-carry' : 'lq3-start'} accessibilityLabel={half ? `Carry on with ${x.name}, set ${set + 1}` : 'Start workout'} style={[s.number, s.start, { height: mid, borderRadius: mid / 2, backgroundColor: tone.fill }]}><T size={28} weight="700" most={1.2} color={tone.onFill}>{half ? 'Carry on' : 'Start workout'}</T></Press>}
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

/** Breaks a cue into the lines that read best and sets each one as wide as the page allows. */
function split(words: string): string[] {
  const all = words.split(' '), lines: string[] = [];
  for (const w of all) { const last = lines[lines.length - 1]; if (last !== undefined && `${last} ${w}`.length <= Math.max(8, Math.ceil(words.length / 3))) lines[lines.length - 1] = `${last} ${w}`; else lines.push(w); }
  return lines;
}

function Lines({ words, more, state, see }: VersionProps & { words: string; more: string; see: boolean }) {
  const x = nowOf(state), [box, onBox] = useBox(), lines = split(words), share = (box.h - 92) / lines.length, sizes = lines.map((l) => across(l, box.w, Math.min(150, share / 0.96)));
  return (
    <View style={k.fill} onLayout={onBox}>
      {see ? <Arrive key="see" style={k.fill} y={0}><T size={21} weight="600">{words}</T><Watch move={x.id} look="clay" rest={FAR[x.id]} greet style={[k.fill, s.person]} hide /></Arrive>
        : box.w ? (
          <View style={[k.fill, s.lines]}>
            <View accessible accessibilityRole="header" accessibilityLabel={words} testID="lq3-cue">{lines.map((l, i) => <Arrive key={l + String(i)} y={50} ms={520} wait={140 + i * 70}><T title size={sizes[i]} tight={0.95} most={1} numberOfLines={1} style={s.line}>{l}</T></Arrive>)}</View>
            <Arrive wait={380} y={10}><T size={20} most={1.35} style={s.more}>{more}</T></Arrive>
          </View>
        ) : null}
    </View>
  );
}

function Before({ state, act }: VersionProps) {
  const room = useRoom(), half = state.phase === 'half', words = NAME[state.plan].split(' '), size = (w: string) => across(w, room.w - 40, room.small ? 74 : 104);
  if (state.choosing) return <Arrive key="choose" style={[k.fill, s.lines]} y={20}><Choices state={state} act={act} /></Arrive>;
  return (
    <View style={[k.fill, s.lines]}>
      <View accessible accessibilityRole="header" accessibilityLabel={NAME[state.plan]}>{words.map((w) => <T key={w} title size={size(w)} tight={0.95} most={1} numberOfLines={1} style={s.line}>{w}</T>)}</View>
      <View style={s.list}>
        {state.exs.map((e) => { const did = e.logged.length; return <T key={e.id} size={room.small ? 18 : 21} weight="600" most={1.3}>{`${e.name}  `}<T size={17} most={1.3}>{did >= e.sets ? 'done' : did ? `${did} of ${e.sets} done` : `${e.sets} × ${e.reps}`}</T></T>; })}
      </View>
      {half ? <T size={18} style={s.more}>{`${setsDone(state)} sets done, ${setsLeft(state)} to go`}</T> : null}
    </View>
  );
}

const s = StyleSheet.create({
  wave: { position: 'absolute' }, page: { paddingHorizontal: 20 }, top: { minHeight: 44, gap: 10 }, lines: { justifyContent: 'center' }, line: { overflow: 'visible' }, more: { marginTop: 14, maxWidth: 320 }, person: { marginHorizontal: -20 }, list: { marginTop: 20, gap: 6 },
  status: { minHeight: 46 }, numbers: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, number: { alignItems: 'center', justifyContent: 'center' }, start: { flex: 1 }, foot: { minHeight: 56, marginTop: 6 }, weight: { gap: 12 },
});
