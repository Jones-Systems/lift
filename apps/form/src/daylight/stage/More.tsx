// Everything you need now and then, as one plain list.
import { View } from 'react-native';
import { nameOf } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { Icon, type IconName } from '../../whole/kit';
import { makeStyles, space } from '../../whole/look';
import { Board, Part } from './Board';
import { Line, Lines } from './parts';

const lists: { title: string; rows: [name: string, icon: IconName, title: string, sub?: string][] }[] = [
  { title: 'Move', rows: [['library', 'dumbbell', 'Movements', 'By equipment, muscle or part of the body'], ['snacks', 'zap', 'Short sessions', 'A few minutes, wherever you are'], ['week-body', 'person-standing', 'Your body this week', 'Sets for each part']] },
  { title: 'Look after yourself', rows: [['body', 'heart', 'Body and health', 'Sore, unwell, health numbers'], ['reminders', 'bell', 'Reminders'], ['learn', 'book-open', 'Short reads']] },
  { title: 'Your Form', rows: [['settings', 'settings', 'Settings', 'Text size, colors, rest, pounds or kilograms'], ['membership', 'star', 'Membership'], ['help', 'message-square', 'Help']] },
];
export function More(_: { p: Params }) {
  const { s, go } = useForm(), styles = useStyles(), id = s.favorites[0] ?? 'goblet-squat';
  return <Board testID="more" start="half" title="More" line="Everything you need now and then" scene={{ id, title: nameOf(id), line: 'One of your favorites' }} acts={{ tap: () => go('movement', { id }), tapLabel: `Open ${nameOf(id)}` }}>
    {lists.map((list) => <Part key={list.title} title={list.title}><Lines>{list.rows.map(([name, icon, title, sub]) => <Line key={name} testID={`more-${name}`} left={<View style={styles.icon}><Icon name={icon} tone="action" /></View>} title={title} sub={sub} onPress={() => go(name)} />)}</Lines></Part>)}
  </Board>;
}
const useStyles = makeStyles(() => ({ icon: { width: space.s32 } }));
