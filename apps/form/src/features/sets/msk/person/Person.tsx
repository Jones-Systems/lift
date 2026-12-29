// On a phone build the picture stands in: the live person is drawn on the web only.
import { View } from 'react-native';
import type { PersonProps } from './size';
import { Still } from './Still';
export const Person = ({ pose, height, at, label }: PersonProps) => <View accessible accessibilityRole="image" accessibilityLabel={label} style={{ alignItems: 'center' }}><Still pose={pose} at={at !== undefined && at < 0.5 ? 0 : 1} height={height} /></View>;
