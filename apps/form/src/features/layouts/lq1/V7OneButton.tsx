// 7. One button. A single large button under the thumb runs everything, one thing at a time: start, three checks, lift,
// log. It never moves. Numbers change by sliding a ruler just above it.
// New here: a check before the first lift of each exercise, one point at a time, like a pilot's.
import { useEffect, useRef, useState } from 'react';
import { PanResponder, View } from 'react-native';
import { goOn, halfDone, headline, Icon, leftLine, Main, Others, Person, Quiet, Round, Sheet, Stages, Swap, T, Tap, Undo, useCue, useFlow, useLog } from './kit';
import { against, clock, moveOf, PLANS, restLeft, setText, totalSets, doneSets } from './model';
import { at, bg, box, css, flex, glide, high, least, pad, rad, row, up, wide, Z } from './tokens';

export function OneButton() { return <Stages open={<Thumb />} work={<Thumb />} />; }

function Thumb() {
  const { s, act, skin, top, bottom, short, now } = useFlow(), { move, cue, say, sets, done } = useCue(), log = useLog(), work = s.stage === 'work', half = halfDone(s), left = restLeft(s, now);
  // Check the three cues once, lift, then log. Later sets of the same exercise go straight to the lift.
  const [step, setStep] = useState<{ move: string; set: number; at: 'check' | 'lift' | 'log' }>({ move: s.at, set: done, at: done ? 'lift' : 'check' });
  const here = step.move === s.at && step.set === done ? step.at : done ? 'lift' : 'check', go = (to: typeof step.at) => setStep({ move: s.at, set: done, at: to });
  const checked = here === 'check' ? s.cue : 3;
  useEffect(() => { if (work && here === 'check' && done === 0 && step.move !== s.at) act({ type: 'cue', cue: 0 }); }, [work, here, done, s.at, step.move, act]);
  const press = () => { if (!work) { act({ type: 'start' }); return; } if (here === 'check') { if (s.cue < 2) act({ type: 'cue', cue: s.cue + 1 }); else { go('lift'); act({ type: 'cue', cue: 1 }); } } else if (here === 'lift') go('log'); else log(); };
  const button = !work ? (half ? 'Continue' : 'Start') : here === 'check' ? (s.cue < 2 ? 'Set' : 'Set, lift now') : here === 'lift' ? 'Set done' : `Log ${setText(s.draft)}`, lift = work && here === 'lift';
  return (
    <View style={[flex(), bg(lift ? skin.lift : skin.paper), { paddingTop: top, paddingBottom: bottom }, glide('background-color', Z.slow)]} testID="one-button">
      <View style={[row(4), pad(0, Z.edge), least(48)]}>
        <View style={flex()}><T s={17} w={work ? 'strong' : 'text'} c={work ? 'ink' : 'soft'} lines={1}>{work ? move.name : 'Tuesday'}</T>{work ? <T s={16} c="soft" w="num" lines={1}>Set {done + 1} of {sets} · {doneSets(s)} of {totalSets(s)} done</T> : null}</View>
        {work ? <Round g="close" label="Stop for now" on={() => act({ type: 'leave' })} fill="none" testID="leave" /> : <Quiet say={half ? 'Other options' : 'Change'} icon="swap" fill={false} tone="steel" on={() => act({ type: 'panel', panel: 'change' })} testID="change" />}
      </View>

      <View style={[flex(), pad(short ? 4 : 18, Z.edge + 2)]}>
        {!work ? (
          <>
            <View style={[at({ right: -10, bottom: 0 }), box('62%', '56%')]}><Person at={move.cues[1].at} /></View>
            <T s={(short ? 40 : 54) * skin.hero} w="bold" head>{half ? 'Carry on' : PLANS[s.plan].name}</T><T s={18} w="num" style={up(10)}>{half ? leftLine(s) : headline(s)}</T><Undo where="plan" />
            <View style={[flex(), { justifyContent: 'flex-end' }, wide('60%')]}>{half ? <T s={22} w="strong">{goOn(s)}</T> : s.slots.map((x) => <T key={x.id} s={17} style={up(4)}>{moveOf(x.id).name}</T>)}</View>
          </>
        ) : here === 'log' ? (
          <View style={[flex(), { justifyContent: 'center' }]}><T s={17} c="soft">{against(s.draft, move)}</T><Swap id={setText(s.draft)} from="none"><T s={(short ? 76 : 104) * skin.hero} w="num" tight>{s.draft.reps}</T></Swap><T s={24} w="num" c="soft">{s.draft.load === null ? 'reps, bodyweight' : `reps at ${s.draft.load} ${move.unit}`}</T></View>
        ) : (
          <>
            <Swap id={`${s.at}${here}${say}`} far={18}>
              <View style={[row(8), least(30)]}>{here === 'check' ? <T s={17} w="strong" c="liveInk">Check {s.cue + 1} of 3</T> : left ? <T s={17} w="num" c="soft">Rest {clock(left)}</T> : <T s={17} w="strong" c="soft">Lift {s.draft.load === null ? `${s.draft.reps} reps` : setText(s.draft)}</T>}</View>
              <T s={(short ? 42 : 56) * skin.hero} w="bold">{say}</T><T s={19} c="soft" style={up(12)}>{cue.more}</T>
            </Swap>
            <View style={[flex(), { minHeight: 60 }]}><View style={[at({ left: '24%', right: -20, top: 0, bottom: -8 })]}><Person /></View></View>
          </>
        )}
      </View>

      <View style={[pad(0, Z.edge), least(short ? 78 : 104), { justifyContent: 'flex-end' }]}>
        {!work ? null : here === 'check' ? (
          <View style={row(8)}>{move.cues.map((c, i) => <Tap key={c.when} label={`${c.when}: ${c.say}`} on={() => act({ type: 'cue', cue: i })} style={[flex(), row(8, { justifyContent: 'center' }), rad(24), least(48), i < checked ? bg(skin.tint) : null]}>{i < checked ? <Icon g="check" size={18} c="steel" /> : <View style={[box(9), rad(5), bg(i === s.cue ? skin.live : skin.line)]} />}<T s={16} w={i === s.cue ? 'strong' : 'text'} c={i <= s.cue ? 'ink' : 'soft'}>{c.when}</T></Tap>)}</View>
        ) : here === 'lift' ? (
          <View style={row(8, { justifyContent: 'space-between' })}><Undo where="log" say={false} />{s.undo?.where === 'log' ? null : <Quiet say="Check again" icon="back" fill={false} on={() => { go('check'); act({ type: 'cue', cue: 0 }); }} />}<Quiet say="Another way" icon="words" fill={false} on={() => act({ type: 'words' })} testID="words" /></View>
        ) : <View style={row(14)}><Ruler of="reps" />{s.draft.load === null ? null : <Ruler of="load" />}</View>}
      </View>

      <View style={[pad(0, Z.edge), up(12)]}>
        <Main say={button} on={press} tall={short ? 70 : 88} s={23} />
      </View>
      <Sheet open={s.panel === 'change'} title={half ? 'Not carrying on?' : 'Something else today?'} onClose={() => act({ type: 'panel', panel: null })}><Others /></Sheet>
    </View>
  );
}

