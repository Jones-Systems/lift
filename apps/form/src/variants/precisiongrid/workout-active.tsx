// Doing a set. How the movement goes is the largest thing on the page and stays there; the sets of this exercise stand
// beside it as one stem of the score, and the two dials and the button sit where the thumb is.
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Icon } from '../../features/shared/icons';
import { clipFor, exercise, setText, type PlannedMove } from '../session/catalog';
import { lastTime, loggedAt, type Session } from '../session/model';
import { useStage } from '../session/stage';
import type { Act } from '../session/useSession';
import { Dot } from './dots';
import { Mover } from './figure';
import type { ScreenProps } from './index';
import { Align, Glide } from './motion';
import { C, G, M, R, SIZE } from './tokens';
import { Button, RoundButton, Tap, Txt } from './ui';
import { WorkoutBar } from './workout-bar';
import { Dial, WideDial } from './workout-dial';
import { Floor, groundOf } from './workout-floor';
import { Track, useTrackRoom } from './workout-track';
import { W } from './workout.tokens';

const REPS = { least: 1, most: 50 } as const;
const KG = { least: 0, most: 100 } as const;

export function ActiveSet({ state, act }: ScreenProps) {
  const session = state.session!;
  const { width, bottom, compact, fontScale } = useStage();
  const { gutter, room } = useTrackRoom();
  const [steps, setSteps] = useState(false);
  const { move: at, set } = session.spot;
  const move = state.plan.moves[at];
  const info = exercise(move.exercise);
  const logged = loggedAt(session, session.spot);
  const before = lastTime(state, move.exercise)?.sets;
  const past = before?.[Math.min(set, before.length - 1)];
  const big = fontScale > W.bigText;
  const nudge = (field: 'reps' | 'kg') => (by: 1 | -1) => act({ type: 'nudge', field, by });
  const dial = (room - W.dial.gap) / 2;
  const kgUnit = session.draft.kg === 0 ? 'bodyweight' : info.each ? 'kg each' : 'kg';
  useEffect(() => { setSteps(false); }, [move.exercise]);
  return (
    <View style={s.fill}>
      <WorkoutBar session={session} act={act} />
      <Track moves={state.plan.moves} session={session} act={act} />
      <ScrollView style={s.fill} contentContainerStyle={[s.page, { paddingHorizontal: gutter }]} showsVerticalScrollIndicator={false}>
        <Align key={`${at}:${move.exercise}`} x={width / G.columns}>
          <Txt as="title" accessibilityRole="header">{info.name}</Txt>
          <Tap accessibilityLabel={`${info.cue} ${steps ? 'Hide the steps' : 'Show every step'}`} accessibilityState={{ expanded: steps }} onPress={() => setSteps(!steps)} style={s.cue}>
            <Txt style={s.shrink}>{info.cue}</Txt>
            <Icon name={steps ? 'chevron-up' : 'chevron-down'} size={SIZE.iconSmall} color={C.quiet} />
          </Tap>
        </Align>
        {steps ? (
          <Align y={-G.m4} style={s.steps}>
            {info.steps.map((step, index) => (
              <View key={step} style={s.step}><Txt as="smallStrong" color={C.quiet} style={s.stepNumber}>{index + 1}</Txt><Txt as="body" style={s.shrink}>{step}</Txt></View>
            ))}
            <Button small tone="quiet" icon="repeat" label="Swap this exercise" onPress={() => act({ type: 'ask-swap', move: at })} style={s.start} />
          </Align>
        ) : null}
        <SetStage move={move} at={at} session={session} act={act} big={big} />
        <View style={s.line}>
          <Txt as="lead">{`Set ${set + 1} of ${move.sets.length}${logged ? ', done' : ''}`}</Txt>
          <Txt as="small" color={C.quiet} style={s.shrink}>{logged ? 'Change it and save.' : past ? `Last time ${setText(move.exercise, past)}` : 'Your first time with this one.'}</Txt>
        </View>
        {big ? (
          <View style={s.wideDials}>
            <WideDial name="Reps" unit="reps" value={session.draft.reps} {...REPS} onStep={nudge('reps')} />
            <WideDial name="Weight" unit={kgUnit} value={session.draft.kg} {...KG} onStep={nudge('kg')} />
          </View>
        ) : (
          <View style={s.dials}>
            <Dial name="Reps" unit="reps" value={session.draft.reps} width={dial} {...REPS} onStep={nudge('reps')} />
            <Dial name="Weight" unit={kgUnit} value={session.draft.kg} width={dial} {...KG} onStep={nudge('kg')} />
          </View>
        )}
      </ScrollView>
      <View style={[s.footer, { paddingHorizontal: gutter, paddingBottom: bottom + (compact ? G.m2 : G.m3) }]}>
        {session.logged.length > 0 ? <RoundButton icon="undo-2" label="Undo the last set you logged" size={W.log} onPress={() => act({ type: 'undo-log' })} /> : null}
        <View style={s.fill}><Button testID="t06-log" label={logged ? 'Save change' : 'Log set'} icon="check" onPress={() => act({ type: 'log', now: Date.now() })} style={s.log} /></View>
      </View>
    </View>
  );
}

