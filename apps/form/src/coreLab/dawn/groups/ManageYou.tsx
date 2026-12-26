// The person's own portrait, large, where the group's nearest hill meets the page. The frame stays still; choosing another
// name changes the portrait inside it.
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useReduceMotion } from '../../../features/shared/motionProvider';
import type { Theme } from '../../contract';
import { Face } from '../../groups/art';
import { door } from './directory.tokens';
import { Header } from './DirectoryHeader';
import { fullSun, visibleCheckIns, type Alias, type Room } from './model';

/** Mounted once for each name that is chosen, over whichever one was there before. */
function Changed({ who, size, still }: { who: Alias; size: number; still: boolean }) {
  const reduced = useReduceMotion();
  const shown = useSharedValue(still || reduced ? 1 : 0);
  useEffect(() => {
    shown.value = still || reduced ? 1 : withTiming(1, { duration: 260 });
    return () => cancelAnimation(shown);
  }, [still, reduced, shown]);
  const style = useAnimatedStyle(() => ({ opacity: shown.value }));
  return <Animated.View style={[StyleSheet.absoluteFill, style]}><Face who={who} size={size} /></Animated.View>;
}

export function ManageYou({ theme, room, alias, height, size }: { theme: Theme; room: Room; alias: Alias; height: number; size: number }) {
  const [shown, setShown] = useState<{ now: Alias; before?: Alias }>({ now: alias });
  if (shown.now !== alias) setShown({ now: alias, before: shown.now });
  return (
    <Header theme={theme} art={room.group.art} height={height} light={visibleCheckIns(room).length / fullSun} aside>
      <View style={[styles.frame, { borderColor: theme.paper, borderRadius: size }]}>
        <View style={[styles.window, { width: size, height: size, borderRadius: size }]}>
          {shown.before && <View style={StyleSheet.absoluteFill}><Face who={shown.before} size={size} /></View>}
          <Changed key={alias} who={alias} size={size} still={!shown.before} />
        </View>
      </View>
    </Header>
  );
}

const styles = StyleSheet.create({
  frame: { position: 'absolute', left: door.you, bottom: 0, borderWidth: door.face.youRing },
  window: { overflow: 'hidden' },
});
