// Two quick changes to the workout on Today, both seen at once: how long it is, and another exercise in place of the one being shown.
import { View } from 'react-native';
import { NOW, sayClock } from '../../whole/areas/snacks/pings';
import { modeOf, setMode } from '../../whole/areas/today/changes';
import { nameOf } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import { lengthsFor, setLength, swapNext } from '../../whole/core/tune';
import type { Workout } from '../../whole/core/types';
import { Arrive, Icon, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { low } from './say';
import { gutter, sizes } from './tokens';

/** "Done by 10:16 AM", from the time on the phone now. */
export const doneBy = (w: Workout) => `Done by ${sayClock(NOW + w.minutes)}`;
export function Tune({ w, at, onSwapped }: { w: Workout; /** The one being shown. */ at: number; onSwapped: () => void }) {
  const { s, set, change, say, hush } = useForm(), styles = useStyles(), { roomy, narrow } = useLook(), m = w.moves[Math.min(at, w.moves.length - 1)], name = m ? nameOf(m.id) : '';
  const long = (n: number) => { if (w.minutes === n) return; hush(); set((f) => setLength(modeOf(f, w.id) === 'short' ? setMode(f, w.id, 'plan') : f, w.id, n)); };
  const swap = () => { const next = m ? swapNext(s, w.id, m.key) : null; if (!next || !m) { say('Nothing else here works the same muscles and fits you.'); return; } change(`${nameOf(next.to)} instead of ${low(name)}.`, () => next.f); onSwapped(); };
  return <View style={styles.row}><View accessibilityRole="radiogroup" accessibilityLabel="How long" style={styles.lengths}>{lengthsFor(s, w).map((n) => { const on = w.minutes === n; return <Tap key={n} role="radio" testID={`length-${n}`} chosen={on} label={`${n} minutes`} onPress={() => long(n)} style={[styles.length, on && styles.on]}><Txt role="bodyStrong" digits tone={on ? 'onAction' : 'ink'} maxFontSizeMultiplier={1.4}>{on ? `${n} min` : n}</Txt></Tap>; })}</View>
    {m ? <Tap testID="swap-it" label={`Swap ${low(name)} for another that works the same muscles`} onPress={swap} style={styles.swap}><Icon name="repeat" tone="action" box={size.iconSmall} />{roomy || narrow ? <Txt role="bodyStrong" tone="action">Swap</Txt> : <View style={styles.shrink}><Txt role="caption" tone="action">Swap</Txt><Arrive key={m.id} fast rise={12}><Txt role="bodyStrong" numberOfLines={1} maxFontSizeMultiplier={1.3}>{name}</Txt></Arrive></View>}</Tap> : null}</View>;
}
const useStyles = makeStyles(({ c, narrow, short, roomy }) => ({ row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.s16, rowGap: space.s4, paddingHorizontal: gutter, paddingVertical: short ? space.s4 : space.s8 }, shrink: { flexShrink: 1 }, lengths: { flexDirection: 'row', ...sizes.lengths, backgroundColor: c.panel }, length: { ...sizes.length, paddingHorizontal: narrow ? space.s8 : space.s12, alignItems: 'center', justifyContent: 'center' }, on: { backgroundColor: c.action }, swap: { flexGrow: 1, flexShrink: 1, flexBasis: sizes.swap.width, flexDirection: 'row', alignItems: 'center', gap: space.s8, minHeight: size.target, ...(roomy || narrow ? sizes.swapLarge : null) } }));
