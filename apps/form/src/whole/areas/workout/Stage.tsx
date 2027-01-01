// The middle of a workout: the person large, or the cues with the person small in the corner. Either one brings back the other.
import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, ScrollView, View } from 'react-native';
import { clipFor } from '../../../movements/figure/clips';
import { cuesFor, markSeen, nameOf } from '../../core/facts';
import { useForm } from '../../core/store';
import { Button, Icon, LastTime, Txt } from '../../kit';
import { makeStyles, motion, size, space, useLook } from '../../look';
import { Person } from '../../person';
import { sizes } from './tokens';

/** How many full movements play before the cues take over, and how long a still picture leads when nothing moves. */
const SMALL = 96, PLAYS = 2, STILL = 5000, SETTLE = 350;

export function Stage({ id, moveKey, held }: { id: string; moveKey: string; /** Something covers it, so the showing waits. */ held: boolean }) {
  const { s, set, go } = useForm(), styles = useStyles(), { calm, roomy, short } = useLook(), seen = !!s.live?.seen.includes(moveKey);
  const [big, setBig] = useState(!seen), [chosen, setChosen] = useState(false), [room, setRoom] = useState<{ w: number; h: number } | null>(null), [at] = useState(() => new Animated.Value(seen ? 1 : 0)), last = useRef(0);
  const show = useCallback((large: boolean, byHand: boolean) => {
    // A second tap this soon belongs to the first, or was aimed at what stood there before.
    if (byHand && Date.now() - last.current < SETTLE) return; last.current = Date.now();
    if (byHand) setChosen(true); setBig(large); if (!large) set((f) => markSeen(f, moveKey));
  }, [moveKey, set]);
  useEffect(() => {
    const run = Animated.timing(at, { toValue: big ? 0 : 1, duration: calm ? motion.quick : motion.move, easing: Easing.inOut(Easing.cubic), useNativeDriver: false }); run.start(); return () => run.stop();
  }, [at, big, calm]);
  useEffect(() => {
    if (!big || chosen || held) return undefined;
    const timer = setTimeout(() => show(false, false), calm ? STILL : clipFor(id).durationMs * PLAYS + 400); return () => clearTimeout(timer);
  }, [big, calm, chosen, held, id, show]);

  const cues = cuesFor(s, id).filter((x) => !x.hidden), name = nameOf(id), mini = short ? SMALL : size.mini, side = room ? Math.min(room.w, room.h) : 0, scale = side ? mini / side : 1;
  const go2 = (to: number) => at.interpolate({ inputRange: [0, 1], outputRange: [0, to] });
  // With less motion the person fades between the two places instead of travelling.
  const place = calm ? { opacity: at.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 0, 1] }) } : null;
  const move = room ? { transform: [{ translateX: go2(size.gutter + mini / 2 - room.w / 2) }, { translateY: go2(mini / 2 - room.h / 2) }, { scale: at.interpolate({ inputRange: [0, 1], outputRange: [1, scale] }) }] } : null;
  return <View style={styles.room} testID={big ? 'stage-person' : 'stage-cues'} onLayout={(e) => { const { width: w, height: h } = e.nativeEvent.layout; setRoom((was) => (was?.w === w && was.h === h ? was : { w, h })); }}>
    <Animated.View style={[styles.square, { opacity: at }]} />
    <Animated.View pointerEvents={big ? 'none' : 'auto'} aria-hidden={big} accessibilityElementsHidden={big} importantForAccessibility={big ? 'no-hide-descendants' : 'auto'} style={[styles.cues, { opacity: at.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, 0, 1] }) }]}>
      <ScrollView contentContainerStyle={styles.cueScroll} testID="cue-list">
        <View style={styles.cueHead}>{short ? null : <Txt role="sectionTitle" accessibilityRole="header">Cues</Txt>}<Button small kind="plain" icon="settings-2" label="Edit cues" testID="edit-cues" onPress={() => go('cues', { id })} style={styles.edit} /></View>
        {cues.length ? cues.map((cue) => <View key={cue.text} style={styles.cue}><View style={styles.bullet} /><Txt role={short ? 'bodyStrong' : 'button'} style={styles.cueText}>{cue.text}</Txt></View>) : <Txt tone="soft">You've hidden every cue for this movement.</Txt>}
        {roomy ? <LastTime id={id} /> : null}
      </ScrollView>
    </Animated.View>
    {room ? <Animated.View pointerEvents="box-none" style={[styles.person, { left: (room.w - side) / 2, top: (room.h - side) / 2, width: side, height: side }, move, place]}>
      <Pressable testID="person" accessibilityRole="button" accessibilityLabel={big ? `${name}. Show the cues` : `Show ${name} large`} onPress={() => show(!big, true)} style={styles.fill}><View pointerEvents="none" style={styles.fill}><Person id={id} playing={!held} /></View></Pressable>
    </Animated.View> : null}
    {big ? <Pressable testID="peek" accessibilityRole="button" accessibilityLabel={`Cues. ${cues[0]?.text ?? ''}`} accessibilityHint="Shows every cue" onPress={() => show(false, true)} style={styles.peek}><View style={styles.peekHead}><Txt role="bodyStrong">Cues</Txt><Icon name="maximize-2" box={size.iconSmall} tone="soft" /></View>{roomy ? null : <Txt role="caption" numberOfLines={4}>{cues[0]?.text ?? ''}</Txt>}</Pressable> : null}
  </View>;
}
const useStyles = makeStyles(({ c, short }) => ({
  room: { flex: 1, minHeight: short ? SMALL : size.mini }, fill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }, person: { position: 'absolute' },
  square: { position: 'absolute', left: size.gutter, top: 0, width: short ? SMALL : size.mini, height: short ? SMALL : size.mini, borderRadius: size.card, backgroundColor: c.panel },
  peek: { position: 'absolute', left: size.gutter, top: 0, width: size.mini, minHeight: size.target, borderRadius: size.card, backgroundColor: c.panel, padding: space.s12, gap: space.s4 }, peekHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cues: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }, cueScroll: { paddingHorizontal: size.gutter, paddingBottom: space.s16, gap: short ? space.s8 : space.s12, ...(short && { paddingLeft: size.gutter + SMALL + space.s16 }) },
  cueHead: short ? { alignItems: 'flex-start' as const } : { marginLeft: size.mini + space.s16, minHeight: size.mini, justifyContent: 'center', alignItems: 'flex-start' }, edit: { paddingHorizontal: 0 },
  cue: { flexDirection: 'row', gap: space.s12 }, bullet: { ...sizes.bullet, backgroundColor: c.action, marginTop: space.s8 }, cueText: { flex: 1 },
}));
