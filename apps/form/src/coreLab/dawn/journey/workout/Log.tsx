import { useEffect, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { Icon } from '../../../../features/shared/icons';
import { useReduceMotion } from '../../../../features/shared/motionProvider';
import { BodyCredit, canTurn } from '../Turnable';
import type { Entry, Session } from '../../../contract';
import type { useSession } from '../../../training/useSession';
import { setLabel } from '../model';
import { lift, Tap } from '../motion';
import { Button, theme, Txt, useGutter, useLarge } from '../ui';
import type { Carry } from './carry';
import { raysOf } from './change';
import { Changed, type Note } from './Changed';
import { Cues, stepsOf } from './Cues';
import { SetControls } from './SetControls';
import { Stage, useDemo } from './Stage';
import { SetTiles } from './Tiles';
import { d, light, w } from './tokens';

type State = ReturnType<typeof useSession>;

/** What the person did for this same set the last time they trained this movement. */
function before(history: readonly Session[], session: Session, moveId: string, number: number) {
  const earlier = history.find(item => item.id !== session.id && item.entries.some(entry => entry.moveId === moveId));
  const sets = earlier?.entries.filter(entry => entry.moveId === moveId);
  return sets?.[number - 1] ?? sets?.at(-1);
}

/** The controls stand on a paper hill that comes up in front of the sunrise. */
function Hill({ children, flat, short }: { children: ReactNode; flat: boolean; short: boolean }) {
  const reduced = useReduceMotion();
  const gutter = useGutter();
  const up = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    up.value = withTiming(1, { duration: 420, easing: lift });
    return () => cancelAnimation(up);
  }, [up]);
  const motion = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - up.value) * 34 }] }));
  return <Animated.View style={[flat ? s.flat : s.hill, { paddingHorizontal: gutter }, short && !flat && s.hillShort, motion]}>{children}</Animated.View>;
}

