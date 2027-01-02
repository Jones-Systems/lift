// The movements of a workout, in one list. The one the person is showing lights up, and a line under it runs with each repetition.
import { Animated, View } from 'react-native';
import { nameOf, sayMove, perSide } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { PlannedMove } from '../../whole/core/types';
import { Arrive, Icon, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { wash } from '../shared/tokens';
import { Rise } from './alive';
import { partsOf } from './say';
import { gutter, sizes } from './tokens';

/** "3 sets of 8 to 10, 25 to 30 lb" */
export const sayShortly = (m: Pick<PlannedMove, 'id' | 'sets' | 'key' | 'find'>, units: 'lb' | 'kg') => sayMove(m, units).replace(/ reps( each side)?\b/, '').replace(/^(\d+ sets?), /, '$1 of ');
type Line = Pick<PlannedMove, 'id' | 'sets' | 'key' | 'find'>;
export function Moves({ moves, at, beat, onShow, onOpen, done, onLine }: { moves: readonly Line[]; /** The one being shown. */ at: number | null; beat?: Animated.Value; onShow?: (i: number) => void; onOpen: (m: Line, i: number) => void; /** Sets done, by movement. */ done?: (m: Line) => number; /** What a tap anywhere on a line does, when it does not show it. */ onLine?: (i: number) => void }) {
  const { s } = useForm(), styles = useStyles(), { roomy } = useLook();
  return <View>{moves.map((m, i) => { const on = i === at, had = done?.(m) ?? 0, all = had >= m.sets.length && !!done, sets = sayShortly(m, s.profile.units), parts = partsOf(m.id);
    return <Rise key={m.key} after={i * 60} from={24}><View style={[styles.row, on && styles.rowOn]}>
      <Tap testID={`move-${i}`} chosen={on} label={`${nameOf(m.id)}. ${parts}. ${done ? `${had} of ${m.sets.length} sets done` : `${sets}${perSide(m.id) ? ' each side' : ''}`}`} hint={onShow ? 'Shows this one' : undefined} onPress={() => (onShow ?? onLine)?.(i)} style={styles.line}>
        <View style={styles.grow}><Arrive key={m.id} fast side={24} rise={0}><Txt role="bodyStrong" tone={on ? 'action' : 'ink'} style={styles.name}>{nameOf(m.id)}</Txt></Arrive><Txt role="meta" tone="soft" digits>{done && had ? (all ? 'Done' : `${had} of ${m.sets.length} sets done`) : sets}</Txt>{roomy ? <Txt role="meta" tone="soft">{parts}</Txt> : null}</View>
        {roomy ? null : <Txt role="meta" tone={on ? 'action' : 'soft'} style={styles.parts}>{parts}</Txt>}</Tap>
      <Tap testID={`open-${i}`} label={`How to do ${nameOf(m.id)}`} onPress={() => onOpen(m, i)} style={styles.open}><Icon name={all ? 'check' : 'chevron-right'} tone={all || on ? 'action' : 'soft'} box={size.iconSmall} /></Tap>
      {on && beat ? <Animated.View style={[styles.run, { width: beat.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]} /> : null}
    </View></Rise>; })}</View>;
}
const useStyles = makeStyles(({ c }) => ({
  grow: { flex: 1, minWidth: 0 }, row: { flexDirection: 'row', alignItems: 'stretch', borderBottomWidth: sizes.hair, borderBottomColor: c.line }, rowOn: { backgroundColor: wash.leafPale }, line: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingLeft: gutter, paddingVertical: space.s8, minHeight: sizes.row.minHeight },
  name: { flexShrink: 1 }, parts: { ...sizes.parts, textAlign: 'right' }, open: { width: size.target, alignItems: 'center', justifyContent: 'center' }, run: { position: 'absolute', left: 0, bottom: 0, ...sizes.rowLine, backgroundColor: c.action },
}));
