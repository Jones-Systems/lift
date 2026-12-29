// 2. The rep as a line. Height of the bar over time, left to right, with each cue at its moment. Slide along it and the
// person follows. The workout opens the same way: five movements down one line, and a tap says the first cue of each.
// New here: a count for the rep (seconds down, seconds up), played once when asked.
import { useMemo, useRef, useState } from 'react';
import { PanResponder, ScrollView, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { EXERCISE_FILES } from '../../shared/figure3d/exercises';
import { goOn, halfDone, headline, leftLine, Main, Others, Person, Quiet, RestLine, Round, SIDE, Stages, Swap, T, Tap, Undo, useCue, useFlow, useLog } from './kit';
import { against, didText, isDone, loadText, logsOf, minutesOf, moveOf, planText, PLANS, type MoveId } from './model';
import { at, bg, box, col, edge, flex, glide, high, least, pad, rad, raised, row, see, up, wide, SP, Z } from './tokens';

type Tempo = { first: string; start: number; out: number; end: number; back: number };
const tempoOf = (id: MoveId) => (EXERCISE_FILES[id] as unknown as { tempo: Tempo }).tempo;
const ease = (k: number) => k * k * (3 - 2 * k);
/** How far the rep is from its start, 0 to 1, at a moment of it. */
function depthAt(t: Tempo, x: number): number {
  const all = t.start + t.out + t.end + t.back, now = x * all; if (now < t.start) return 0; if (now < t.start + t.out) return ease((now - t.start) / t.out);
  return now < t.start + t.out + t.end ? 1 : 1 - ease((now - t.start - t.out - t.end) / t.back);
}

export function RepLine({ moments }: { /** Three moments of the rep side by side, on a raised sheet with the line. */ moments?: boolean }) { return <Stages open={<Open moments={moments} />} work={<Work moments={moments} />} />; }

function Open({ moments }: { moments?: boolean }) {
  const { s, act, skin, top, bottom, short, large } = useFlow(), half = halfDone(s), [seen, setSeen] = useState<MoveId>(s.at), shown = s.slots.some((x) => x.id === seen) ? seen : s.at, change = s.panel === 'change'; let from = 0;
  return (
    <View style={[flex(), { paddingTop: top, paddingBottom: bottom }]} testID="rep-line-open">
      <View style={pad(0, Z.edge)}>
        <View style={[row(8, { justifyContent: 'space-between' }), least(48)]}><T c="soft">{half ? PLANS[s.plan].name : 'Tuesday'}</T><Quiet say={change ? 'Keep this one' : half ? 'Other options' : 'Change'} icon={change ? 'check' : 'swap'} fill={false} tone="steel" on={() => act({ type: 'panel', panel: change ? null : 'change' })} testID="change" /></View>
        <T s={(short ? 32 : 40) * skin.hero} w="bold" head>{half ? 'Half done, still here' : PLANS[s.plan].name}</T><T s={18} w="num" style={up(short ? 2 : 6)}>{half ? leftLine(s) : headline(s, large)}</T><Undo where="plan" />
      </View>
      {change ? <ScrollView style={up(12)} contentContainerStyle={pad(0, 6)}><Others /></ScrollView> : (
        <View style={[flex(), up(short ? 6 : 14), moments ? [bg(skin.panel), rad(skin.round.l), raised(skin), { marginHorizontal: SP.inset, overflow: 'hidden' }] : null]}>
          <View style={at({ top: 0, bottom: 0, right: 0, left: large ? '56%' : '46%' })}><Person lineup={s.slots.map((x) => x.id)} label="The exercises of this workout, in order" /></View>
          <View style={[at({ top: SP.wide, bottom: SP.wide, left: Z.edge + 6 }), { width: SP.rail }, rad(2), bg(skin.line)]} />
          {s.slots.map((x) => { const m = moveOf(x.id), min = minutesOf([x]), start = from, on = x.id === shown, over = isDone(s, x.id), did = logsOf(s, x.id); from += min; return (
            <Tap key={x.id} label={`${m.name}, ${planText(m, x.sets)}, from minute ${start}. ${m.cues[0].say}`} chosen={on} on={() => setSeen(x.id)} style={[flex(), row(14), { paddingLeft: Z.edge }]}>
              <View style={[box(15), rad(8), bg(over ? skin.steel : on ? skin.live : moments ? skin.panel : skin.paper), edge(over ? skin.steel : on ? skin.live : skin.steel, 2.5), glide('background-color, border-color', Z.quick)]} />
              <View style={wide(large ? '60%' : '50%')}>
                <T s={19} w="strong" lines={1}>{m.name}</T>
                <Swap id={on ? 'cue' : 'plan'} from="side" far={6}>{on && !did.length ? <T s={16} lines={large ? 3 : 2}>{m.cues[0].say}</T> : <T s={16} w="num" c="soft" lines={large ? 2 : 1}>{did.length ? didText(did) : planText(m, x.sets).replace(' hand', '')}</T>}</Swap>
              </View>
            </Tap>); })}
        </View>
      )}
      <View style={[pad(0, Z.edge), up(short ? 8 : 14)]}><Main say={half ? 'Continue' : 'Start'} sub={half ? goOn(s) : undefined} on={() => act({ type: 'start' })} /></View>
    </View>
  );
}

function Work({ moments }: { moments?: boolean }) {
  const { s, act, skin, top, bottom, short, w, calm, large } = useFlow(), { move, cue, say, sets, done } = useCue(), log = useLog(), tempo = tempoOf(move.id), H = short ? 78 : 108, W = w - 2 * Z.edge - (moments ? 20 : 0);
  const [held, setHeld] = useState<number | null>(null), [run, setRun] = useState(0), [playing, setPlaying] = useState(false), now = held ?? cue.at, all = tempo.start + tempo.out + tempo.end + tempo.back, down = tempo.first === 'lower';
  const y = (x: number) => { const d = depthAt(tempo, x); return 12 + (down ? d : 1 - d) * (H - 24); }, path = useMemo(() => Array.from({ length: 61 }, (_, i) => `${i ? 'L' : 'M'}${(i / 60 * W).toFixed(1)} ${y(i / 60).toFixed(1)}`).join(''), [move.id, W, H]); // eslint-disable-line react-hooks/exhaustive-deps
  const nearest = (x: number) => move.cues.reduce((best, c, i) => (Math.abs(c.at - x) < Math.abs(move.cues[best].at - x) ? i : best), 0), here = useRef({ cue: s.cue, W, nearest }); here.current = { cue: s.cue, W, nearest };
  const slide = useRef((x: number) => { const k = Math.min(1, Math.max(0, x / here.current.W)), i = here.current.nearest(k); setHeld(k); setPlaying(false); if (i !== here.current.cue) act({ type: 'cue', cue: i }); }).current, began = useRef(0);
  const pan = useRef(PanResponder.create({ onStartShouldSetPanResponder: () => true, onMoveShouldSetPanResponder: () => true, onPanResponderTerminationRequest: () => false, onPanResponderGrant: (e) => { began.current = e.nativeEvent.locationX; slide(began.current); }, onPanResponderMove: (_, g) => slide(began.current + g.dx), onPanResponderRelease: () => setHeld(null), onPanResponderTerminate: () => setHeld(null) })).current;
  const seconds = (n: number) => `${Math.round(n)} s`, reps = Array.from({ length: 5 }, (_, i) => Math.max(1, move.reps - 3) + i);
  return (
    <View style={[flex(), { paddingTop: top, paddingBottom: bottom }]} testID="rep-line">
      <View style={[row(4), pad(0, Z.edge), least(48)]}><View style={flex()}><T s={20} w="strong" head lines={1}>{move.name}</T><T s={16} c="soft" lines={1}>{against(s.draft, move)}</T></View><Round g="close" label="Stop for now" on={() => act({ type: 'leave' })} fill="none" testID="leave" /></View>
      <Undo where="order" style={pad(0, Z.edge)} />
      <View style={[flex(), moments ? [bg(skin.panel), rad(skin.round.l), raised(skin), { marginHorizontal: SP.inset, marginTop: SP.snug, paddingTop: SP.bar, overflow: 'hidden' }] : null]}>
      <View style={[flex(), { minHeight: SP.personMid }]}><Person view={moments ? SIDE[move.id] : undefined} at={now} direct={held !== null && !playing} run={run} moments={moments ? move.cues.map((c) => c.at) : undefined} onMoment={(t) => { if (!playing) return; setHeld(t); const i = nearest(t); if (i !== s.cue) act({ type: 'cue', cue: i }); }} onEnd={() => { setHeld(null); setPlaying(false); act({ type: 'cue', cue: 0 }); }} />
        {moments ? <View pointerEvents="none" style={[at({ top: 0, bottom: 0, left: 0, right: 0 }), row(0, { alignItems: 'stretch' })]}>{move.cues.map((c, i) => <View key={c.when} style={[flex(), bg(skin.panel), see(i === s.cue ? 0 : 0.58), glide('opacity', Z.calm)]} />)}</View> : null}</View>

      <View style={[pad(0, Z.edge), least(short ? 92 : 116)]}>
        <Swap id={`${s.at}${say}`} from="side" far={24} style={[wide('86%'), { alignSelf: s.cue === 0 ? 'flex-start' : s.cue === 1 ? 'center' : 'flex-end' }]}>
          <T s={16} w="strong" c="liveInk" style={{ textAlign: s.cue === 0 ? 'left' : s.cue === 1 ? 'center' : 'right' }}>{cue.when}</T><T s={(short ? 27 : 32) * skin.hero} w="bold" style={{ textAlign: s.cue === 0 ? 'left' : s.cue === 1 ? 'center' : 'right' }}>{say}</T>
        </Swap>
      </View>
      <View style={{ marginHorizontal: Z.edge }}>
        <View {...pan.panHandlers} style={[box(W, H), { cursor: 'pointer' } as object]} accessibilityRole="adjustable" accessibilityLabel={`Rep line, ${cue.when}`} testID="line">
          <View pointerEvents="none"><Svg width={W} height={H}>
            {moments ? <Path d={`${path}L${W} ${H}L0 ${H}Z`} fill={skin.steel} fillOpacity={0.16} /> : null}
            <Path d={path} stroke={skin.steel} strokeWidth={moments ? 5 : 3} fill="none" strokeLinecap="round" />
            {move.cues.map((c, i) => <Circle key={c.when} cx={Math.max(9, c.at * W)} cy={y(c.at)} r={i === s.cue ? 0 : 7} fill={skin.paper} stroke={skin.steel} strokeWidth={2.5} />)}
            <Circle cx={Math.min(W - 11, Math.max(11, now * W))} cy={y(now)} r={11} fill={skin.live} stroke={skin.paper} strokeWidth={3} />
          </Svg></View>
        </View>
        <View style={[row(0), up(2)]}>
          <View style={{ flex: tempo.start / all }} /><View style={{ flex: tempo.out / all }}><T s={16} w="num" c="soft">{down ? 'Down' : 'Up'} {seconds(tempo.out)}</T></View><View style={{ flex: (tempo.end + tempo.back) / all }}><T s={16} w="num" c="soft">{down ? 'Up' : 'Down'} {seconds(tempo.back)}</T></View>
        </View>
      </View>
      <View style={[pad(0, Z.edge), row(8, { justifyContent: 'space-between' })]}><Quiet small say={playing ? 'Counting' : 'Count one rep'} icon="play" fill={false} tone="steel" testID="count" on={() => { setPlaying(true); setRun((n) => n + 1); }} />{calm ? null : <T s={16} c="soft">or slide the line</T>}</View>
      </View>

      <View style={[pad(0, Z.edge), col(8)]}>
        <RestLine empty={<T s={16} c="soft">Set {done + 1} of {sets}. How many reps?</T>} />
        <View style={row(6)} accessibilityRole="radiogroup">
          {reps.map((n) => { const on = n === s.draft.reps; return <Tap key={n} role="radio" chosen={on} label={`${n} reps`} on={() => act({ type: 'reps', reps: n })} style={[flex(on ? 1.4 : 1), least(52), rad(26), { alignItems: 'center', justifyContent: 'center' }, on ? [bg(skin.panel), edge(skin.live, 2)] : bg(skin.tint), glide('flex-grow', Z.quick)]}><T s={on ? 26 : 20} w="num" tight>{n}</T></Tap>; })}
        </View>
        <View style={row(10)}>
          {s.draft.load === null ? null : <View style={[row(0), rad(30), bg(skin.tint), least(Z.button)]}><Round g="minus" label={`${move.step} lb less`} fill="none" size={46} on={() => act({ type: 'load', load: s.draft.load! - move.step })} testID="load-less" /><View style={{ minWidth: SP.numberSlot, alignItems: 'center' }}><T s={22} w="num" tight>{s.draft.load}</T></View><Round g="plus" label={`${move.step} lb more`} fill="none" size={46} on={() => act({ type: 'load', load: s.draft.load! + move.step })} testID="load-more" /></View>}
          <Main say="Log" sub={large ? undefined : s.draft.load === null ? loadText(null, '') : `${s.draft.reps} × ${s.draft.load}`} on={log} style={flex()} />
        </View>
      </View>
    </View>
  );
}
