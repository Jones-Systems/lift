// Doing a set: the movement and its cue stay in view above, the numbers and Log sit under the thumb.
import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Reanimated from 'react-native-reanimated';
import { Icon } from '../../features/shared/icons';
import { exercise, setText } from '../session/catalog';
import { loggedAt } from '../session/model';
import { useStage } from '../session/stage';
import type { Act } from '../session/useSession';
import { paintOn } from './figure.tokens';
import { Mover } from './figure';
import type { ScreenProps } from './index';
import { Pop, Shove } from './motion';
import { Shape } from './shapes';
import { blockFor, C, M, R, S, TYPE, type BlockStyle } from './tokens';
import { RoundButton, Squash, Txt } from './ui';
import { HowTo } from './workout-howto';
import { GroundEdge, Settle, useArc } from './workout-parts';
import { Quiet } from './workout-ready';
import { W } from './workout.tokens';

export function ActiveSet({ state, act, onLog }: ScreenProps & { onLog: () => void }) {
  const { bottom, compact, large } = useStage();
  const [howTo, setHowTo] = useState(false);
  const session = state.session!;
  const { move, set } = session.spot;
  const planned = state.plan.moves[move];
  const item = exercise(planned.exercise);
  const block = blockFor(move);
  const logged = loggedAt(session, session.spot);
  const last = session.logged[session.logged.length - 1];
  const side = compact && !large;
  const canUndo = logged !== null && last?.move === move && last.set === set;
  return (
    <>
      <ScrollView style={a.scroll} contentContainerStyle={a.grow} showsVerticalScrollIndicator={false}>
        <View style={[a.stage, side && a.stageSide]}>
          <Shove key={planned.exercise + move} from={90} style={side ? a.words : null}>
            <Txt as={compact ? 'heading' : 'title'} color={block.on} accessibilityRole="header">{item.name}</Txt>
            <View style={a.cueRow}>
              <Txt as="strong" color={block.on} style={a.cue}>{item.cue}</Txt>
              {side ? null : <Quiet label="How to" fill={C.cream} onPress={() => setHowTo(true)} />}
            </View>
          </Shove>
          <Figure key={`${move}-${planned.exercise}`} exerciseId={planned.exercise} fill={block.fill} side={side} />
          {side ? <View style={a.howToSide}><RoundButton icon="circle-question-mark" label="How to do it" fill={C.cream} onPress={() => setHowTo(true)} /></View> : null}
        </View>
        <Settle from={W.settle}>
          <GroundEdge />
          <View style={[a.ground, compact && a.groundCompact]}>
            <Sets state={state} act={act} block={block} />
            <View style={[a.steppers, large && a.steppersStacked]}>
              <Stepper field="reps" value={session.draft.reps} unit={session.draft.reps === 1 ? 'rep' : 'reps'} act={act} block={block} />
              <Stepper field="kg" value={session.draft.kg} unit={item.each ? 'kg each' : 'kg'} act={act} block={block} />
            </View>
          </View>
        </Settle>
      </ScrollView>
      <View style={[a.footer, { paddingBottom: Math.max(bottom, S.x8) + S.x4 }]}>
        {canUndo ? <RoundButton icon="undo-2" label="Take this set back" size={W.log} onPress={() => act({ type: 'undo-log' })} /> : null}
        <Squash testID="t05-log" accessibilityLabel={logged ? `Save set ${set + 1}` : `Log set ${set + 1}, ${setText(item.id, session.draft)}`} hold={a.logHold} style={a.log}
          onPress={() => { onLog(); act({ type: 'log', now: Date.now() }); }}>
          <Txt as="heading" color={C.cream} style={a.logText}>{logged ? 'Save set' : 'Log set'}</Txt>
          <Pop key={`${move}:${set}`}><Shape name={block.shape} size={W.logShape} fill={block.fill} /></Pop>
        </Squash>
      </View>
      {howTo ? <HowTo state={state} act={act} onClose={() => setHowTo(false)} /> : null}
    </>
  );
}

/** The figure, as big as the room allows, with its feet on the ground. */
function Figure({ exerciseId, fill, side }: { exerciseId: string; fill: string; side: boolean }) {
  const { width, height, large } = useStage();
  const arc = useArc();
  const [room, setRoom] = useState({ width: side ? width * W.figureSideBySide : width - S.gutter * 2, height: side ? W.figureMin : height * 0.3 });
  const footing = arc + room.height * W.footing;
  return (
    <View pointerEvents="none" style={[a.figure, side && { width: width * W.figureSideBySide, flexGrow: 0 }, { minHeight: large ? W.figureMinLarge : W.figureMin, marginBottom: -footing }]}
      onLayout={({ nativeEvent: { layout } }) => { if (Math.abs(layout.height - room.height) > 1 || Math.abs(layout.width - room.width) > 1) setRoom({ width: layout.width, height: layout.height }); }}>
      <View style={a.figureInner}><Pop><Mover exerciseId={exerciseId} width={room.width} height={room.height} paint={paintOn(fill)} floor={false} /></Pop></View>
    </View>
  );
}

