// An invite that arrived: a small letter at the door. Its flap opens once and what is inside looks out. Nothing asks for an answer.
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
import { useRoom } from './DirectoryFrame';
import type { Listing } from './model';
import { useSeen } from './motion';

const unfold = { stiffness: 70, damping: 13, mass: 1 } as const;
const box = { width: door.card.letter, height: door.card.letterHeight, viewBox: '0 0 104 80' };

function Letter() {
  const reduced = useReduceMotion();
  const { ref, seen } = useSeen(!reduced);
  const open = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    if (reduced) open.value = 1;
    else if (seen) open.value = withDelay(620, withSpring(1, unfold));
    return () => cancelAnimation(open);
  }, [seen, reduced, open]);
  // The flap turns over its top edge: first half in front of the card, second half behind it.
  const shut = useAnimatedStyle(() => ({ transform: [{ scaleY: Math.max(0.001, 1 - open.value * 2) }] }));
  const back = useAnimatedStyle(() => ({ transform: [{ scaleY: Math.max(0.001, open.value * 2 - 1) }] }));
  const card = useAnimatedStyle(() => ({ transform: [{ translateY: 18 - 18 * Math.max(0, open.value * 1.6 - 0.6) }, { rotate: `${-3 * open.value}deg` }] }));
  const lean = useAnimatedStyle(() => ({ transform: [{ rotate: `${-7 * open.value}deg` }] }));
  return (
    <View ref={ref} collapsable={false} style={styles.letter} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
      <Animated.View style={[StyleSheet.absoluteFill, lean]}>
        <Svg {...box} style={StyleSheet.absoluteFill}><Rect x={6} y={26} width={92} height={52} rx={8} fill={letter.back} /></Svg>
        <Animated.View style={[styles.flapUp, back]}>
          <Svg width={box.width} height={28} viewBox="0 0 104 28"><Path d="M8 28L46 3Q52 -1 58 3L96 28Z" fill={letter.back} /></Svg>
        </Animated.View>
        <Animated.View style={[StyleSheet.absoluteFill, card]}>
          <Svg {...box}>
            <Rect x={17} y={8} width={70} height={52} rx={8} fill={letter.line} />
            <Rect x={21} y={12} width={62} height={44} rx={5} fill={door.night.sky} />
            <Path d="M50 17a12 12 0 1 0 14 16q-16 2-14-16" fill={door.night.moon} />
            <Circle cx={33} cy={22} r={1.6} fill={door.night.star} /><Circle cx={73} cy={24} r={1.6} fill={door.night.star} /><Circle cx={38} cy={34} r={1.2} fill={door.night.star} />
            <Path d="M21 44Q36 34 52 43T83 40V56H21Z" fill={door.night.near} />
          </Svg>
        </Animated.View>
        <Svg {...box} style={StyleSheet.absoluteFill}>
          <Path d="M6 32L45 57Q52 61 59 57L98 32V70a8 8 0 0 1 -8 8H14a8 8 0 0 1 -8 -8Z" fill={letter.pocket} />
          <Path d="M9 76L43 54M95 76L61 54" stroke={letter.fold} strokeWidth={2.5} strokeLinecap="round" />
        </Svg>
        <Animated.View style={[styles.flapDown, shut]}>
          <Svg width={box.width} height={40} viewBox="0 0 104 40">
            <Path d="M4 5Q7 0 13 0H91Q97 0 100 5L60 34Q52 40 44 34Z" fill={letter.flap} />
            <Circle cx={52} cy={28} r={6} fill={letter.seal} />
          </Svg>
        </Animated.View>
      </Animated.View>
    </View>
  );
}

export function Invite({ theme, group, open }: { theme: Theme; group: Listing; open(): void }) {
  const { large, narrow } = useRoom();
  return (
    <PressFeedback kind="row" onPress={open} accessibilityLabel={`Look inside the sample invite from ${group.title}`}
      accessibilityHint="Opening it does not answer it" testID="groups-invite" style={[styles.invite, large && styles.stacked]}>
      <Letter />
      <View style={[large ? undefined : s.fill, styles.words]}>
        <Type theme={theme} role="caption" color={theme.muted}>{narrow ? 'Sample invite' : 'Sample invite · no rush'}</Type>
        <Type theme={theme} role="strong">{group.title} invited you</Type>
        <View style={styles.look}>
          <Type theme={theme} role="strong" color={theme.action} style={styles.lookText}>Look inside</Type>
          <Icon name="chevron-right" size={18} color={theme.action} />
        </View>
      </View>
    </PressFeedback>
  );
}

const styles = StyleSheet.create({
  invite: { flexDirection: 'row', alignItems: 'center', gap: v3.space.s14, backgroundColor: crew.color.warmSoft,
    borderTopLeftRadius: crew.radius.tail, borderTopRightRadius: crew.radius.card, borderBottomLeftRadius: crew.radius.card, borderBottomRightRadius: crew.radius.card,
    paddingHorizontal: v3.space.s14, paddingVertical: v3.space.s10, minHeight: v3.size.pt88 },
  stacked: { flexDirection: 'column', alignItems: 'flex-start' },
  words: { gap: v3.space.s2 },
  letter: { width: door.card.letter, height: door.card.letterHeight },
  look: { flexDirection: 'row', alignItems: 'center', gap: v3.space.s2 },
  lookText: { fontSize: v3.typeSize.pt16, lineHeight: v3.leading.pt22 },
  flapUp: { position: 'absolute', left: 0, top: 0, transformOrigin: 'bottom' },
  flapDown: { position: 'absolute', left: 0, top: v3.size.pt26, transformOrigin: 'top' },
});
