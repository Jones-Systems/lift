// Good, a bit off, too far off, too close to call, or not seen. Each has its own shape, color and picture, and its words are always beside it.
import { View } from 'react-native';
import { Icon, type IconName } from '../../kit';
import { makeStyles } from '../../look';
import type { Look, Way } from './judge';
import { looks, sizes } from './tokens';

const pictures: Record<Way, IconName> = { up: 'arrow-up', down: 'arrow-down', time: 'timer', none: 'check' };
export function Mark({ look, way = 'none', small }: { look: Look; way?: Way; small?: boolean }) {
  const styles = useStyles(), box = small ? sizes.markSmall : sizes.mark;
  return <View aria-hidden style={[styles.mark, { width: box, height: box, borderRadius: look === 'bit' ? sizes.square : look === 'far' ? sizes.square / 2 : box / 2, backgroundColor: looks[look].fill }, look === 'far' && styles.far]}>
    <View style={look === 'far' ? styles.back : undefined}><Icon name={look === 'unseen' ? 'eye-off' : look === 'close' ? 'circle-question-mark' : look === 'good' ? 'check' : pictures[way]} color={looks[look].on} box={small ? sizes.markIconSmall : sizes.markIcon} /></View></View>;
}
const useStyles = makeStyles(() => ({ mark: { alignItems: 'center', justifyContent: 'center', flexShrink: 0 }, far: { transform: [{ rotate: sizes.turn }, { scale: 0.86 }] }, back: { transform: [{ rotate: `-${sizes.turn}` }] } }));
