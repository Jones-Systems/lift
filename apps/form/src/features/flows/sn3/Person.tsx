// The person is WebGL2 and only runs on web (Person.web.tsx). Elsewhere the screen keeps its tone, and the name and cue say
// what to do. Nothing here is needed to do or log a set.
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import type { PersonProps } from './personProps';
import type { MoveKey } from './plan';

export function preparePerson(_move: MoveKey): void { /* Nothing to load here. */ }
export function PersonStage({ tone, onLive }: PersonProps) {
  useEffect(() => { onLive?.(false); }, [onLive]);
  return <View style={[StyleSheet.absoluteFill, { backgroundColor: tone }]} />;
}
