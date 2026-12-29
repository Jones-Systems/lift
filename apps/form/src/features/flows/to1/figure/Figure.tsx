// Off the web there is no 3D view yet: the tone stands alone and the words beside it carry the movement.
import { View } from 'react-native';
import type { FigureProps } from './figureProps';

export const preloadFigure = (): void => undefined;
export function Figure({ tone, label, style }: FigureProps) { return <View accessible accessibilityRole="image" accessibilityLabel={label} style={[{ backgroundColor: tone.sky[1] }, style]} />; }
