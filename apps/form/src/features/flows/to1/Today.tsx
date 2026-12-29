// Today starts from time. The question and the ruler stay put; the list under them keeps every movement in its place and
// shows what stays, what gets shorter and what waits for another day.
import { useEffect, useRef, type Dispatch } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { cuesOf } from '../../../variants/d/moves';
import { Figure, preloadFigure } from './figure/Figure';
import {
  clock, count, current, doneCount, FULL, kept, lineMinutes, listOf, minutesLeft, optionOf, OPTIONS, planOf, PLANNED, repWords, setWords, SWAP, totalOf, upper, warmUp, type Action, type Line, type State,
} from './model';
import { Ruler } from './Ruler';
import { c, d, ms, tones } from './tokens';
import { Button, Credit, Enter, Grow, Stepper, Txt, useBig, useCalm, useRoom } from './ui';

type Props = { state: State; act: Dispatch<Action>; now: number };
const day = (now: number) => new Date(now).toLocaleDateString('en-US', { weekday: 'long' });

export function Today(props: Props) { return props.state.session ? <Paused {...props} /> : <Choose {...props} />; }

function Choose({ state, act, now }: Props) {
  const room = useRoom(), large = useBig(), plan = planOf(state), sum = totalOf(state), over = sum - state.time, warm = warmUp(plan, state.time), n = kept(plan).length;
  const scroller = useRef<ScrollView | null>(null), view = useRef({ y: 0, high: 0 }), places = useRef<Partial<Record<string, { y: number; high: number }>>>({});
  useEffect(() => { const id = setTimeout(preloadFigure, 700); return () => clearTimeout(id); }, []);
  // An opened movement comes fully into view, moving the list no further than it has to.
  useEffect(() => {
    if (!state.open) return undefined;
    const id = setTimeout(() => { const at = places.current[state.open!], v = view.current; if (!at) return; const end = at.y + at.high + d.x8; if (end > v.y + v.high || at.y < v.y) scroller.current?.scrollTo({ y: Math.max(0, Math.min(at.y, end - v.high)), animated: true }); }, ms.move + 60);
    return () => clearTimeout(id);
  }, [state.open]);
  const high = Math.max(room.tall ? d.row : d.rowShort, Math.min(d.rowMost, (room.height - room.top - room.bottom - d.around - (warm ? d.warm : 0) - (plan.length - n) * d.rowOut) / Math.max(1, n)));
  const edited = !!state.note || state.last !== null, fitted = state.note?.kind === 'fit';
  const top = (
    <View style={s.gutter}>
      <Txt color={c.soft}>{`${day(now)}, whole body strength`}</Txt>
      <Txt role="title" accessibilityRole="header" style={s.title}>How long have you got?</Txt>
      <Ruler plan={plan} time={state.time} open={state.open} onTime={(time) => act({ type: 'time', time })} />
      <View style={s.status}>
        <Txt testID="to1-status" accessibilityLiveRegion="polite" strong={over > 0} color={over > 0 ? c.accent : c.ink} style={s.fill}>
          {fitted ? `Back to ${sum} minutes, done by ${clock(now + sum * 60_000)}.` : !n ? 'Nothing left in. Add a movement back.' : over > 0 ? `${sum} minutes. That’s ${over} over.` : `${sum < state.time ? `${sum} minutes, ` : ''}${sum < state.time ? count(n, 'movement') : upper(count(n, 'movement'))}. Done by about ${clock(now + sum * 60_000)}.`}
        </Txt>
        {over > 0 && n ? <Button kind="soft" label={`Fit to ${state.time}`} testID="to1-fit" onPress={() => act({ type: 'fit' })} />
          : fitted || state.note?.kind === 'reset' ? <Button end kind="plain" label="Undo" testID="to1-undo-fit" onPress={() => act({ type: 'undo' })} />
            : edited ? <Button end kind="plain" label="Reset" testID="to1-reset" hint="Goes back to the suggestion for this length" onPress={() => act({ type: 'reset' })} /> : null}
      </View>
    </View>
  );
  const list = (
    <View>
      {warm ? <View style={[s.warm, s.gutter]}><Txt color={c.soft}>{`Warm-up, ${warm} min`}</Txt></View> : null}
      {plan.map((line) => <View key={line.row} onLayout={(e) => { places.current[line.row] = { y: e.nativeEvent.layout.y, high: e.nativeEvent.layout.height }; }}><Row line={line} state={state} act={act} high={high} /></View>)}
      {state.open ? <View style={s.gutter}><Credit /></View> : null}
    </View>
  );
  return (
    <View style={[s.fill, { paddingTop: room.top }]}>
      {large ? null : top}
      <ScrollView ref={scroller} style={s.fill} contentContainerStyle={s.list} scrollEventThrottle={32} onLayout={(e) => { view.current.high = e.nativeEvent.layout.height; }} onScroll={(e) => { view.current.y = e.nativeEvent.contentOffset.y; }}>{large ? top : null}{list}</ScrollView>
      <View style={[s.foot, { paddingBottom: room.bottom }]}>
        {n ? <Button label={state.time === FULL && sum === FULL ? 'Go with the full session' : `Go with ${sum} minutes`} testID="to1-go" onPress={() => act({ type: 'check' })} /> : null}
      </View>
    </View>
  );
}

