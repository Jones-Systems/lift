// Everything that is yours but not needed every day, in plain lines grouped by what it is for.
import { View } from 'react-native';
import { useForm } from '../../whole/core/store';
import { Icon, type IconName } from '../../whole/kit';
import { size } from '../../whole/look';
import { Line, Own, Paper, Part } from './parts';

const groups: readonly { title: string; list: readonly [screen: string, icon: IconName, title: string, sub: string][] }[] = [
  { title: 'To train with', list: [['library', 'dumbbell', 'Movements', 'Find one by muscle, body part or what you have'], ['snacks', 'timer', 'Short sessions', 'A few minutes, wherever you are'], ['week-body', 'person-standing', 'Your week by body part', 'What each part has had'], ['learn', 'book-open', 'Reading', 'Short, plain articles']] },
  { title: 'About you', list: [['body', 'heart', 'Body and health', 'Sore spots, what is hard for you, when to get help'], ['reminders', 'bell', 'Reminders', 'All off until you turn one on']] },
  { title: 'Other people', list: [['people', 'users-round', 'Groups', 'Yours, and how to start one'], ['trainer', 'user-round', 'Trainer or therapist', 'They see only what you choose']] },
  { title: 'The app', list: [['settings', 'settings', 'Settings', 'Text size, colors, pounds or kilograms'], ['membership', 'badge-check', 'Membership', 'What is free and what is not'], ['help', 'circle-question-mark', 'Help', 'When something is not working']] },
];
export function More() {
  const { go } = useForm();
  return <Paper testID="more"><Own on="more" />{groups.map((g) => <Part key={g.title} title={g.title}><View>{g.list.map(([to, icon, title, sub], i) => <Line key={to} last={i === g.list.length - 1} testID={`more-${to}`} left={<Icon name={icon} tone="action" />} title={title} sub={sub} right={<Icon name="chevron-right" tone="soft" box={size.iconSmall} />} onPress={() => go(to)} />)}</View></Part>)}</Paper>;
}
