// The app's own icons with a heavier line: a 2 pt outline is the first thing to fade when sight is soft. They never shrink
// to make room for a word.
import { StyleSheet, View } from 'react-native';
import { Icon, type IconName } from '../shared/icons';
import { ez, ezSize, type EzColor } from './easytokens';

export const EzIcon = ({ name, size = ezSize.icon, tone = 'ink' }: { name: IconName; size?: number; tone?: EzColor }) =>
  <View style={s.whole}><Icon name={name} size={size} color={ez[tone]} stroke={ezSize.iconStroke} /></View>;
export type { IconName };
const s = StyleSheet.create({ whole: { flexShrink: 0 } });