function Row({ line, state, act, high }: { /** Fewer movements get more room each. */ high: number; line: Line; state: State; act: Dispatch<Action> }) {
  const o = optionOf(line), note = state.note?.rows.includes(line.row) ? state.note : null, open = state.open === line.row, other = SWAP[line.option], large = useBig();
  const instead = line.option === 'pushup' ? 'Instead of bench press' : '';
  if (!line.sets) return (
    <Grow><View testID={`to1-out-${line.row}`} style={[s.row, s.rowOut, s.gutter]}>
      <Txt color={c.faint} style={s.fill}><Txt color={c.faint} style={s.struck}>{OPTIONS[line.row].name}</Txt>{note?.kind === 'out' ? '  Left out' : '  Not today'}</Txt>
      {note?.kind === 'out' ? <Button end kind="plain" label="Undo" testID={`to1-undo-${line.row}`} onPress={() => act({ type: 'undo' })} /> : <Button end kind="plain" label="Add" hint={`Puts ${o.name.toLowerCase()} back in today`} testID={`to1-add-${line.row}`} onPress={() => act({ type: 'in', row: line.row })} />}
    </View></Grow>
  );
  const less = line.sets < PLANNED[line.row];
  return (
    <Grow style={open ? s.open : null}>
      <View style={[s.row, s.gutter, { minHeight: high }]}>
        <Pressable testID={`to1-row-${line.row}`} accessibilityRole="button" accessibilityState={{ expanded: open }} aria-expanded={open} accessibilityLabel={`${o.name}, ${setWords(line)}, ${repWords(o)}, ${lineMinutes(line)} minutes`} accessibilityHint={open ? 'Closes the details' : 'Shows how to do it, and lets you change it'} onPress={() => act({ type: 'open', row: line.row })} style={({ pressed }) => [s.fill, s.rowText, pressed && s.pressed]}>
          <View style={s.nameLine}><Txt role="name">{o.name}</Txt>{instead && !large ? <Txt role="small" color={c.green}>{instead}</Txt> : null}</View>
          <Txt color={c.soft}><Txt strong={less || note?.kind === 'fit'} color={note?.kind === 'fit' ? c.green : less ? c.ink : c.soft}>{setWords(line)}</Txt>{`, ${repWords(o)}`}</Txt>
        </Pressable>
        {note && (note.kind === 'in' || note.kind === 'swap') ? <Button end kind="plain" label="Undo" testID={`to1-undo-${line.row}`} onPress={() => act({ type: 'undo' })} /> : (
          <Pressable testID={`to1-more-${line.row}`} accessible={false} tabIndex={-1} onPress={() => act({ type: 'open', row: line.row })} style={s.mins}><Txt color={c.soft}>{`${lineMinutes(line)} min`}</Txt><View style={[s.chevron, open && s.chevronUp]} /></Pressable>
        )}
      </View>
      {open ? <Detail line={line} act={act} other={other ? OPTIONS[other] : null} /> : null}
    </Grow>
  );
}

function Detail({ line, act, other }: { line: Line; act: Dispatch<Action>; other: (typeof OPTIONS)[keyof typeof OPTIONS] | null }) {
  const o = optionOf(line), calm = useCalm(), large = useBig(), room = useRoom(), free = line.option === 'lunge-free';
  const swap = !other ? '' : line.row === 'press' ? `Do ${line.option === 'press' ? 'push-ups' : 'bench press'} instead` : free ? 'Use dumbbells' : 'Go without dumbbells';
  return (
    <View testID={`to1-detail-${line.row}`}>
      <View style={[s.controls, large && s.stack, s.gutter]}>
        <Stepper testID="to1-sets" style={large ? null : s.sets} value={`${line.sets}`} label={line.sets === 1 ? 'set' : 'sets'} less="One set less" more="One set more" canLess={line.sets > 1} canMore={line.sets < 5} onChange={(by) => act({ type: 'sets', row: line.row, by })} />
        <Button kind="plain" label="Leave out today" testID={`to1-leave-${line.row}`} onPress={() => act({ type: 'out', row: line.row })} />
      </View>
      <Figure move={o.move} free={free} tone={tones.quiet} reps={calm ? 0 : 2} label={`${o.name}, shown by a 3D figure`} style={room.tall ? s.stage : s.stageShort} />
      <View style={[s.gutter, s.cues]}>
        {cuesOf(o.move).slice(0, 2).map((cue) => <Txt key={cue}>{`${cue}.`}</Txt>)}
        {swap ? <Button kind="plain" label={swap} testID={`to1-swap-${line.row}`} style={s.start} onPress={() => act({ type: 'swap', row: line.row })} /> : null}
      </View>
    </View>
  );
}

