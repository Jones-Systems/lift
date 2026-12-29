// The 3D person needs WebGL, which only the web preview has. Elsewhere its place stays quiet: there is no stand-in person.
import { View } from 'react-native';
import type { PersonProps } from './personProps';

export const Person = ({ ground, label, style }: PersonProps) => <View accessible accessibilityRole="image" accessibilityLabel={label} style={[{ backgroundColor: ground }, style]} />;
