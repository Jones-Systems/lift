// Doing a set: the name and cue on top, the moving figure you can turn, two arcs of light to set, one big button to log.
import { useRef, useState } from 'react';
import { View, type GestureResponderEvent } from 'react-native';
import { EXERCISES } from '../t09t10core/data';
import { useSheet } from '../t09t10core/sheet';
import { useStage } from '../t09t10core/stage';
import { logKey, repsText, setText, useDemo, type Session } from '../t09t10core/store';
import { BodyweightMoon, Dial, dialHeight } from './WorkoutDial';
import { HowTo, Room } from './WorkoutParts';
import { Btn, Figure, Halo, Icon, Txt, useScale10 } from './kit';
import { areaLight, g, k, size10 } from './kit.tokens';
import { dt, live, tint, w } from './Workout.tokens';

const roundUp = (value: number, to: number) => Math.ceil(value / to) * to;

export function SetBody({ session, turned, onTurned }: { session: Session; turned: boolean; onTurned: () => void }) {
  const { act } = useDemo();
  const { openSheet } = useSheet();
  const { width, compact } = useStage();
  const { large } = useScale10();
  const entry = session.items[session.ex];
  const exercise = EXERCISES[entry.exerciseId];
  const color = areaLight[exercise.area];
  const { draft } = session;
  const plan = entry.sets[session.set];
  const logged = session.log[logKey(entry, session.set)];
  const inner = width - size10.gutter * 2;
  const dial = large ? Math.min(compact ? dt.largeCompact : dt.large, inner - live.minFigure + 24) : Math.min(dt.maxWidth, (compact ? inner + 16 : inner - 12) / 2);
  const [room, setRoom] = useState<number>(live.minFigure);
  // A wall stands on the right of its move, so the button steps over to the other side.
  const beside = !!exercise.clip.prop && !compact;
  const howTo = () => openSheet({ title: exercise.name, body: <HowTo exerciseId={exercise.id} /> });

  // On a small phone with the largest text the reps come before the cue, so they are reachable without scrolling.
  const brief = large && compact;
  const words = (
    <View style={w.words}>
      <View style={w.setLine} accessible accessibilityRole="text" accessibilityLiveRegion="polite">
        <Txt role="strong" color={color}>Set {session.set + 1} of {entry.sets.length}</Txt>
        {logged ? <><Icon name="circle-check" size={size10.iconSmall} color={color} /><Txt role="strong" color={color}>logged</Txt></> : null}
      </View>
      <Txt role={compact && !large ? 'heading' : 'title'} heading>{exercise.name}</Txt>
      {brief ? null : <Txt color={g.soft}>{exercise.cue}</Txt>}
    </View>
  );
  const figure = (size: number) => <Turnable onTurned={onTurned}><View pointerEvents="none" style={[w.behind, k.cover]}><Halo size={size * 1.3} color={color} opacity={live.glowOpacity} /></View><Figure exerciseId={exercise.id} size={size} /></Turnable>;
  const hint = turned ? null : <><Icon name="chevrons-left-right" size={size10.iconSmall} color={g.soft} /><Txt role="label" color={g.soft}>Drag to turn</Txt></>;

  const reps = (
    <Dial key="reps" testID="t10-reps" width={dial} value={draft.reps} min={1} beads color={g.mint} press={tint.mint}
      max={exercise.timed ? roundUp(Math.max(plan.reps + 15, 60), 30) : roundUp(Math.max(plan.reps + 5, 20), 10)} step={exercise.timed ? 5 : 1}
      unit={exercise.timed ? 'seconds' : 'reps'} spoken={repsText(exercise, draft.reps)}
      fewer={exercise.timed ? 'Five seconds less' : 'One rep less'} more={exercise.timed ? 'Five seconds more' : 'One rep more'}
      onChange={(next) => act({ type: 'draft', field: 'reps', delta: next - draft.reps })} />
  );
  const weight = exercise.load === 'none' ? <BodyweightMoon key="moon" width={dial} height={dialHeight(dial, compact)} color={g.violet} /> : (
    <Dial key="kg" testID="t10-kg" width={dial} value={draft.kg} min={0} max={roundUp(Math.max(plan.kg * 1.8, 20), 10)} step={0.5} color={g.violet} press={tint.violet}
      unit={exercise.load === 'each' ? 'kg each' : 'kg'} spoken={setText(exercise, draft)} fewer="Half a kilo less" more="Half a kilo more"
      onChange={(next) => act({ type: 'draft', field: 'kg', delta: next - draft.kg })} />
  );
  if (large) {
    return (
      <Room scroll>
        {words}
        <View style={w.rowLarge}>{figure(inner - dial)}{reps}</View>
        {brief ? <Txt color={g.soft}>{exercise.cue}</Txt> : null}
        <View style={w.dialsLarge}>{weight}</View>
        <Btn small tone="veil" icon="list" label="How to" onPress={howTo} testID="t10-how" />
      </Room>
    );
  }
  return (
    <Room scroll={false}>
      {words}
      <View style={compact ? w.stageCompact : w.stage} onLayout={(event) => setRoom(Math.floor(Math.min(event.nativeEvent.layout.height, width - 40)))}>
        {figure(Math.max(live.minFigure, room))}
        <View style={beside ? w.cornerLeft : w.corner}><Btn small tone="veil" icon="list" label="How to" onPress={howTo} testID="t10-how" /></View>
        {turned ? null : <View style={[w.hint, compact ? w.hintRight : beside ? w.hintUnder : w.hintLeft]} pointerEvents="none">{hint}</View>}
      </View>
      <View style={[w.dials, compact && w.dialsCompact, { marginTop: compact ? live.gapCompact : live.gap }]}>{reps}{weight}</View>
    </Room>
  );
}

/** Notices the first sideways drag on the figure without taking the touch away from it. */
function Turnable({ children, onTurned }: { children: React.ReactNode; onTurned: () => void }) {
  const from = useRef(0);
  return (
    <View onStartShouldSetResponderCapture={(event: GestureResponderEvent) => { from.current = event.nativeEvent.pageX; return false; }}
      onMoveShouldSetResponderCapture={(event: GestureResponderEvent) => { if (Math.abs(event.nativeEvent.pageX - from.current) > 14) onTurned(); return false; }}>
      {children}
    </View>
  );
}