/** A number on a ruler: slide it, or tap either side of the mark. */
function Ruler({ of }: { of: 'reps' | 'load' }) {
  const { s, act, skin } = useFlow(), m = moveOf(s.at), by = of === 'load' ? m.step : 1, value = (of === 'load' ? s.draft.load : s.draft.reps) ?? 0, live = useRef({ value, by }), from = useRef(0); live.current = { value, by };
  const put = useRef((n: number) => { if (n !== live.current.value) act(of === 'load' ? { type: 'load', load: n } : { type: 'reps', reps: n }); }).current, GAP = 15;
  const pan = useRef(PanResponder.create({ onStartShouldSetPanResponder: () => true, onMoveShouldSetPanResponder: () => true, onPanResponderTerminationRequest: () => false, onPanResponderGrant: () => { from.current = live.current.value; }, onPanResponderMove: (_, g) => put(from.current - Math.round(g.dx / GAP) * live.current.by),
    onPanResponderRelease: (e, g) => { if (Math.abs(g.dx) < 5) put(live.current.value + (e.nativeEvent.locationX > 80 ? 1 : -1) * live.current.by); } })).current;
  return (
    <View style={flex()} accessibilityRole="adjustable" accessibilityLabel={of === 'load' ? `Weight, ${value} ${m.unit}` : `Reps, ${value}`} accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={(e) => put(value + (e.nativeEvent.actionName === 'increment' ? 1 : -1) * by)} testID={`ruler-${of}`}>
      <T s={16} c="soft">{of === 'load' ? `Weight ${value} lb` : `Reps ${value}`}</T>
      <View {...pan.panHandlers} style={[high(52), rad(18), bg(skin.tint), { overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }, up(4), css({ cursor: 'ew-resize', touchAction: 'none' })]}>
        <View pointerEvents="none" style={[row(GAP - 2, { justifyContent: 'center' })]}>{Array.from({ length: 13 }, (_, i) => { const n = value / by + i - 6; return <View key={i} style={[box(2, n % 5 === 0 ? 24 : 12), rad(1), bg(n < 0 ? skin.clear : skin.steel)]} />; })}</View>
        <View pointerEvents="none" style={[at({ top: 6, bottom: 6 }), { width: 4 }, rad(2), bg(skin.live)]} />
      </View>
    </View>
  );
}
