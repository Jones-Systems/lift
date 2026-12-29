// Outside the web there is no live 3D view yet, so the page simply keeps the space quiet.
import { View } from 'react-native';
import type { FigureProps } from './figureProps';

export const Figure = ({ style, ground, label }: FigureProps) => <View accessible accessibilityRole="image" accessibilityLabel={label} style={[style, { backgroundColor: ground }]} />;
