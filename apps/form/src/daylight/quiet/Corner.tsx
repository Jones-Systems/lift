// The way to everything that is not needed every day: two lines in the top corner of every main page.
import { View } from 'react-native';
import { useForm } from '../../whole/core/store';
import { Tap, Txt } from '../../whole/kit';
import { makeStyles, space } from '../../whole/look';
import { Steady } from './parts';
import { k, line } from './tokens';

export function Corner() { const { home } = useForm(), styles = useStyles(); return <Tap testID="tab-more" label="More: movements, your group, settings and the rest" onPress={() => home('more')} style={styles.corner}><View style={styles.long} /><View style={styles.heavy} /><Steady to={1.15}><Txt role="caption" tone="action">More</Txt></Steady></Tap>; }
const useStyles = makeStyles(({ c }) => ({ corner: { width: k.small, minHeight: k.small, alignItems: 'flex-end', justifyContent: 'center', gap: space.s4 }, long: { width: k.corner / 5, height: line.mid, backgroundColor: c.action }, heavy: { width: k.corner / 8, height: line.heavy, backgroundColor: c.action } }));
