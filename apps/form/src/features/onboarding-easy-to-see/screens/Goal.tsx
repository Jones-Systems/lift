// "What would you like to do better?" Six pictures of ordinary life. The line under the title says what each choice does.
import { StyleSheet, View } from 'react-native';
import { Thing, type ThingName } from '../art/Thing';
import { useLook } from '../look';
import { buildPlan, GOALS, toggleGoal, type Goal } from '../model';
import { Settle, Tile } from '../parts';
import { measure as M } from '../tokens';
import type { StepProps } from '../types';
import { Heading, So } from './bits';
import { page as P } from './screentokens';

const PICTURE: Record<Goal, ThingName> = { steady: 'stairs', carry: 'bag', play: 'racket', ease: 'armchair', strong: 'dumbbell', unsure: 'compass' };

export function GoalStep({ a, set }: StepProps) {
  const { roomy, small } = useLook();
  const leads = buildPlan(a).moves.filter((move) => move.focus).map((move) => move.name.toLowerCase());
  const [first, second] = leads;
  const so = a.goals.includes('unsure') ? 'That’s fine. We’ll start with a bit of everything.' : !first ? 'We’ll come back to that once you’ve been checked.' : `First: ${first}.${second ? ` Then: ${second}.` : ''}`;
  return (
    <View>
      <Heading title="What would you like to do better?" lead={a.goals.length ? undefined : 'Pick one or two.'}>
        {a.goals.length ? <So text={so} testID="ets-so" /> : null}
      </Heading>
      <View style={roomy ? s.column : s.grid}>
        {GOALS.map((goal, i) => (
          <Settle key={goal.id} index={i} from={1.05} style={roomy ? null : [s.cell, i % 2 ? s.lower : null]}>
            <Tile title={goal.title} on={a.goals.includes(goal.id)} role="checkbox" across={roomy} testID={`ets-goal-${goal.id}`}
              style={roomy ? null : s.tile} onPress={() => set({ goals: toggleGoal(a.goals, goal.id) })}
              art={<View style={roomy ? null : s.lift}><Thing name={PICTURE[goal.id]} size={roomy ? P.goalArtAcross * (small ? 0.7 : 1) : P.goalArt} /></View>} />
          </Settle>
        ))}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  column: { gap: M.gap },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: P.goalRow, paddingTop: P.goalStagger },
  cell: { width: P.half },
  lower: { top: P.goalStagger },
  lift: { marginTop: P.goalLift },
  tile: { flex: 1, paddingTop: P.goalTileTop },
});
