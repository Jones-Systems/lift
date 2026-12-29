// 7. One button. A single large button under the thumb runs everything, one thing at a time: start, three checks, lift,
// log. It never moves. Numbers change by sliding a ruler just above it.
// New here: a check before the first lift of each exercise, one point at a time, like a pilot's.
import { useEffect, useRef, useState } from 'react';
import { PanResponder, View } from 'react-native';
import { goOn, halfDone, Icon, Main, Others, Person, Quiet, Round, Sheet, Stages, Swap, T, Tap, Undo, useCue, useFlow, useLog } from './kit';
import { against, clock, doneSets, isDone, minutesLeft, minutesOf, moveOf, PLANS, restLeft, setText, totalSets } from './model';
import { at, bg, box, css, flex, glide, high, least, pad, rad, row, under, up, SP, Z } from './tokens';

export function OneButton({ tide }: { /** A calm colour stands behind the button and rises over the whole screen for the lift. */ tide?: boolean }) { return <Stages open={<Thumb tide={tide} />} work={<Thumb tide={tide} />} />; }

function Thumb({ tide }: { tide?: boolean }) {
  const { s, act, skin, top, bottom, short, now, h, calm, large } = useFlow(), { move, cue, say, sets, done } = useCue(), log = useLog(), work = s.stage === 'work', half = halfDone(s), left = restLeft(s, now);
  // Check the three cues once, lift, then log. Later sets of the same exercise go straight to the lift.
  const [step, setStep] = useState<{ move: string; set: number; at: 'check' | 'lift' | 'log' }>({ move: s.at, set: done, at: done ? 'lift' : 'check' });
  const here = step.move === s.at && step.set === done ? step.at : done ? 'lift' : 'check', go = (to: typeof step.at) => setStep({ move: s.at, set: done, at: to });
  const checked = here === 'check' ? s.cue : 3;
  useEffect(() => { if (work && here === 'check' && done === 0 && step.move !== s.at) act({ type: 'cue', cue: 0 }); }, [work, here, done, s.at, step.move, act]);
  const press = () => { if (!work) { act({ type: 'start' }); if (here === 'check') act({ type: 'cue', cue: 0 }); return; } if (here === 'check') { if (s.cue < 2) act({ type: 'cue', cue: s.cue + 1 }); else { go('lift'); act({ type: 'cue', cue: 1 }); } } else if (here === 'lift') { if (left) act({ type: 'rested' }); else go('log'); } else log(); };
  const button = !work ? (half ? 'Continue' : 'Start') : here === 'check' ? (s.cue < 2 ? 'Got it' : 'Got it, lift now') : here === 'lift' ? (left ? `Start set ${done + 1}` : 'Set done') : `Log ${setText(s.draft)}`, lift = work && here === 'lift' && !left, zone = short ? 78 : 104, tall = short ? 70 : 88, low = bottom + tall + Z.lip + (work ? zone + 18 : 18);
  return (
    <View style={[flex(), { paddingTop: top, paddingBottom: bottom }]} testID="one-button">
      {tide ? <View pointerEvents="none" style={[at({ left: 0, right: 0, bottom: 0 }), bg(skin.lift), high(lift ? h : low), { borderTopLeftRadius: lift ? 0 : skin.round.l, borderTopRightRadius: lift ? 0 : skin.round.l }, calm ? null : glide('height, border-radius', Z.slow)]} /> : null}
      <View style={[row(4), pad(0, Z.edge), least(48)]}>
        <View style={flex()}><T s={17} w={work ? 'strong' : 'text'} c={work ? 'ink' : 'soft'} lines={1}>{work ? move.name : half ? PLANS[s.plan].name : 'Tuesday'}</T>{work ? <T s={16} c="soft" w="num" lines={1}>Set {done + 1} of {sets} · {doneSets(s)} of {totalSets(s)} done</T> : null}</View>
        {work ? <Round g="close" label="Stop for now" on={() => act({ type: 'leave' })} fill="none" testID="leave" /> : <Quiet say={half ? 'Other options' : 'Change'} icon="swap" fill={false} tone="steel" on={() => act({ type: 'panel', panel: 'change' })} testID="change" />}
      </View>

      <View style={[flex(), pad(short ? 4 : 18, Z.edge + 2), tide ? { paddingBottom: work ? 24 : 30 } : null]}>
        {!work ? (
          <>
            <View style={row(10, { alignItems: 'baseline' })}><T s={short ? 124 : 172} w="num" tight>{half ? minutesLeft(s) : minutesOf(s.slots)}</T><T s={26} w="strong" c="soft">{half ? 'min left' : 'min'}</T></View>
            <T s={(short ? 34 : 41) * skin.hero} w="bold" head>{half ? goOn(s) : PLANS[s.plan].name}</T>{half ? <T s={18} c="soft" style={up(6)}>{doneSets(s)} of {totalSets(s)} sets done</T> : null}<Undo where="plan" />
            <View style={[flex(), { justifyContent: 'flex-end' }]}>{s.slots.map((x) => { const over = isDone(s, x.id), on = x.id === s.at; return <View key={x.id} style={row(10, { alignItems: 'baseline' })}><T s={short ? 20 : 24} w="strong" c={over ? 'soft' : on ? 'ink' : 'steel'}>{moveOf(x.id).name}</T><T s={16} w="num" c="soft">{over ? 'done' : `${x.sets} sets`}</T></View>; })}</View>
          </>
        ) : here === 'log' ? (
          <View style={flex()}>
            <T s={(short ? 34 : 44) * skin.hero} w="bold">As planned?</T><T s={19} c="soft" style={up(8)}>Slide a number if it was different.</T><T s={17} c="soft" style={up(2)}>{against(s.draft, move)}</T>
            <View style={[flex(), row(14, { alignItems: 'flex-end' }), tide ? null : under(64 - zone)]}>{([['reps', s.draft.reps, 'reps'], ['load', s.draft.load, move.unit]] as const).map(([of, n, unit]) => <View key={of} style={flex()}>{n === null ? <T s={24} w="strong">bodyweight</T> : <><Swap id={n} far={8}><T s={short ? 64 : 88} w="num" tight>{n}</T></Swap><T s={18} c="soft">{unit}</T></>}</View>)}</View>
          </View>
        ) : (
          <>
            <Swap id={`${s.at}${here}${say}`} far={18}>
              <View style={[row(8), least(30)]}>{here === 'check' ? <T s={17} w="strong" c="liveInk">Check {s.cue + 1} of 3</T> : left ? <T s={24} w="num" even>Rest {clock(left)}</T> : <T s={17} w="strong" c="soft">Lift {s.draft.load === null ? `${s.draft.reps} reps` : setText(s.draft)}</T>}</View>
              <T s={(short ? 42 : large ? 46 : 56) * skin.hero} w="bold">{say}</T><T s={19} c="soft" style={up(12)}>{cue.more}</T>
            </Swap>
            <View style={[flex(), { minHeight: SP.personLow }]}><View style={[at({ left: SP.pastText, right: SP.outEdge, top: 0, bottom: SP.outNear })]}><Person /></View></View>
          </>
        )}
      </View>

      <View style={[pad(0, Z.edge), work ? least(zone) : null, { justifyContent: 'flex-end' }]}>
        {!work ? null : here === 'check' ? (
          <View style={row(8)}>{move.cues.map((c, i) => <Tap key={c.when} label={`${c.when}: ${c.say}`} on={() => act({ type: 'cue', cue: i })} style={[flex(), row(8, { justifyContent: 'center' }), rad(24), least(48), i < checked ? bg(skin.tint) : null]}>{i < checked ? <Icon g="check" size={18} c="steel" /> : <View style={[box(9), rad(5), bg(i === s.cue ? skin.live : skin.line)]} />}<T s={16} w={i === s.cue ? 'strong' : 'text'} c={i <= s.cue ? 'ink' : 'soft'}>{c.when}</T></Tap>)}</View>
        ) : here === 'lift' ? (
          <View style={row(8, { justifyContent: 'space-between' })}><Undo where="log" say={false} />{s.undo?.where === 'log' ? null : <Quiet say="Check again" icon="back" fill={false} on={() => { go('check'); act({ type: 'cue', cue: 0 }); }} />}<Quiet say="Another way" icon="words" fill={false} on={() => act({ type: 'words' })} testID="words" /></View>
        ) : <View style={row(14)}><Ruler of="reps" />{s.draft.load === null ? null : <Ruler of="load" />}</View>}
      </View>

      <View style={[pad(0, Z.edge), up(12)]}>
        <Main say={button} on={press} tall={tall} s={23} />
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
      <View {...pan.panHandlers} style={[high(52), rad(18), bg(skin.tint), { overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }, up(4), css({ cursor: 'ew-resize', touchAction: 'none' })]}>
        <View pointerEvents="none" style={[row(GAP - 2, { justifyContent: 'center' })]}>{Array.from({ length: 13 }, (_, i) => { const n = value / by + i - 6; return <View key={i} style={[box(2, n % 5 === 0 ? 24 : 12), rad(1), bg(n < 0 ? skin.clear : skin.steel)]} />; })}</View>
        <View pointerEvents="none" style={[at({ top: SP.snug, bottom: SP.snug }), { width: SP.bar }, rad(2), bg(skin.live)]} />
      </View>
    </View>
  );
}