/** Coming back after an interruption: where you were, and three honest ways on. */
function Paused({ state, act, now }: Props) {
  const room = useRoom(), w = state.session!, line = current(w), done = doneCount(w), left = minutesLeft(w), sets = w.logged.length, all = kept(w.plan).reduce((n, l) => n + l.sets, 0);
  return (
    <Enter style={[s.fill, { paddingTop: room.top }]}>
      <ScrollView style={s.fill} contentContainerStyle={s.list}>
        <View style={s.gutter}>
          <Txt color={c.soft}>{`${day(now)}, whole body strength`}</Txt>
          <Txt role="title" accessibilityRole="header" style={s.title}>Workout paused</Txt>
          <Txt role="lead" style={s.lead}>{line ? `${w.warmed ? `Next is ${optionOf(line).name.toLowerCase()}, set ${(done[line.row] ?? 0) + 1} of ${line.sets}.` : 'Next is the warm-up.'} About ${left} minutes to go, so done by ${clock(now + left * 60_000)}.` : ''}</Txt>
          <Txt color={c.soft} style={s.lead}>{sets ? `${upper(count(sets, 'set'))} of ${all} saved so far.` : 'No sets logged yet.'}</Txt>
        </View>
        {kept(w.plan).map((l) => { const n = done[l.row] ?? 0; return (
          <View key={l.row} style={[s.row, s.gutter]}><View style={s.fill}><Txt role="name" color={n >= l.sets ? c.faint : c.ink}>{optionOf(l).name}</Txt><Txt color={c.soft}>{n >= l.sets ? 'Done' : n ? `${n} of ${l.sets} sets done` : `${l.sets} ${l.sets === 1 ? 'set' : 'sets'} to do`}</Txt></View></View>
        ); })}
      </ScrollView>
      <View style={[s.foot, { paddingBottom: room.bottom }]}>
        <Button label="Carry on" testID="to1-resume" onPress={() => act({ type: 'resume' })} />
        <View style={s.pair}><Button kind="plain" label="I have less time now" testID="to1-paused-less" onPress={() => act({ type: 'ask' })} />{sets ? <Button kind="plain" label="Finish here" testID="to1-finish" onPress={() => act({ type: 'finish', now })} /> : <Button kind="plain" label="Call it off" testID="to1-cancel" onPress={() => act({ type: 'restart' })} />}</View>
      </View>
    </Enter>
  );
}
export const leftOut = (state: State): string => listOf(planOf(state).filter((l) => !l.sets).map((l) => OPTIONS[l.row].name.toLowerCase()));

const s = StyleSheet.create({
  fill: { flex: 1 }, gutter: { paddingHorizontal: d.gutter }, title: { paddingTop: d.x4, paddingBottom: d.x16 }, lead: { paddingBottom: d.x12 },
  status: { minHeight: d.status, flexDirection: 'row', alignItems: 'center', gap: d.x12 },
  list: { paddingTop: d.x4, paddingBottom: d.x16 }, warm: { paddingVertical: d.x6 },
  row: { minHeight: d.row, flexDirection: 'row', alignItems: 'center', gap: d.x12 }, rowOut: { minHeight: d.rowOut }, rowText: { paddingVertical: d.x8 }, nameLine: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', columnGap: d.x10 },
  struck: { textDecorationLine: 'line-through' }, mins: { minHeight: d.target, flexDirection: 'row', alignItems: 'center', gap: d.x10 },
  chevron: { width: d.x8, height: d.x8, borderRightWidth: d.bandGap, borderBottomWidth: d.bandGap, borderColor: c.soft, transform: [{ rotate: '45deg' }], marginTop: -d.x4 }, chevronUp: { transform: [{ rotate: '225deg' }], marginTop: d.x4 },
  pressed: { opacity: d.press }, open: { paddingBottom: 0 }, controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingBottom: d.x12 }, stack: { flexDirection: 'column', alignItems: 'stretch' }, sets: { width: d.stepper * 2 + d.value + d.x24 },
  stage: { height: d.stage }, stageShort: { height: d.stageShort }, cues: { paddingTop: d.x12, gap: d.x4 }, start: { alignSelf: 'flex-start' },
  foot: { paddingHorizontal: d.gutter, paddingTop: d.x8 }, pair: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
});
