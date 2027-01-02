// The page every main screen stands on: the person fills the top, and the page rises up over them in one soft curve as you scroll.
import { useState, type ReactNode, type Ref } from 'react';
import { Animated, View, type ScrollView } from 'react-native';
import { IconButton, Txt } from '../../whole/kit';
import { useForm } from '../../whole/core/store';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { useSpot } from '../../whole/place';
import { Curve, Mat, type MatProps } from './Mat';
import { k, SAFE, sizes } from './tokens';

export function Leads({ mat, onMat, children, foot, testID, scroller, noBack }: { /** A tab, even when something lies under it. */ noBack?: boolean; mat: Omit<MatProps, 'children' | 'bare'>; /** Words and buttons that stand on the stage. */ onMat?: ReactNode; children: ReactNode; /** Stays in view at the bottom. */ foot?: ReactNode; testID?: string; scroller?: Ref<ScrollView> }) {
  const styles = useStyles(), { calm } = useLook(), { back } = useForm(), spot = useSpot(), [y] = useState(() => new Animated.Value(0)), [gone, setGone] = useState(false), [under, setUnder] = useState(false);
  const moved = (at: number) => { const away = at > mat.h * 0.7, past = at > mat.h - SAFE.top - (spot.canBack && !noBack ? sizes.glass.height : 0); if (away !== gone) setGone(away); if (past !== under) setUnder(past); };
  return <View testID={testID} style={styles.page}>
    <Animated.ScrollView ref={scroller} testID={testID ? `${testID}-scroll` : undefined} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} scrollEventThrottle={16} onScroll={Animated.event([{ nativeEvent: { contentOffset: { y } } }], { useNativeDriver: false, listener: (e: { nativeEvent: { contentOffset: { y: number } } }) => moved(e.nativeEvent.contentOffset.y) })} contentContainerStyle={{ paddingBottom: foot ? space.s24 : spot.bottom }}>
      <Animated.View style={calm ? null : { transform: [{ translateY: y.interpolate({ inputRange: [0, 1000], outputRange: [0, 1000 * k.slide], extrapolateLeft: 'clamp' }) }] }}><Mat {...mat} bare held={mat.held || gone}>{onMat}</Mat></Animated.View>
      <View style={styles.rise}><View style={styles.curve}><Curve /></View><View style={styles.body}>{children}</View></View>
    </Animated.ScrollView>
    {under ? <View pointerEvents="none" style={[styles.clock, spot.canBack && !noBack && styles.clockBack]} /> : null}
    {spot.canBack && !noBack ? <View style={styles.back}><IconButton icon="chevron-left" label="Back" testID="back" onPress={back} /></View> : null}
    {foot ? <View style={[styles.foot, { paddingBottom: spot.place === 'cover' ? spot.bottom : spot.bottom - space.s12 }]}>{foot}</View> : null}
  </View>;
}
/** A part of a page: space and a title, no box around it. */
export function Part({ title, end, children, testID }: { title?: string; end?: ReactNode; children?: ReactNode; testID?: string }) {
  const styles = useStyles(); return <View testID={testID} style={styles.part}>{title ? <View style={styles.partHead}><Txt role="sectionTitle" accessibilityRole="header" style={styles.grow}>{title}</Txt>{end}</View> : null}{children}</View>;
}
const useStyles = makeStyles(({ c, roomy }) => ({
  page: { flex: 1, backgroundColor: c.page }, rise: { marginTop: -k.curve, zIndex: 1 }, curve: { height: k.curve }, body: { backgroundColor: c.page, paddingHorizontal: size.gutter, paddingTop: space.s4, gap: space.s32 }, clock: { position: 'absolute', top: 0, left: 0, right: 0, height: SAFE.top - space.s8, backgroundColor: c.page, zIndex: 2 }, clockBack: { height: SAFE.top + sizes.glass.height + space.s4 },
  back: { position: 'absolute', zIndex: 2, left: space.s12, top: SAFE.top, backgroundColor: c.panel, ...sizes.glass, alignItems: 'center', justifyContent: 'center' }, foot: { zIndex: 2, paddingHorizontal: size.gutter, paddingTop: space.s8, backgroundColor: c.page },
  grow: { flex: 1, minWidth: 0 }, part: { gap: space.s12 }, partHead: { flexDirection: roomy ? 'column' : 'row', alignItems: roomy ? 'flex-start' : 'center', gap: space.s8, minHeight: size.buttonSmall },
}));
