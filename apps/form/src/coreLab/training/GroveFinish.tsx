import { tokens as v3 } from '../../features/shared/editions.tokens';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { loadLabel } from '../../features/training/model';
import { useAppActive } from '../../features/training/useAppActive';
import { Athlete, BodyCredit } from '../athlete3d/Athlete';
import type { Profile, Session, Theme } from '../contract';
import { liftedKg } from '../demoStore';
import { Notice, Type } from '../kit';
import { CountUp } from '../pieces/CountUp';
import { Petals } from '../pieces/Petals';
import { SetStrip } from '../pieces/SetStrip';
import { liftedLabel } from '../RecapParts';
import { useStudioFontScale } from '../typeScale';
import type { useSession } from './useSession';

type State = ReturnType<typeof useSession>;

/** Every exercise of a workout with its logged sets as flowers. With `planned`, the sets still to do show as buds. */
export function Bed({ theme, session, unit, planned = false, grown }: {
  theme: Theme; session: Session; unit: Profile['unit']; planned?: boolean; grown?: boolean;
}) {
  let order = 0;
  return (
    <View style={s.bed}>
      {session.plan.moves.map(move => {
        const sets = session.entries.filter(entry => entry.moveId === move.id);
        const from = order;
        order += sets.length;
        if (!sets.length && !planned) return null;
        return (
          <SetStrip key={move.id} theme={theme} name={move.name} sets={sets} planned={planned ? move.sets : undefined} order={from} grown={grown}
            weight={kg => kg ? loadLabel(kg, unit) : move.weighted ? 'No added weight' : 'Body weight'} />
        );
      })}
    </View>
  );
}

/** Every set is logged: the athlete cheers, petals fly, the totals count up and the workout's flowers grow. */
export function GroveFinish({ theme, session, state, viewport }: {
  theme: Theme; session: Session; state: State; viewport: { width: number; height: number };
}) {
  const active = useAppActive();
  const large = useStudioFontScale() > 1.25;
  const [cheering, setCheering] = useState(true);
  const { entries, plan } = session;
  const reps = entries.reduce((sum, entry) => sum + entry.reps, 0);
  const lifted = liftedKg(session);
  const minutes = Math.max(1, Math.round(state.elapsed() / 60));
  // Large type keeps a smaller athlete on a tall phone. On a short one the totals need the room.
  const person = large && viewport.height < 700 ? 0 : Math.round(Math.min(viewport.height * (large ? 0.17 : 0.25), 230));
  return (
    <>
      <View>
        <Type theme={theme} role="display" style={s.center}>You did it!</Type>
        <Type theme={theme} color={theme.muted} style={s.center}>{`All ${plan.total} sets of ${plan.name}`}</Type>
      </View>
      {person > 0 && (
        // The space above is for the raised arms.
        <View style={[s.person, { paddingTop: Math.round(person * 0.14) }]}>
          <Athlete theme={theme} move="cheer" size={person} width={person * 1.25} playing={active && cheering} rounds={4} testID="finish-athlete" />
          <BodyCredit theme={theme} />
        </View>
      )}
      <View style={s.stats}>
        <CountUp theme={theme} value={entries.length} label={entries.length === 1 ? 'set' : 'sets'} />
        <CountUp theme={theme} value={reps} label={reps === 1 ? 'rep' : 'reps'} />
        {lifted > 0 && <CountUp theme={theme} value={lifted} format={kg => liftedLabel(kg, state.unit)} label="lifted" />}
        <CountUp theme={theme} value={minutes} label={minutes === 1 ? 'minute' : 'minutes'} />
      </View>
      {state.saveFailed && (
        <Notice theme={theme} tone="failed" testID="workout-save-failed" title="Couldn’t save yet"
          detail={`Your ${entries.length} confirmed sets are still here. Nothing was lost.`} />
      )}
      <Bed theme={theme} session={session} unit={state.unit} />
      <Petals width={viewport.width} height={viewport.height * 0.8} from={viewport.height * 0.26} count={30} seconds={5} />
    </>
  );
}

const s = StyleSheet.create({
  center: { textAlign: 'center' },
  person: { alignItems: 'center' },
  stats: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-evenly', columnGap: v3.space.s12, rowGap: v3.space.s4 },
  bed: { gap: v3.space.s4 },
});