/** The figure at full size on its floor, with this exercise's sets beside it, first set at the foot. */
function SetStage({ move, at, session, act, big }: { move: PlannedMove; at: number; session: Session; act: Act; big: boolean }) {
  const { width, compact } = useStage();
  const { gutter, room } = useTrackRoom();
  const [tall, setTall] = useState(0);
  const fits = tall === 0 || move.sets.length * SIZE.target <= tall;
  const left = fits ? W.stem.column : 0;
  // The figure may use the page margin on its right, so it stands as large as it can.
  const wide = room - left + gutter;
  const ground = groundOf(move.exercise, wide, tall);
  return (
    <>
      <View style={[s.stage, { minHeight: big ? W.stage.leastBigText : W.stage.least }]} onLayout={(event) => setTall(event.nativeEvent.layout.height)}>
        {tall > 0 ? (
          <>
            <Floor width={width} left={-gutter} height={ground} from={gutter + left + wide / 2} period={clipFor(move.exercise).cycleMs} beat={session.beat} />
            <Align key={`${at}:${move.exercise}`} x={width / G.columns} style={{ position: 'absolute', top: 0, left }}>
              <Mover exerciseId={move.exercise} width={wide} height={tall} floor={false} />
            </Align>
            {fits ? <SetMarks move={move} at={at} session={session} act={act} pitch={Math.min(W.stem.pitch, tall / move.sets.length)} base={ground} compact={compact} /> : null}
          </>
        ) : null}
      </View>
      {fits ? null : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.sideways}>
          <SetMarks move={move} at={at} session={session} act={act} pitch={W.stem.pitch} base={0} compact={compact} sideways />
        </ScrollView>
      )}
    </>
  );
}

/** One mark per set: larger for more weight, a tick once it is done, and the red dot on the one you are doing. */
function SetMarks({ move, at, session, act, pitch, base, sideways }: { move: PlannedMove; at: number; session: Session; act: Act; pitch: number; base: number; compact: boolean; sideways?: boolean }) {
  const count = move.sets.length;
  const load = move.sets.map((set, index) => { const now = loggedAt(session, { move: at, set: index }) ?? set; return now.kg || now.reps; });
  const most = Math.max(...load);
  const size = Math.min(W.stem.largest, pitch - G.m1);
  const place = (set: number) => (sideways ? { x: set * pitch + pitch / 2, y: SIZE.target / 2 } : { x: SIZE.target / 2, y: (count - set - 0.5) * pitch });
  const grown = (set: number) => Math.max(W.stem.smallest / W.stem.largest, (load[set] / most) ** 1.6);
  const first = place(0);
  const end = place(count - 1);
  const current = place(session.spot.set);
  return (
    <View style={sideways ? { width: count * pitch, height: SIZE.target } : [s.stem, { bottom: Math.max(0, base - pitch / 2 + W.stem.smallest / 2), width: SIZE.target, height: count * pitch }]}>
      {count > 1 ? <View style={[s.stemLine, sideways ? { left: first.x, top: first.y - W.stem.line / 2, width: end.x - first.x, height: W.stem.line } : { left: first.x - W.stem.line / 2, top: end.y, width: W.stem.line, height: first.y - end.y }]} /> : null}
      {move.sets.map((_, set) => {
        const done = loggedAt(session, { move: at, set }) !== null;
        return <Dot key={set} size={size} scale={grown(set)} color={done ? C.ink : C.haze} enter delay={set * M.waveStep * 3} style={{ position: 'absolute', left: place(set).x - size / 2, top: place(set).y - size / 2 }} />;
      })}
      <Glide x={current.x - size / 2} y={current.y - size / 2} style={s.corner}><Dot size={size} scale={grown(session.spot.set)} color={C.red} /></Glide>
      {move.sets.map((set, index) => {
        const done = loggedAt(session, { move: at, set: index });
        const here = index === session.spot.set;
        return (
          <Tap key={index} accessibilityLabel={`Set ${index + 1} of ${count}, ${setText(move.exercise, done ?? set)}${done ? ', done' : ''}`} accessibilityState={{ selected: here }} onPress={() => act({ type: 'jump', spot: { move: at, set: index } })}
            hold={{ position: 'absolute', left: place(index).x - SIZE.target / 2, top: place(index).y - SIZE.target / 2 }} style={s.setMark}>
            {done && !here ? <Icon name="check" size={SIZE.iconSmall} color={C.white} /> : <Txt as="smallStrong" color={here || done ? C.white : C.quiet}>{index + 1}</Txt>}
          </Tap>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 }, shrink: { flexShrink: 1 },
  page: { flexGrow: 1, paddingTop: G.m1 },
  cue: { minHeight: SIZE.target, flexDirection: 'row', alignItems: 'center', gap: G.m2, alignSelf: 'flex-start' },
  steps: { gap: G.m2, paddingBottom: G.m3 },
  step: { flexDirection: 'row', gap: G.m3 },
  stepNumber: { minWidth: G.m4 },
  start: { alignSelf: 'flex-start' },
  stage: { flex: 1 },
  corner: { position: 'absolute', left: 0, top: 0 },
  stem: { position: 'absolute', left: 0 },
  stemLine: { position: 'absolute', backgroundColor: C.haze, borderRadius: R.full },
  setMark: { width: SIZE.target, height: SIZE.target, alignItems: 'center', justifyContent: 'center' },
  sideways: { flexGrow: 0 },
  line: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: G.m3, paddingTop: G.m3 },
  dials: { flexDirection: 'row', justifyContent: 'space-between', paddingTop: G.m2 },
  wideDials: { gap: G.m4, paddingVertical: G.m4 },
  footer: { flexDirection: 'row', gap: G.m3, paddingTop: G.m3 },
  log: { minHeight: W.log },
});
