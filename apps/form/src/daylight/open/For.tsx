// What a workout is for, in the life someone picked: a heart, the reason, and what it looks like there.
import { View } from 'react-native';
import { useForm } from '../../whole/core/store';
import { Icon, Txt } from '../../whole/kit';
import { makeStyles, size, space } from '../../whole/look';
import { lifeOf, sayLives } from '../shared/training/life';
import { On, useDeep } from './Top';

export function For({ w, most = 2 }: { w: { id?: string; date?: string; moves: readonly { id: string }[] }; /** How many of its everyday things to name. */ most?: number }) {
  const { s } = useForm(), styles = useStyles(), deep = useDeep(), x = lifeOf(s, w); if (!x) return null;
  return <View testID="for" accessible accessibilityLabel={`${x.title}. ${sayLives(x, most)}`} style={styles.row}><View style={styles.heart}><Icon name="heart" tone={deep ? 'onAction' : 'action'} box={size.iconSmall} /></View><Txt style={styles.grow}><On role="bodyStrong">{x.title}</On>{most ? <On quiet>{`. ${sayLives(x, most)}.`}</On> : null}</Txt></View>;
}
const useStyles = makeStyles(() => ({ row: { flexDirection: 'row', alignItems: 'flex-start', gap: space.s8 }, heart: { paddingTop: space.s2 }, grow: { flex: 1, minWidth: 0 } }));
