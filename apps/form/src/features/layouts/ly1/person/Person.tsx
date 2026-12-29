// On a phone build there is no live 3D view yet. The space stays, and every screen also says in words what it shows.
import { StyleSheet, View } from 'react-native';
import type { PersonProps } from './types';
export function Person({ label }: PersonProps) { return <View accessible accessibilityRole="image" accessibilityLabel={label} style={StyleSheet.absoluteFill} />; }
