// One exercise in the plan. Closed, it is a name over its phrase of dots. Open, the dots glide apart to say every set, and
// the figure shows how it goes; while editing, two dials change the chosen set instead.
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Reanimated from 'react-native-reanimated';
import { Icon } from '../../features/shared/icons';
import { exercise, setsText, weightText, type PlannedMove } from '../session/catalog';
import { useStage } from '../session/stage';
import type { Act } from '../session/useSession';
import { Mover } from './figure';
import { Align, Swell } from './motion';
import { Flow } from './plan-flow';
import { setSize, SetString, stringHeight } from './plan-sets';
import { PLAN as P, SETS } from './plan.tokens';
import { Floor } from './today-floor';
import { C, G, M, R, SIZE } from './tokens';
import { Button, RoundButton, Txt } from './ui';
import { Dial, WideDial } from './workout-dial';

const REPS = { least: 1, most: 50 } as const;
const KG = { least: 0, most: 100 } as const;
const MOST_SETS = 6;

export function MoveRow({ move, index, count, open, editing, canSwap, roomy, act, hold }: {
  move: PlannedMove; index: number; count: number; open: boolean; editing: boolean; canSwap: boolean; roomy: boolean; act: Act; hold: (node: View | null) => void;
}) {
  const { width, fontScale } = useStage();
  const info = exercise(move.exercise);
  const [picked, setPicked] = useState(0);
  const chosen = Math.min(picked, move.sets.length - 1);
  const [down, setDown] = useState(false);
  const { reduceMotion } = useStage();
  const summary = `${setsText(move.sets)}, ${weightText(move)}`;
  const closedWide = move.sets.reduce((sum, set) => sum + setSize(move.exercise, set) + SETS.gap, 0);
  const beside = !roomy && width - G.gutter * 2 - closedWide > P.besideLeast;
  const tall = stringHeight(move, open, fontScale);
  const toggle = () => act({ type: 'open-move', move: open ? null : index });
  return (
    <View ref={hold}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${info.name}, ${summary}`} accessibilityHint={open ? 'Closes it' : editing ? 'Opens it to change' : 'Shows how to do it'} accessibilityState={{ expanded: open }}
        testID={`t06-move-${index}`} onPress={toggle} onPressIn={() => setDown(true)} onPressOut={() => setDown(false)} style={[s.press, open && s.pressOpen]}>
        <Reanimated.View style={[s.wash, { opacity: down ? 1 : 0 }, !reduceMotion && { transitionProperty: 'opacity', transitionDuration: M.press }]} />
      </Pressable>
      <View pointerEvents="none" style={s.name}>
        <Flow style={s.nameRow}>
          <Txt as="lead" style={s.shrink}>{info.name}</Txt>
          <Icon name={open ? 'chevron-up' : 'chevron-down'} size={SIZE.iconSmall} color={C.quiet} />
        </Flow>
      </View>
      {!beside && !open ? <View pointerEvents="none" style={s.below}><Flow><Txt as="small" color={C.quiet}>{summary}</Txt></Flow></View> : null}
      <View pointerEvents="box-none" style={{ height: tall }}>
        <Flow style={s.anchor}>
          <SetString move={move} open={open} chosen={open && editing ? chosen : undefined} onChoose={open && editing ? setPicked : undefined} enter
            onAdd={open && editing && move.sets.length < MOST_SETS ? () => { act({ type: 'edit-sets', move: index, by: 1 }); setPicked(move.sets.length); } : undefined} />
          {beside && !open ? (
            <View pointerEvents="none" style={[s.beside, { left: G.gutter + closedWide + G.m2, height: tall }]}>
              <Txt as="small" color={C.quiet}>{setsText(move.sets)}</Txt>
              <Txt as="small" color={C.quiet}>{weightText(move)}</Txt>
            </View>
          ) : null}
        </Flow>
      </View>
      {open ? (editing
        ? <Change move={move} set={chosen} index={index} count={count} roomy={roomy} act={act} onSets={(sets) => setPicked(Math.min(chosen, sets - 1))} />
        : <HowTo move={move} index={index} canSwap={canSwap} roomy={roomy} act={act} />) : null}
    </View>
  );
}

/** The movement at a good size, the one thing to remember, and the steps. */
function HowTo({ move, index, canSwap, roomy, act }: { move: PlannedMove; index: number; canSwap: boolean; roomy: boolean; act: Act }) {
  const { width, compact } = useStage();
  const info = exercise(move.exercise);
  const tall = compact ? P.figureCompact : P.figure;
  const wide = Math.round(width * (roomy ? 1 : P.figureShare));
  return (
    <View style={s.detail}>
      <View style={{ height: tall }}>
        <Floor width={width} from={width - wide / 2} rows={P.floorRows} style={[s.floor, { top: tall - P.floorTall }]} />
        <Swell style={s.figure}><Mover exerciseId={move.exercise} width={wide} height={tall - P.floorTall + P.feet} floor={false} /></Swell>
        {roomy ? null : <Align x={-G.m6} style={[s.cue, { width: width - wide - G.gutter + G.m4 }]}><Txt as="heading">{info.cue}</Txt></Align>}
      </View>
      {roomy ? <Txt as="heading" style={s.inset}>{info.cue}</Txt> : null}
      <View style={s.steps}>
        {info.steps.map((step, at) => (
          <Align key={step} x={-G.m6} delay={at * M.waveStep * 2} style={s.step}><Txt as="strong">{at + 1}</Txt><Txt style={s.shrink}>{step}</Txt></Align>
        ))}
      </View>
      {canSwap ? <Button small tone="quiet" icon="repeat" label="Swap this exercise" onPress={() => act({ type: 'ask-swap', move: index })} style={s.swap} /> : null}
    </View>
  );
}

/** Two dials for the chosen set, then what can be done with the exercise itself. */
function Change({ move, set, index, count, roomy, act, onSets }: { move: PlannedMove; set: number; index: number; count: number; roomy: boolean; act: Act; onSets: (sets: number) => void }) {
  const { width } = useStage();
  const info = exercise(move.exercise);
  const target = move.sets[set];
  const nudge = (field: 'reps' | 'kg') => (by: 1 | -1) => act({ type: 'edit-set', move: index, set, field, by });
  const kgUnit = target.kg === 0 ? 'bodyweight' : info.each ? 'kg each' : 'kg';
  const step = (by: 1 | -1) => { act({ type: 'edit-move', move: index, by }); act({ type: 'open-move', move: index + by }); };
  const dial = (width - G.gutter * 2 - P.dialGap) / 2;
  return (
    <View style={s.change}>
      {roomy ? (
        <View style={s.wide}>
          <WideDial name="Reps" unit="reps" value={target.reps} {...REPS} onStep={nudge('reps')} />
          <WideDial name="Weight" unit={kgUnit} value={target.kg} {...KG} onStep={nudge('kg')} />
        </View>
      ) : (
        <View style={s.dials}>
          <Dial key={`reps-${set}`} name="Reps" unit="reps" value={target.reps} width={dial} {...REPS} onStep={nudge('reps')} />
          <Dial key={`kg-${set}`} name="Weight" unit={kgUnit} value={target.kg} width={dial} {...KG} onStep={nudge('kg')} />
        </View>
      )}
      <View style={s.tools}>
        <Button small tone="quiet" icon="repeat" label="Swap" onPress={() => act({ type: 'ask-swap', move: index })} />
        {move.sets.length > 1 ? <Button small tone="quiet" icon="minus" label="One set less" onPress={() => { act({ type: 'edit-sets', move: index, by: -1 }); onSets(move.sets.length - 1); }} /> : null}
        <RoundButton icon="chevron-up" label={`Move ${info.name} up`} disabled={index === 0} size={SIZE.buttonSmall} onPress={() => step(-1)} />
        <RoundButton icon="chevron-down" label={`Move ${info.name} down`} disabled={index === count - 1} size={SIZE.buttonSmall} onPress={() => step(1)} />
        <Button small tone="quiet" icon="trash-2" label="Remove" hint={`Takes ${info.name} out of this workout`} onPress={() => act({ type: 'edit-remove', move: index })} />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  shrink: { flexShrink: 1 },
  press: { position: 'absolute', top: -G.m2, left: G.m2, right: G.m2, bottom: -G.m2, minHeight: SIZE.target },
  pressOpen: { bottom: undefined, height: SIZE.target },
  wash: { flex: 1, borderRadius: R.soft, backgroundColor: C.mist },
  name: { paddingHorizontal: G.gutter, marginBottom: G.m2 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: G.m2 },
  below: { paddingHorizontal: G.gutter, marginBottom: G.m2 },
  // Its height never changes, so gliding cannot stretch what hangs from it.
  anchor: { height: StyleSheet.hairlineWidth },
  beside: { position: 'absolute', top: 0, justifyContent: 'center' },
  detail: { marginTop: G.m5, gap: G.m5 },
  floor: { position: 'absolute', left: 0 },
  figure: { position: 'absolute', right: 0, top: 0, transformOrigin: '50% 95%' },
  cue: { position: 'absolute', left: G.gutter, top: G.m4 },
  inset: { paddingHorizontal: G.gutter },
  steps: { paddingHorizontal: G.gutter, gap: G.m2 },
  step: { flexDirection: 'row', gap: G.m3 },
  swap: { alignSelf: 'flex-start', marginLeft: G.gutter },
  change: { paddingHorizontal: G.gutter, marginTop: G.m5, gap: G.m6 },
  dials: { flexDirection: 'row', justifyContent: 'space-between' },
  wide: { gap: G.m4 },
  tools: { flexDirection: 'row', flexWrap: 'wrap', gap: G.m2 },
});
