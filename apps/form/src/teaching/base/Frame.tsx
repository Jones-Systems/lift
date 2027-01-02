// The whole app's frame, with one thing added: the small lesson panel that rises over Today on a day when a lesson is due.
import { useEffect, useState, type ComponentType, type ReactNode } from 'react';
import { Animated, Easing, View, useWindowDimensions } from 'react-native';
import { Frame as App } from '../../daylight/open/Frame';
import { SAFE } from '../../daylight/open/tokens';
import { Behind } from '../../daylight/shared/Layers';
import { lift } from '../../daylight/shared/tokens';
import { useForm } from '../../whole/core/store';
import { Tap } from '../../whole/kit';
import { makeStyles, motion, space, useLook } from '../../whole/look';
import { SpotContext } from '../../whole/place';
import { useLessons } from '../core/keep';
import { k, sizes } from './tokens';

/** `Panel` is what rises over Today. It only draws its inside; the frame brings it in and takes it away. */
export function makeFrame(Panel: ComponentType): ComponentType {
  return function Frame() {
    const { nav } = useForm().s, { due } = useLessons(), styles = useStyles(), home = nav.tab === 'today' && nav.stacks.today.length === 1 && !nav.covers.length, over = !!nav.sheet || nav.coach, panel = home && !!due;
    return <View style={styles.fill}><Behind hidden={panel && !over}><App /></Behind>{panel ? <View pointerEvents={over ? 'none' : 'box-none'} style={[styles.fill, over && styles.gone]}><Rise><Panel /></Rise></View> : null}</View>;
  };
}
/** Comes up after Today has had a moment to be seen. A tap above it puts it away for the day. */
function Rise({ children }: { children: ReactNode }) {
  const styles = useStyles(), { calm } = useLook(), { notNow } = useLessons(), { height } = useWindowDimensions(), [at] = useState(() => new Animated.Value(0));
  useEffect(() => { const run = Animated.timing(at, { toValue: 1, delay: calm ? 0 : k.wait, duration: calm ? 1 : motion.settle + 80, easing: Easing.out(Easing.cubic), useNativeDriver: false }); run.start(); return () => run.stop(); }, [at, calm]);
  return <View testID="lesson-panel" role="dialog" aria-label="Today’s lesson" accessibilityViewIsModal style={styles.over}>
    <Animated.View style={[styles.fill, { opacity: at }]}><Tap label="Not today" testID="panel-away" down={null} onPress={notNow} style={styles.scrim}><View /></Tap></Animated.View>
    <Animated.View style={[styles.panel, lift.high, { maxHeight: height - SAFE.top - k.sheetTop, opacity: at.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 1, 1] }), transform: [{ translateY: at.interpolate({ inputRange: [0, 1], outputRange: [k.rise, 0] }) }] }]}>
      <SpotContext.Provider value={{ place: 'sheet', showing: true, canBack: false, top: 0, bottom: SAFE.bottom + space.s8 }}>{children}</SpotContext.Provider>
    </Animated.View>
  </View>;
}
const useStyles = makeStyles(({ c }) => ({
  fill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }, gone: { display: 'none' }, over: { flex: 1, justifyContent: 'flex-end' }, scrim: { flex: 1, backgroundColor: c.scrim, ...sizes.dim }, panel: { backgroundColor: c.panel, ...sizes.panel, overflow: 'hidden' },
}));
