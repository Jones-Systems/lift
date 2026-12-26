import { StyleSheet, View, useWindowDimensions } from 'react-native';
import type { Move, Profile, Session } from '../../../contract';
import { moveLabel } from '../model';
import { Rise } from '../motion';
import { Button, Sheet, Txt, useGutter } from '../ui';
import { StepSun, stepsOf } from './Cues';
import { Swaps } from './Pause';
import { Stage, useDemo } from './Stage';
import { SetTiles } from './Tiles';
import { d, w } from './tokens';

/** One movement of this workout, opened from its sun: the moving figure, its steps and every set. */
export function MoveSheet({ move, session, profile, unit, main, live, close, choose }: {
  move: Move; session: Session; profile: Profile; unit: Profile['unit']; main?: string; live: boolean; close(): void;
  choose(session: Session, text: string): void;
}) {
  const gutter = useGutter();
  const { height } = useWindowDimensions();
  const steps = stepsOf(move, main);
  const demo = useDemo(move, Math.max(2, steps.length), true);
  const open = session.entries.filter(entry => entry.moveId === move.id).length < move.sets;
  return (
    <Sheet title={move.name} detail={moveLabel(move, unit)} close={close} testID="move-sheet" footer={<Button label="Done" kind="soft" onPress={close} />}>
      <Stage move={move} kg={move.kg} entries={session.entries} total={session.plan.total} demo={demo}
        least={Math.round(Math.min(w.stage.least * 2, height * 0.27))} style={{ marginHorizontal: -gutter }} />
      <View style={s.steps}>
        {steps.map((step, i) => (
          <Rise key={step} index={i}><View style={s.step}><StepSun number={i + 1} on={i === demo.rep} /><Txt style={s.words}>{step}</Txt></View></Rise>
        ))}
      </View>
      <SetTiles move={move} entries={session.entries} unit={unit} live={live} />
      {open && (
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
