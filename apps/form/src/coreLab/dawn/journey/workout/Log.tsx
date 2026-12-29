import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Icon } from '../../../../features/shared/icons';
import { BodyCredit } from '../Turnable';
import type { Entry, Session } from '../../../contract';
import type { useSession } from '../../../training/useSession';
import { setLabel } from '../model';
import { Tap } from '../motion';
import { Button, Txt, useGround, useGutter, useLarge } from '../ui';
import { Changed, type Note } from './Changed';
import { Cues, stepsOf } from './Cues';
import { SetControls } from './SetControls';
import { Aside, Stage, useDemo } from './Stage';
import { SetTiles } from './Tiles';
import { d, w } from './tokens';

type State = ReturnType<typeof useSession>;

/** What the person did for this same set the last time they trained this exercise. */
function before(history: readonly Session[], session: Session, moveId: string, number: number) {
  const earlier = history.find(item => item.id !== session.id && item.entries.some(entry => entry.moveId === moveId));
  const sets = earlier?.entries.filter(entry => entry.moveId === moveId);
  return sets?.[number - 1] ?? sets?.at(-1);
}

/** Logging a set: how to do it at the top, the person in the middle, the numbers, and one filled action. */
export function Log({ state, set, draft, session, history, main, note, short, covered, type, wheel, ask }: {
  state: State; set: NonNullable<State['next']>; draft: Entry; session: Session; history: readonly Session[];
  /** The person's own main cue for this exercise. */
  main?: string; note?: Note; short: boolean;
  /** Something lies over this page, so the figure waits. */
  covered: boolean;
  type(field: 'reps' | 'kg'): void; wheel(): void; ask(): void;
}) {
  const ground = useGround();
  const gutter = useGutter();
  const large = useLarge();
  // Larger words or a very small phone leave less room, so the numbers to log come straight after the name.
  const { height } = useWindowDimensions();
  const first = large || height < w.tiny;
  const { unit } = state;
  const { move, number } = set;
  const demo = useDemo(move, !covered);
  const last = before(history, session, move.id, number);
  const controls = (
    <SetControls draft={draft} weighted={move.weighted} unit={unit} update={state.setEdit} setUnit={state.setUnit}
      openReps={() => type('reps')} openWeight={wheel} />
  );
  const panel = (
    <View style={[s.panel, short && s.panelShort, { paddingHorizontal: gutter }]}>
      {first && controls}
      <SetTiles move={move} entries={session.entries} unit={unit} draft={draft} />
      {note ? <Changed {...note} /> : (last || session.entries.length > 0) && (
        <View style={s.line}>
          <Txt role="small" tone="muted" style={s.quiet}>{last ? `Last time: ${setLabel(last, unit)}` : 'You can change any set.'}</Txt>
          {session.entries.length > 0 && (
            <Tap accessibilityLabel="Undo" accessibilityHint="Goes back to the last set and keeps its numbers" onPress={state.undo} style={s.undo}>
              <Icon name="undo-2" size={d.icon.inline} color={ground.action} />
              <Txt role="strong" tone="action">Undo</Txt>
            </Tap>
          )}
        </View>
      )}
      {!first && controls}
    </View>
  );
  return (
    <View style={s.page}>
      <ScrollView testID="workout-exercise" contentContainerStyle={s.content} keyboardShouldPersistTaps="handled" alwaysBounceVertical={false} showsVerticalScrollIndicator={false}>
        <View style={[s.heading, { paddingHorizontal: gutter }]}>
          <Txt role="big" header style={short || large ? w.type.nameSmall : w.type.name}>{move.name}</Txt>
          <Txt role="lead" tone="accent">{`Set ${number} of ${move.sets}`}</Txt>
        </View>
        {first && panel}
        <Cues steps={stepsOf(move, main)} moving={demo.playing} />
        <Stage move={move} kg={draft.kg} demo={demo} style={[s.stage, { minHeight: large ? w.stage.leastLarge : short ? w.stage.leastSmall : w.stage.least }]}>
          <View pointerEvents="box-none" style={[s.corners, { paddingHorizontal: gutter }]}>
            <Aside label="Coach" icon="message-circle" hint="Pauses, and asks about this exercise or how you feel" onPress={ask} />
            {demo.over && <Aside label="Show me again" text="Again" icon="play" onPress={demo.again} />}
          </View>
        </Stage>
        {!first && panel}
        <BodyCredit />
      </ScrollView>
      <View style={[s.dock, short && s.dockShort, { paddingHorizontal: gutter }]}>
        <Button label="Confirm set" onPress={state.confirm} testID="workout-confirm" hint={`Logs ${setLabel(draft, unit)} for ${move.name}`} />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, minHeight: 0 },
  content: { flexGrow: 1 },
  heading: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: d.gap.md, paddingTop: d.gap.sm, paddingBottom: d.gap.xs },
  stage: { flexGrow: 1 },
  corners: { position: 'absolute', left: 0, top: d.gap.sm, alignItems: 'flex-start', gap: d.gap.sm },
  panel: { gap: d.gap.md, paddingTop: d.gap.sm },
  panelShort: { gap: d.gap.xs, paddingTop: 0 },
  line: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: d.gap.sm, minHeight: d.gap.xl },
  quiet: { flex: 1 },
  // The link keeps a full touch height without making the line taller: it reaches up over the sets.
  undo: { minHeight: d.touch, marginVertical: -d.gap.md, minWidth: d.touch, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: d.gap.xs, paddingHorizontal: d.gap.xs },
  dock: { paddingVertical: d.gap.md },
  dockShort: { paddingVertical: d.gap.sm },
});
