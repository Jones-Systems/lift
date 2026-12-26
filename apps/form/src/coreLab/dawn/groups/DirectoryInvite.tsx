// An invite that arrived: a small letter at the door. The card inside slides up once. Nothing asks for an answer.
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { tokens as v3 } from '../../../features/shared/editions.tokens';
import { Icon } from '../../../features/shared/icons';
import { PressFeedback } from '../../../features/shared/motionPrimitives';
import { useReduceMotion } from '../../../features/shared/motionProvider';
import type { Theme } from '../../contract';
import { s } from '../../groups/ui';
import { Type } from '../../kit';
import { crew } from './crew.tokens';
import { door, letter } from './directory.tokens';
import { swell } from './DirectoryDoor';
import { useRoom } from './DirectoryFrame';
import type { Listing } from './model';
import { useSeen } from './motion';

const unfold = { stiffness: 46, damping: 13.2, mass: 1 } as const;

function Letter({ width }: { width: number }) {
  const k = width / door.card.letter;
  const box = { width, height: 80 * k, viewBox: '0 0 104 80' };
  const reduced = useReduceMotion();
  const { ref, seen } = useSeen(!reduced);
  const open = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    if (reduced) open.value = 1;
    else if (seen) open.value = withDelay(260, withSpring(1, unfold));
    return () => cancelAnimation(open);
  }, [seen, reduced, open]);
  // Never further down than the pocket can hide.
  const card = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - open.value) * 12 * k }] }));
  return (
    <View ref={ref} collapsable={false} style={{ width: box.width, height: box.height }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
      <Svg {...box} style={StyleSheet.absoluteFill}>
        <Path d="M4 40L47 6Q52 2 57 6L100 40Z" fill={letter.flap} />
        <Rect x={4} y={38} width={96} height={38} rx={3} fill={letter.back} />
      </Svg>
      <Animated.View style={[StyleSheet.absoluteFill, card]}>
        <Svg {...box}>
          <Rect x={16} y={9} width={72} height={54.5} rx={3} fill={letter.line} />
          <Rect x={20} y={13} width={64} height={49} rx={1.5} fill={door.night.sky} />
          <Path d="M50 18a10 10 0 1 0 12 14q-14 2-12-14" fill={door.night.moon} />
          <Circle cx={32} cy={21} r={1.2} fill={door.night.star} /><Circle cx={73} cy={23} r={1.2} fill={door.night.star} /><Circle cx={39} cy={31} r={0.9} fill={door.night.star} />
          <Path d="M20 42Q35 33 52 40T84 37V62H20Z" fill={door.night.near} />
        </Svg>
      </Animated.View>
      <Svg {...box} style={StyleSheet.absoluteFill}>
        <Path d="M4 39L49 60Q52 61.5 55 60L100 39V73a3 3 0 0 1 -3 3H7a3 3 0 0 1 -3 -3Z" fill={letter.pocket} />
        <Path d="M6 75L45 58M98 75L59 58" stroke={letter.fold} strokeWidth={1.2} strokeLinecap="round" />
      </Svg>
    </View>
  );
}

export function Invite({ theme, group, open }: { theme: Theme; group: Listing; open(): void }) {
  const { large, narrow } = useRoom();
  return (
    <PressFeedback kind="row" onPress={open} accessibilityLabel={`Look inside the sample invite from ${group.title}`}
      accessibilityHint="Opening it does not answer it" testID="groups-invite" scale={swell} style={[styles.invite, narrow && styles.tight, large && styles.stacked]}>
      <Letter width={narrow ? door.card.letterSmall : door.card.letter} />
      <View style={[large ? undefined : s.fill, styles.words]}>
        <Type theme={theme} role="caption" color={theme.muted}>{narrow ? 'Sample invite' : 'Sample invite · no rush'}</Type>
        <Type theme={theme} role="strong">{group.title} invited you</Type>
        {!narrow && <View style={styles.look}>
          <Type theme={theme} role="strong" color={theme.action} style={styles.lookText}>Look inside</Type>
          <Icon name="chevron-right" size={18} color={theme.action} />
        </View>}
      </View>
      {narrow && !large && <Icon name="chevron-right" size={21} color={theme.action} />}
    </PressFeedback>
  );
}

const styles = StyleSheet.create({
  invite: { flexDirection: 'row', alignItems: 'center', gap: v3.space.s14, backgroundColor: crew.color.warmSoft,
    borderTopLeftRadius: crew.radius.tail, borderTopRightRadius: crew.radius.card, borderBottomLeftRadius: crew.radius.card, borderBottomRightRadius: crew.radius.card,
    paddingHorizontal: v3.space.s14, paddingVertical: v3.space.s10, minHeight: v3.size.pt88 },
  tight: { gap: v3.space.s12, paddingHorizontal: v3.space.s12, paddingVertical: v3.space.s6, minHeight: v3.size.pt76 },
  stacked: { flexDirection: 'column', alignItems: 'flex-start' },
  words: { gap: v3.space.s2 },
  look: { flexDirection: 'row', alignItems: 'center', gap: v3.space.s2 },
  lookText: { fontSize: v3.typeSize.pt16, lineHeight: v3.leading.pt22 },
});
