// Everything used now and then, as plain words.
import { View } from 'react-native';
import { soreNames } from '../../whole/core/care';
import { useForm } from '../../whole/core/store';
import { Tap, Txt } from '../../whole/kit';
import { makeStyles, space } from '../../whole/look';
import { useOpen } from './glance';
import { Big, Flat } from './parts';
import { gutter, sizes } from './tokens';

export function Menu() {
  const { s } = useForm(), open = useOpen(), styles = useStyles(), sore = soreNames(s);
  const lines: [name: string, title: string, sub: string][] = [
    ['library', 'Movements', 'Find one, see how it is done'], ['snacks', 'Short sessions', 'Two, three or five minutes'], ['body', 'Body and health', sore.length ? `Going easy on your ${sore.join(', ')}` : 'Sore spots, limits, health numbers'], ['learn', 'Learn', 'Short reads'],
    ['reminders', 'Reminders', 'Off until you turn one on'], ['settings', 'Settings', 'Text size, colors, rest time'], ['membership', 'Membership', ''], ['help', 'Help', ''],
  ];
  return <Flat testID="more"><View style={styles.main}>{lines.map(([name, title, sub]) => <Tap key={name} testID={`menu-${name}`} label={[title, sub].filter(Boolean).join('. ')} onPress={() => open(name)} style={styles.line}><Big as={sizes.menu}>{title}</Big>{sub ? <Txt tone="soft">{sub}</Txt> : null}</Tap>)}</View></Flat>;
}
const useStyles = makeStyles(({ short }) => ({ main: { paddingHorizontal: gutter, paddingTop: space.s8, gap: short ? 0 : space.s4 }, line: { paddingVertical: space.s8 } }));
