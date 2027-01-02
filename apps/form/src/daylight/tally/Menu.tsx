// Everything used now and then, as plain words, each with how it stands right now.
import { View } from 'react-native';
import { accountOf, sayPlus, wayName } from '../../whole/areas/account/facts';
import { keepOf } from '../../whole/areas/snacks/keep';
import { soreNames } from '../../whole/core/care';
import { useForm } from '../../whole/core/store';
import { Tap, Txt } from '../../whole/kit';
import { makeStyles, space } from '../../whole/look';
import { useOpen } from './glance';
import { Name } from './more';
import { Band, Big, Flat } from './parts';
import { sayReminders } from './Settings';
import { gutter, sizes } from './tokens';

export function Menu() {
  const { s } = useForm(), open = useOpen(), styles = useStyles(), sore = soreNames(s), a = accountOf(s);
  const line = (name: string, title: string, sub?: string) => <Tap key={name} testID={`menu-${name}`} label={[title, sub].filter(Boolean).join('. ')} onPress={() => open(name)} style={styles.line}><Big as={sizes.menu}>{title}</Big>{sub ? <Txt tone="soft">{sub}</Txt> : null}</Tap>;
  return <Flat testID="more"><View style={styles.main}>
    <Tap testID="menu-account" label={`Your account. ${s.profile.name || 'Add your name'}`} onPress={() => open('account')} style={styles.who}><Name name={s.profile.name || '?'} /><View style={styles.grow}><Txt role="bodyStrong">{s.profile.name || 'Your account'}</Txt><Txt role="meta" tone="soft">{a.way ? `Signed in with ${wayName[a.way]}` : 'Only on this phone. Sign in to keep it'}</Txt></View></Tap>
    {line('library', 'Movements', 'Find one, see how it is done')}{line('snacks', 'Short sessions', 'Two, three or five minutes')}{line('goals', 'Goals', 'Everyday things to do more easily')}{line('body', 'Body and health', s.profile.onHold ? 'Your workouts are on hold' : sore.length ? `Going easy on your ${sore.join(', ')}` : 'Sore spots, limits, health numbers')}{line('learn', 'Learn', 'Short reads')}</View>
    <Band><View style={styles.small}>{line('settings', 'Settings', 'Text size, colors, rest time')}{line('reminders', 'Reminders', sayReminders(keepOf(s)))}{line('about-you', 'What Coach knows', 'Your notes, to change or delete')}{line('membership', 'Membership', sayPlus(a.plus))}{line('help', 'Help')}</View></Band></Flat>;
}
const useStyles = makeStyles(({ short }) => ({ main: { paddingHorizontal: gutter, paddingTop: space.s8, gap: short ? 0 : space.s4 }, small: { gap: short ? 0 : space.s4 }, line: { paddingVertical: space.s8 }, who: { flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingVertical: space.s8 }, grow: { flex: 1, minWidth: 0 } }));