/** The sets of this exercise, sideways. The one you are on is the long one; any of them can be opened. */
function Sets({ state, act, block }: ScreenProps & { block: BlockStyle }) {
  const session = state.session!;
  const { move, set: now } = session.spot;
  const { sets, exercise: id } = state.plan.moves[move];
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={a.sets}>
      {sets.map((target, set) => {
        const logged = loggedAt(session, { move, set });
        const here = set === now;
        const color = here ? C.cream : logged ? block.on : C.ink;
        return (
          <Shove key={`${move}-${set}-${here}`} from={here ? 30 : 0}>
            <Squash accessibilityLabel={`Set ${set + 1} of ${sets.length}, ${logged ? `done, ${setText(id, logged)}` : setText(id, target)}`} accessibilityState={{ selected: here }}
              onPress={() => act({ type: 'jump', spot: { move, set } })} style={[a.set, here && a.setNow, { backgroundColor: here ? C.ink : logged ? block.fill : C.dune }]}>
              {logged ? <Icon name="check" size={S.x20} color={color} /> : null}
              <Txt as={here ? 'lead' : 'strong'} color={color}>{here ? `Set ${set + 1} of ${sets.length}` : set + 1}</Txt>
            </Squash>
          </Shove>
        );
      })}
    </ScrollView>
  );
}

const WORDS = { reps: { less: 'One rep fewer', more: 'One more rep' }, kg: { less: 'One kilo lighter', more: 'One kilo heavier' } } as const;

/** A giant number with two fat buttons. Holding a button keeps it counting. */
function Stepper({ field, value, unit, act, block }: { field: 'reps' | 'kg'; value: number; unit: string; act: Act; block: BlockStyle }) {
  const { fontScale, compact } = useStage();
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const stop = () => { if (timer.current) clearInterval(timer.current); timer.current = null; };
  useEffect(() => stop, []);
  const none = field === 'kg' && value === 0;
  const button = (by: 1 | -1) => (
    <Squash key={by} testID={`t05-${field}-${by > 0 ? 'more' : 'less'}`} accessibilityLabel={by > 0 ? WORDS[field].more : WORDS[field].less} hold={a.stepHold}
      style={[a.step, compact && a.stepCompact, { backgroundColor: by > 0 ? block.fill : C.dune }]} delayLongPress={W.holdDelay}
      onPress={() => act({ type: 'nudge', field, by })} onLongPress={() => { stop(); timer.current = setInterval(() => act({ type: 'nudge', field, by }), W.holdEvery); }} onPressOut={stop}>
      <Icon name={by > 0 ? 'plus' : 'minus'} size={W.stepperIcon} color={by > 0 ? block.on : C.ink} />
    </Squash>
  );
  return (
    <View style={a.stepper}>
      <View accessible accessibilityLiveRegion="polite" accessibilityLabel={none ? 'Bodyweight' : `${value} ${unit}`} style={[a.value, { minHeight: TYPE.giant.line * Math.min(fontScale, TYPE.giant.cap) }]}>
        {none ? <Pop><Txt as="heading">bodyweight</Txt></Pop> : <><Tick key={value} value={value} /><Txt as="strong" color={C.quiet} style={a.unit}>{unit}</Txt></>}
      </View>
      <View style={a.stepRow}>{button(-1)}{button(1)}</View>
    </View>
  );
}

/** The number gives a small jump whenever it changes. */
function Tick({ value }: { value: number }) {
  const { reduceMotion } = useStage();
  return (
    <Reanimated.View style={!reduceMotion && { animationName: { from: { transform: [{ translateY: -W.tick }, { scaleY: 1.12 }] }, to: { transform: [{ translateY: 0 }, { scaleY: 1 }] } }, animationDuration: M.press * 2 }}>
      <Txt as="giant">{value}</Txt>
    </Reanimated.View>
  );
}

const a = StyleSheet.create({
  scroll: { flex: 1 },
  grow: { flexGrow: 1 },
  stage: { flexGrow: 1, paddingHorizontal: S.gutter, paddingTop: S.x4, zIndex: 1 },
  howToSide: { position: 'absolute', right: S.gutter, top: 0 },
  stageSide: { flexDirection: 'row' },
  words: { flex: 1, paddingBottom: S.x8 },
  cueRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: S.x12, paddingTop: S.x4 },
  cue: { flexGrow: 1, flexShrink: 1, flexBasis: W.setChipNow },
  figure: { flexGrow: 1 },
  figureInner: { position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center' },
  ground: { backgroundColor: C.page, gap: S.x12, paddingBottom: S.x12 },
  groundCompact: { gap: S.x8, paddingBottom: S.x8 },
  sets: { flexGrow: 1, justifyContent: 'center', gap: S.x8, paddingHorizontal: S.gutter },
  set: { minWidth: W.setChip, minHeight: W.setChip, borderRadius: R.full, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: S.x4, paddingHorizontal: S.x12 },
  setNow: { minWidth: W.setChipNow, paddingHorizontal: S.x20 },
  steppers: { flexDirection: 'row', gap: S.x20, paddingHorizontal: S.gutter },
  steppersStacked: { flexDirection: 'column' },
  stepper: { flexGrow: 1, flexBasis: 0, gap: S.x6 },
  value: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: S.x6, flexWrap: 'wrap' },
  unit: { paddingTop: S.x20 },
  stepRow: { flexDirection: 'row', gap: S.x6 },
  stepHold: { flex: 1 },
  step: { height: W.stepper, borderRadius: R.full, alignItems: 'center', justifyContent: 'center' },
  stepCompact: { height: S.x40 + S.x8 },
  footer: { backgroundColor: C.page, flexDirection: 'row', gap: S.x10, paddingHorizontal: S.gutter },
  logHold: { flex: 1 },
  log: { minHeight: W.log, borderRadius: R.full, backgroundColor: C.ink, flexDirection: 'row', alignItems: 'center', paddingLeft: S.x32, paddingRight: S.x16, paddingVertical: S.x8 },
  logText: { flex: 1 },
});