/** Logging a set: how to do it at the top, the sets side by side, the numbers, and one green action. */
export function Log({ state, set, draft, session, history, main, note, short, covered, teach, carry, type, wheel, ask }: {
  state: State; set: NonNullable<State['next']>; draft: Entry; session: Session; history: readonly Session[];
  /** The person's own main cue for this movement. */
  main?: string; note?: Note; short: boolean;
  /** Something lies over this page, so the figure waits. */
  covered: boolean;
  /** Says once, during the first demonstration, that the figure can be turned. */
  teach: boolean; carry: Carry;
  type(field: 'reps' | 'kg'): void; wheel(): void; ask(): void;
}) {
  const gutter = useGutter();
  const large = useLarge();
  const { unit } = state;
  const { move, number } = set;
  const steps = stepsOf(move, main);
  const demo = useDemo(move, Math.max(2, steps.length), !covered, true);
  const last = before(history, session, move.id, number);
  const controls = (
    <SetControls draft={draft} weighted={move.weighted} unit={unit} update={state.setEdit} setUnit={state.setUnit}
      openReps={() => type('reps')} openWeight={wheel} />
  );
  // Larger words leave less room, so the numbers to log come straight after the name and the figure follows.
  const panel = (
    <Hill flat={large} short={short}>
      {large && controls}
      <SetTiles move={move} entries={session.entries} unit={unit} draft={draft} />
      {note ? <Changed {...note} /> : (last || session.entries.length > 0) && (
        <View style={s.line}>
          <Txt role="small" tone="muted" style={s.quiet}>{last ? `Last time: ${setLabel(last, unit)}` : 'You can change any set.'}</Txt>
          {session.entries.length > 0 && (
            <Tap accessibilityLabel="Undo" accessibilityHint="Goes back to the last set and keeps its numbers" onPress={state.undo} style={s.undo}>
              <Icon name="undo-2" size={19} color={theme.action} />
              <Txt role="strong" tone="action">Undo</Txt>
            </Tap>
          )}
        </View>
      )}
      {!large && controls}
    </Hill>
  );
  return (
    <View style={s.page}>
      <ScrollView testID="workout-exercise" contentContainerStyle={s.content} keyboardShouldPersistTaps="handled" alwaysBounceVertical={false} showsVerticalScrollIndicator={false}>
        <View style={s.front}>
          <View style={[s.heading, { paddingHorizontal: gutter }]}>
            <Txt role="big" header style={[short || large ? w.type.nameSmall : w.type.name, s.name]}>{move.name}</Txt>
            <Txt role="lead" tone="accent" style={{ fontFamily: theme.bold }}>{`Set ${number} of ${move.sets}`}</Txt>
          </View>
          {large && panel}
          <Cues steps={steps} at={demo.rep} />
        </View>
        <Stage move={move} kg={draft.kg} entries={session.entries} total={raysOf(session.plan)} demo={demo} carry={carry} turnable
          least={large ? w.stage.leastLarge : short ? w.stage.leastSmall : w.stage.least} overlap={large ? 0 : w.stage.overlap}>
          <View pointerEvents="box-none" style={[s.corners, { paddingHorizontal: gutter }]}>
            {demo.over ? (
              <Tap accessibilityLabel="Show me again" onPress={demo.again} style={s.corner}>
                <Icon name="play" size={18} color={theme.action} />
                <Txt role="strong" tone="action">{large ? 'Again' : 'Show me again'}</Txt>
              </Tap>
            ) : teach && demo.turns && !large ? (
              <View pointerEvents="none" style={s.teach}>
                <Icon name="rotate-3d" size={18} color={theme.muted} />
                <Txt role="small" tone="muted">Drag to turn</Txt>
              </View>
            ) : <View />}
            <Tap accessibilityLabel="Coach" accessibilityHint="Pauses, and asks about this exercise or how you feel" onPress={ask} style={s.corner}>
              <Icon name="message-circle" size={20} color={theme.action} />
              <Txt role="strong" tone="action">Coach</Txt>
            </Tap>
          </View>
        </Stage>
        {large ? canTurn(move) && <BodyCredit style={s.credit} /> : panel}
      </ScrollView>
      <View style={[s.dock, short && s.dockShort, { paddingHorizontal: gutter }, large && s.edge]}>
        <Button label="Confirm set" onPress={state.confirm} testID="workout-confirm" hint={`Logs ${setLabel(draft, unit)} for ${move.name}`} />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, minHeight: 0 },
  content: { flexGrow: 1 },
  // The name and the steps stay in front of a sun that is still on its way down.
  front: { zIndex: 1 },
  heading: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: d.gap.md, paddingTop: d.gap.xs },
  name: { flexShrink: 1 },
  corners: { position: 'absolute', left: 0, right: 0, top: 0, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  corner: { minHeight: d.touch, paddingHorizontal: d.gap.md, borderRadius: d.round.lg, backgroundColor: theme.card, flexDirection: 'row', alignItems: 'center', gap: d.gap.xs,
    shadowColor: light.shadow, shadowOpacity: d.solid, shadowRadius: d.gap.md, shadowOffset: { width: 0, height: d.gap.xs } as const, elevation: d.gap.hair },
  credit: { padding: d.gap.sm, paddingHorizontal: d.gap.xl },
  teach: { minHeight: d.touch, flexDirection: 'row', alignItems: 'center', gap: d.gap.xs },
  flat: { gap: d.gap.xs, paddingBottom: d.gap.sm },
  hill: { ...w.hill, backgroundColor: theme.paper, paddingTop: d.gap.md, gap: d.gap.xs },
  hillShort: { paddingTop: d.gap.sm, gap: 0 },
  line: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: d.gap.sm, minHeight: d.gap.xxl },
  // The link keeps a full touch height without making the line taller: it reaches up over the tiles.
  quiet: { flex: 1 },
  undo: { minHeight: d.touch - d.gap.xs, marginVertical: -d.gap.sm, minWidth: d.touch, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: d.gap.xs, paddingHorizontal: d.gap.xs },
  dock: { backgroundColor: theme.paper, paddingTop: d.gap.md, paddingBottom: d.gap.md },
  dockShort: { paddingTop: d.gap.sm, paddingBottom: d.gap.sm },
  edge: { borderTopLeftRadius: d.round.lg, borderTopRightRadius: d.round.lg, shadowColor: light.shadow, shadowOpacity: d.solid, shadowRadius: d.gap.md, shadowOffset: { width: 0, height: -d.gap.xs }, elevation: d.gap.hair },
});
