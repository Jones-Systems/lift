import { StyleSheet, useWindowDimensions } from 'react-native';
import type { Entry, Move, Profile, Session } from '../../../contract';
import { BodyCredit } from '../Turnable';
import { Deep } from '../ground';
import { moveLabel, withTargets } from '../model';
import { Button, Section, Sheet } from '../ui';
import { setsOf } from './change';
import { StepList, stepsOf } from './Cues';
import { Swaps } from './Pause';
import { Stage, useDemo } from './Stage';
import { SetTiles } from './Tiles';
import { d, w } from './tokens';

/** One exercise of this workout, opened from its mark: the moving person, the steps and every set. */
export function MoveSheet({ move, session, profile, unit, main, draft, close, choose }: {
  move: Move; session: Session; profile: Profile; unit: Profile['unit']; main?: string;
  /** The numbers in hand, when this is the exercise being logged. */
  draft?: Entry; close(): void;
  choose(session: Session, text: string): void;
}) {
  const { height } = useWindowDimensions();
  const demo = useDemo(move, true);
  const sets = setsOf(move, session.entries, draft);
  const waiting = sets.find(set => set.state !== 'done');
  return (
    <Sheet title={move.name} detail={moveLabel(withTargets(move, sets), unit)} close={close} testID="move-sheet" footer={<Button label="Done" kind="soft" onPress={close} />}>
      <Deep><Stage move={move} kg={(waiting ?? sets[0]).kg} demo={demo} style={[s.stage, { height: Math.round(height * w.stage.sheet) }]} /></Deep>
      <StepList steps={stepsOf(move, main)} />
      <SetTiles move={move} entries={session.entries} unit={unit} draft={draft} />
      {waiting && (
        <>
          <Section title="Swap it for another" />
          <Swaps move={move} session={session} profile={profile} choose={choose} />
        </>
      )}
      <BodyCredit />
    </Sheet>
  );
}

const s = StyleSheet.create({ stage: { margin: d.gap.sm } });
