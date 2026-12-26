import { tokens as v3 } from '../../features/shared/editions.tokens';
import { StyleSheet, View } from 'react-native';
import { useAppActive } from '../../features/training/useAppActive';
import { Athlete, BodyCredit } from '../athlete3d/Athlete';
import type { Session, Theme } from '../contract';
import { Type } from '../kit';
import { Head, mixed } from '../pieces/Flower';
import { Petals } from '../pieces/Petals';
import { useStudioFontScale } from '../typeScale';
import { Countdown } from './Breaks';
import { performanceLabel, type useSession } from './useSession';

type State = ReturnType<typeof useSession>;
type Viewport = { width: number; height: number };

/** How tall the athlete stands while resting, or 0 where the words need the room. */
export function restingHeight(viewport: Viewport, scale: number) {
  if (scale > 1.25 || viewport.height < 640) return 0;
  return Math.round(Math.min(168, 104 + Math.max(0, viewport.height - 700) * 0.22));
}

/** The set just logged, as the flower it added to the wreath. */
function Receipt({ theme, session, state }: { theme: Theme; session: Session; state: State }) {
  const { last } = state;
  if (!last) return null;
  const move = session.plan.moves.find(item => item.id === last.moveId);
  const number = session.entries.filter(entry => entry.moveId === last.moveId).length;
  return (
    <View accessibilityLiveRegion="polite" style={s.receipt}>
      <Head size={30} look={mixed[(session.entries.length - 1) % mixed.length]} bud={false} />
      <View style={s.shrink}>
        <Type theme={theme} role="strong">{`Set ${number} confirmed`}</Type>
        <Type theme={theme} role="caption" color={theme.muted}>{`${move?.name} · ${performanceLabel(last, state.unit, !!move?.weighted)}`}</Type>
      </View>
    </View>
  );
}

/** Rest in Grove: the wreath and the bird mark the time, and the athlete gets their breath back beside what comes next. */
export function GroveRest({ theme, state, session, viewport, compact }: {
  theme: Theme; state: State; session: Session; viewport: Viewport; compact: boolean;
}) {
  const { next, rest } = state;
  const active = useAppActive();
  const scale = useStudioFontScale();
  const large = scale > 1.25;
  const person = restingHeight(viewport, scale);
  const receipt = <Receipt theme={theme} session={session} state={state} />;
  if (!next) return null;
  return (
    <>
      {!large && receipt}
      <Countdown theme={theme} rest={rest} viewport={viewport} compact={compact} sets={{ count: session.entries.length, total: session.plan.total }} />
      {large && receipt}
      <View style={person > 0 && s.beside}>
        {person > 0 && (
          <View style={s.person}>
            <Athlete theme={theme} move="breathe" size={person} width={person * 0.72} playing={active} testID="rest-athlete" />
          </View>
        )}
        <View style={[s.next, person > 0 && s.nextBeside]}>
          <Type theme={theme} role="caption" color={theme.muted}>{`Next up, set ${next.number} of ${next.move.sets}`}</Type>
          <Type theme={theme} role="title" style={compact && s.nameCompact}>{next.move.name}</Type>
          <Type theme={theme} role="caption">{performanceLabel(next.draft, state.unit, next.move.weighted)}</Type>
          {person > 0 && <View style={s.credit}><BodyCredit theme={theme} /></View>}
        </View>
      </View>
      {rest.status === 'finished' && <Petals width={viewport.width} height={viewport.height * 0.7} from={viewport.height * 0.3} count={18} seconds={3.6} />}
    </>
  );
}

const s = StyleSheet.create({
  receipt: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: v3.space.s10 },
  shrink: { flexShrink: 1 },
  beside: { flexDirection: 'row', alignItems: 'flex-end', gap: v3.space.s8 },
  person: { alignItems: 'center' },
  next: { gap: v3.space.s2, paddingBottom: v3.space.s8 },
  nextBeside: { flex: 1, paddingBottom: v3.space.s20 },
  nameCompact: { fontSize: v3.typeSize.pt20, lineHeight: v3.leading.pt24 },
  credit: { alignItems: 'flex-start', paddingTop: v3.space.s4 },
});
