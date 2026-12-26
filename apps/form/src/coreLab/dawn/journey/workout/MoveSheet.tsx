import { StyleSheet, View, useWindowDimensions } from 'react-native';
import type { Entry, Move, Profile, Session } from '../../../contract';
import { moveLabel, withTargets } from '../model';
import { Rise } from '../motion';
import { Button, Sheet, Txt, useGutter } from '../ui';
import { raysOf, setsOf } from './change';
import { StepSun, stepsOf } from './Cues';
import { Swaps } from './Pause';
import { Stage, useDemo } from './Stage';
import { SetTiles } from './Tiles';
import { d, w } from './tokens';

/** One movement of this workout, opened from its sun: the moving figure, its steps and every set. */
export function MoveSheet({ move, session, profile, unit, main, draft, close, choose }: {
  move: Move; session: Session; profile: Profile; unit: Profile['unit']; main?: string;
  /** The numbers in hand, when this is the movement being logged. */
  draft?: Entry; close(): void;
  choose(session: Session, text: string): void;
}) {
  const gutter = useGutter();
  const { height } = useWindowDimensions();
  const steps = stepsOf(move, main);
  const demo = useDemo(move, Math.max(2, steps.length), true);
  const sets = setsOf(move, session.entries, draft);
  const waiting = sets.find(set => set.state !== 'done');
  return (
    <Sheet title={move.name} detail={moveLabel(withTargets(move, sets), unit)} close={close} testID="move-sheet" footer={<Button label="Done" kind="soft" onPress={close} />}>
      <Stage move={move} kg={(waiting ?? sets[0]).kg} entries={session.entries} total={raysOf(session.plan)} demo={demo}
        least={Math.round(Math.min(w.stage.least * 2, height * 0.27))} style={{ marginHorizontal: -gutter }} />
      <View style={s.steps}>
        {steps.map((step, i) => (
          <Rise key={step} index={i}><View style={s.step}><StepSun number={i + 1} on={i === demo.rep} /><Txt style={s.words}>{step}</Txt></View></Rise>
        ))}
      </View>
      <SetTiles move={move} entries={session.entries} unit={unit} draft={draft} />
      {waiting && (
        <>
          <Txt role="strong" header>Swap it for another</Txt>
          <Swaps move={move} session={session} profile={profile} choose={choose} />
        </>
      )}
    </Sheet>
  );
}

const s = StyleSheet.create({
  steps: { gap: d.gap.sm },
  step: { flexDirection: 'row', alignItems: 'center', gap: d.gap.md },
  words: { flex: 1 },
});
