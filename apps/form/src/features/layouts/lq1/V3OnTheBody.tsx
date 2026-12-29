// 3. Cues on the body. The person stands in the middle of the screen and each cue hangs on the part it is about. Tap a
// point to bring its cue forward; drag to turn the person.
// New here: after a set, say where you felt it, and the next cue follows from that.
import { useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import type { Places } from './figure/figureProps';
import { goOn, halfDone, headline, leftLine, Main, Marks, Others, Person, Quiet, RestLine, Round, Sheet, Stages, Swap, T, Tap, Undo, useCue, useFlow, useLog } from './kit';
import { against, moveOf, planText, PLANS, type MoveId } from './model';
import { at, bg, box, css, edge, flex, glide, high, least, pad, rad, row, up, SP, Z } from './tokens';

/** Where a set can be felt: the muscles it is for, and the answers that bring the cue back in other words. */
const FELT: Record<MoveId, readonly { say: string; good: boolean }[]> = {
  'back-squat': [{ say: 'Thighs and glutes', good: true }, { say: 'Mostly my back', good: false }, { say: 'Not sure', good: false }],
  'bench-press': [{ say: 'Chest and arms', good: true }, { say: 'Mostly my shoulders', good: false }], 'bent-over-row': [{ say: 'Upper back', good: true }, { say: 'Mostly my arms', good: false }],
  'reverse-lunge': [{ say: 'Front leg', good: true }, { say: 'Mostly the back leg', good: false }], 'push-up': [{ say: 'Chest and arms', good: true }, { say: 'Not sure', good: false }],
};

/** The close picture ends softly where the words begin. */
const soften = css({ maskImage: 'linear-gradient(#0000, #000 26px, #000 84%, #0000)', WebkitMaskImage: 'linear-gradient(#0000, #000 26px, #000 84%, #0000)' });

export function OnTheBody({ close }: { /** The camera moves in on the part the cue is about. */ close?: boolean }) { return <Stages open={<Open close={close} />} work={<Work close={close} />} />; }

function Open({ close }: { close?: boolean }) {
  const { s, act, skin, top, bottom, short, large } = useFlow(), half = halfDone(s), [seen, setSeen] = useState<MoveId>(s.at), shown = s.slots.some((x) => x.id === seen) ? seen : s.at, move = moveOf(shown);
  return (
    <View style={[flex(), { paddingTop: top, paddingBottom: bottom }]} testID="body-open">
      <View style={pad(0, Z.edge)}>
        <View style={[row(8, { justifyContent: 'space-between' }), least(48)]}><T c="soft">{half ? PLANS[s.plan].name : 'Tuesday'}</T><Quiet say={half ? 'Other options' : 'Change'} icon="swap" fill={false} tone="steel" on={() => act({ type: 'panel', panel: 'change' })} testID="change" /></View>
        <T s={(short ? 32 : 40) * skin.hero} w="bold" head>{half ? 'Carry on?' : PLANS[s.plan].name}</T><T s={18} w="num" style={up(6)}>{half ? leftLine(s) : headline(s, large)}</T><Undo where="plan" />
      </View>
      <View style={[flex(), { minHeight: SP.personTall }, close ? soften : null]}><Person move={shown} at={move.cues[1].at} near={close ? move.cues[1].spot : null} turns /></View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={[pad(0, Z.edge), row(8)]}>
        {s.slots.map((x) => { const on = x.id === shown, m = moveOf(x.id); return <Tap key={x.id} label={`${m.name}, ${planText(m, x.sets)}`} chosen={on} on={() => setSeen(x.id)} style={[rad(skin.round.m), pad(10, 18), on ? bg(skin.panel) : bg(skin.tint), edge(on ? skin.steel : skin.clear, 2), glide('background-color', Z.quick)]}><T s={17} w="strong">{m.name}</T><T s={16} w="num" c="soft">{planText(m, x.sets)}</T></Tap>; })}
      </ScrollView>
      <View style={[pad(0, Z.edge), up(14)]}><Main say={half ? 'Continue' : 'Start'} sub={half ? goOn(s) : undefined} on={() => act({ type: 'start' })} /></View>
      <Sheet open={s.panel === 'change'} title={half ? 'Not carrying on?' : 'Something else today?'} onClose={() => act({ type: 'panel', panel: null })}><Others /></Sheet>
    </View>
  );
}

function Work({ close }: { close?: boolean }) {
  const { s, act, skin, top, bottom, short, w, h, large } = useFlow(), { move, cue, say, sets, done } = useCue(), log = useLog(), [places, setPlaces] = useState<Places>({}), was = useRef(''), [pick, setPick] = useState<'reps' | 'load'>('reps'), [words, setWords] = useState(0);
  const stageTop = top + (short ? 52 : 62) + (large ? 24 : 0), whole = Math.round(h * (short ? 0.44 : 0.51)), stageHigh = words && (close || large) ? Math.min(whole, words - stageTop + 6) : whole, slim = w < 390 || large, told = (p: Places) => { const id = JSON.stringify(p); if (id !== was.current) { was.current = id; setPlaces(p); } };
  const num = pick === 'reps' || s.draft.load === null, by = num ? 1 : move.step, turn = (n: number) => act(num ? { type: 'reps', reps: s.draft.reps + n } : { type: 'load', load: (s.draft.load ?? 0) + n });
  // The line runs from the part of the body to the words about it.
  const spot = places[cue.spot], right = !!spot && spot[0] > w * 0.5, end = words - stageTop + (right ? 11 : -6), foot = right ? w - Z.edge - 7 : Z.edge + 7, middle = spot ? (spot[1] + end) / 2 : 0, asked = s.ask && s.rest ? s.ask : null;
  return (
    <View style={[flex(), { paddingTop: top, paddingBottom: bottom }]} testID="body">
      <View style={[at({ left: 0, right: 0, top: stageTop }), high(stageHigh), close ? soften : null]}><Person turns onPlaces={told} near={close ? cue.spot : null} /></View>
      <View pointerEvents="none" style={at({ left: 0, top: stageTop })}><Svg width={w} height={Math.max(stageHigh, end + 8)}>
        {spot && end > spot[1] + 24 ? <><Path d={right ? `M${spot[0] + 15} ${spot[1]}C${foot} ${spot[1]} ${foot} ${middle - 30} ${foot} ${end}` : `M${spot[0]} ${spot[1] + 15}C${spot[0]} ${middle + 30} ${foot} ${middle - 10} ${foot} ${end}`} stroke={skin.live} strokeWidth={2} fill="none" strokeLinecap="round" /><Circle cx={foot} cy={end} r={4} fill={skin.live} /></> : null}
      </Svg></View>
      <View pointerEvents="box-none" style={at({ left: 0, top: stageTop })}>
        {move.cues.map((c, i) => { const p = places[c.spot], on = i === s.cue; return p && p[1] > -10 && p[1] < stageHigh ? <Tap key={c.when} label={`${c.when}: ${c.say}`} chosen={on} on={() => act({ type: 'cue', cue: i })} testID={`point-${i}`} style={[at({ left: p[0] - 24, top: p[1] - 24 }), box(48), { alignItems: 'center', justifyContent: 'center' }]}><View style={[box(30), rad(15), { alignItems: 'center', justifyContent: 'center' }, on ? bg(skin.live) : [bg(skin.panel), edge(skin.steel, 2)]]}><T s={16} w="num" tight c={on ? 'onLive' : 'ink'}>{i + 1}</T></View></Tap> : null; })}
      </View>

      <View style={[row(4), pad(0, Z.edge), least(48)]}><View style={flex()}><T s={20} w="strong" head lines={1}>{move.name}</T><T s={16} c="soft" lines={1}>{against(s.draft, move)}</T></View><Round g="close" label="Stop for now" on={() => act({ type: 'leave' })} fill="none" testID="leave" /></View>
      <Marks style={{ marginHorizontal: Z.edge, marginTop: SP.near }} />
      <View style={flex()} pointerEvents="none" />
      <View onLayout={(e) => setWords(e.nativeEvent.layout.y)} style={[pad(0, Z.edge), least(short ? 112 : 134)]}>
        <Swap id={`${s.at}${say}`}><T s={16} w="strong" c="liveInk">{cue.when}</T><T s={(short ? 27 : 34) * skin.hero} w="bold">{say}</T><T s={17} c="soft" style={up(4)} lines={2}>{cue.more}</T></Swap>
      </View>
      <View style={[pad(0, Z.edge), least(52)]}>
        {asked ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginRight: -Z.edge }} contentContainerStyle={[row(8), { paddingRight: Z.edge }]}><T s={16} c="soft">{asked.move === s.at ? 'Felt it in' : `${moveOf(asked.move).name}, felt in`}</T>{FELT[asked.move].map((x) => <Quiet key={x.say} small say={x.say} on={() => act({ type: 'held', held: x.good })} testID={`felt-${x.good ? 'good' : 'off'}`} />)}</ScrollView>
        ) : <View style={row(8)}><Quiet small say={s.other ? 'Back to the first wording' : 'Say it another way'} icon="words" fill={false} tone="steel" on={() => act({ type: 'words' })} testID="words" /><Undo where="order" say={false} /></View>}
      </View>
      <RestLine style={pad(0, Z.edge)} empty={<T s={16} c="soft">Set {done + 1} of {sets}</T>} />
      <View style={[row(0), { marginHorizontal: Z.edge }, least(68), rad(34), bg(skin.panel), pad(5, 6), skin.panel === skin.paper ? edge(skin.line, 1.5) : null]}>
        <Round g="minus" label={num ? 'One rep less' : `${by} lb less`} size={slim ? 48 : 52} on={() => turn(-by)} testID="less" />
        <View style={[flex(), row(2, { justifyContent: 'center' })]}>
          <Tap role="radio" chosen={num} label={`${s.draft.reps} reps`} on={() => setPick('reps')} testID="pick-reps" style={[least(52, 50), rad(18), { alignItems: 'center', justifyContent: 'center' }, num ? bg(skin.tint) : null]}><T s={28} w="num" tight>{s.draft.reps}</T></Tap>
          {s.draft.load === null ? <T s={16} c="soft">bodyweight</T> : <><T s={20} c="soft">×</T><Tap role="radio" chosen={!num} label={`${s.draft.load} ${move.unit}`} on={() => setPick('load')} testID="pick-load" style={[least(52, 62), rad(18), { alignItems: 'center', justifyContent: 'center' }, num ? null : bg(skin.tint)]}><T s={28} w="num" tight>{s.draft.load}</T></Tap></>}
        </View>
        <Round g="plus" label={num ? 'One rep more' : `${by} lb more`} size={slim ? 48 : 52} on={() => turn(by)} testID="more" />
        <Main say="Log" icon={slim ? undefined : 'check'} on={log} tall={52} s={18} style={{ marginLeft: SP.near }} />
      </View>
    </View>
  );
}
