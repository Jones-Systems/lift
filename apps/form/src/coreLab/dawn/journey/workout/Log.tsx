import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Icon } from '../../../../features/shared/icons';
import { BodyCredit } from '../Turnable';
import type { Entry, Session } from '../../../contract';
import type { useSession } from '../../../training/useSession';
import { countOf, setLabel } from '../model';
import { Tap } from '../motion';
import { Button, Txt, useGround, useGutter, useLarge } from '../ui';
import { Changed, type Note } from './Changed';
import { Cues, stepsOf } from './Cues';
import { SetControls } from './SetControls';
import { Aside, Stage, useBeat, useDemo } from './Stage';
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
  // With larger words the person comes first, then the numbers, and the steps follow. On a very small phone as well,
  // the numbers to log come straight after the name. A very small phone leaves the sets to the marks at the top.
  const { height } = useWindowDimensions();
  const tiny = height < w.tiny;
  const first = tiny && large;
  const personFirst = large && !first;
  const { unit } = state;
  const { move, number } = set;
  const demo = useDemo(!covered);
  const { beat, onPhase } = useBeat();
  const previous = session.entries.at(-1);
  // Names the set that Undo takes back.
  const latest = previous && (previous.moveId === move.id ? `Set ${number - 1}`
    : `${session.plan.moves.find(item => item.id === previous.moveId)?.name}, set ${session.entries.filter(item => item.moveId === previous.moveId).length}`);
  const last = before(history, session, move.id, number);
  const controls = (
    <SetControls draft={draft} weighted={move.weighted} unit={unit} update={state.setEdit} setUnit={state.setUnit}
      openReps={() => type('reps')} openWeight={wheel} />
  );
  const steps = (
    <Cues steps={stepsOf(move, main)} moving={demo} beat={beat}>
      <Aside label="Coach" icon="message-circle" hint="Pauses, and asks about this exercise or how you feel" onPress={ask} />
    </Cues>
  );
  const panel = (
    <View style={[s.panel, short && s.panelShort, { paddingHorizontal: gutter }]}>
      {first && controls}
      {(!tiny || large) && <SetTiles move={move} entries={session.entries} unit={unit} draft={draft} />}
      {note ? <Changed {...note} /> : (last || session.entries.length > 0) && (
        <View style={[s.line, large && s.lineLarge]}>
          <Txt role="small" tone="muted" style={large ? s.whole : s.quiet}>{last ? `Last time: ${last.kg === draft.kg ? countOf(last.reps, 'rep') : setLabel(last, unit)}` : 'You can change any set.'}</Txt>
          {latest && <Txt role="small">{latest}</Txt>}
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
        {!personFirst && steps}
        <Stage move={move} kg={draft.kg} playing={demo} onPhase={onPhase} style={[s.stage, { minHeight: large ? w.stage.leastLarge : tiny ? w.stage.leastTiny : short ? w.stage.leastSmall : w.stage.least }]} />
        <BodyCredit />
        {!first && panel}
        {personFirst && steps}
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
  panel: { gap: d.gap.md, paddingTop: d.gap.sm },
  panelShort: { gap: d.gap.xs, paddingTop: 0 },
  line: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: d.gap.sm, minHeight: d.gap.xl },
  // Larger words get a line for last time and a line for the set that Undo takes back.
  lineLarge: { flexWrap: 'wrap', rowGap: d.gap.md },
  whole: { flexBasis: '100%' },
  quiet: { flex: 1 },
  // The link keeps a full touch height without making the line taller: it reaches up over the sets.
  undo: { minHeight: d.touch, marginVertical: -d.gap.md, minWidth: d.touch, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: d.gap.xs, paddingHorizontal: d.gap.xs },
  dock: { paddingVertical: d.gap.md },
  dockShort: { paddingVertical: d.gap.sm },
});
