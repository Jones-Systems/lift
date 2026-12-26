import { Fragment, useEffect, type ReactNode } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { Icon } from '../../../features/shared/icons';
import { PressFeedback } from '../../../features/shared/motionPrimitives';
import { useReduceMotion } from '../../../features/shared/motionProvider';
import { tokens as v3 } from '../../../features/shared/editions.tokens';
import type { Theme } from '../../contract';
import { Face } from '../../groups/art';
import { Words } from './lettering';
import { useStudioFontScale } from '../../typeScale';
import { crew } from './crew.tokens';
import { people } from './horizon.tokens';
import type { Identity } from './model';
import { lift, Rise } from './motion';

function Friend({ theme, who, you, size, open, press }: {
  theme: Theme; who: Identity; you: boolean; size: number; open: boolean; press(): void;
}) {
  const reduced = useReduceMotion();
  const up = useSharedValue(open ? 1 : 0);
  useEffect(() => {
    up.value = reduced ? Number(open) : withSpring(Number(open), lift);
    return () => cancelAnimation(up);
  }, [open, reduced, up]);
  const raised = useAnimatedStyle(() => ({ transform: [{ translateY: up.value * -8 }, { scale: 1 + up.value * 0.06 }] }));
  const rim = open ? crew.color.sunDeep : you ? crew.color.own : theme.card;
  return (
    <PressFeedback accessibilityLabel={you ? `${who}, you` : who} accessibilityHint="Shows how they are today"
      accessibilityState={{ expanded: open }} onPress={press} style={styles.friend}>
      <Animated.View style={[styles.rim, { borderColor: rim }, raised]}><Face who={who} size={size} /></Animated.View>
      <Words theme={theme} role="strong" style={styles.name}>{who}{you ? ' (you)' : ''}</Words>
    </PressFeedback>
  );
}

/** Everyone who chose to be seen, gathered loosely the way people stand. The order says nothing about anyone. */
export function PeopleCluster({ theme, shown, alias, open, select, invite, panel }: {
  theme: Theme; shown: Identity[]; alias: Identity; open?: Identity; select(who?: Identity): void;
  /** Offers the empty spot. Left out when there is nobody left to add. */
  invite?(): void;
  /** Opens right under the row it belongs to. */
  panel?: ReactNode;
}) {
  const { width } = useWindowDimensions();
  const large = useStudioFontScale() > 1.3;
  const size = width < 365 ? people.faceSmall : people.face;
  const across = large ? 2 : 3;
  const row = (i: number) => Math.floor(i / across);
  const chosen = open ? shown.indexOf(open) : shown.length;
  const last = shown.length - (invite ? 0 : 1);
  const lower = (i: number) => !large && i % 3 === 1 && styles.lower;
  return (
    <View style={styles.crowd}>
      <View style={styles.ground} pointerEvents="none" aria-hidden>
        <Svg width="100%" height="100%" viewBox="0 0 390 300" preserveAspectRatio="none">
          <Path d="M0 62C70 6 210 -14 390 40V262C300 306 120 300 0 244Z" fill={crew.color.warmSoft} />
        </Svg>
      </View>
      {shown.map((who, i) => (
        <Fragment key={who}>
          <Rise index={i} distance={44} tilt={i % 2 ? 7 : -7} style={[styles.spot, large && styles.half, lower(i)]}>
            <Friend theme={theme} who={who} you={who === alias} size={size} open={open === who} press={() => select(open === who ? undefined : who)} />
          </Rise>
          {row(i) === row(chosen) && row(i) < row(last) && (i + 1) % across === 0 && panel}
        </Fragment>
      ))}
      {invite && (
        <Rise index={shown.length} distance={44} style={[styles.spare, large && styles.half, shown.length % 3 > 0 && lower(1)]}>
          <PressFeedback accessibilityLabel="Invite a sample member" onPress={invite} style={styles.friend}>
            <View style={[styles.empty, { width: size + people.ring * 2, height: size + people.ring * 2, borderColor: theme.action, backgroundColor: theme.paper }]}>
              <Icon name="plus" size={30} color={theme.action} />
            </View>
            <Words theme={theme} role="strong" color={theme.action} style={styles.name}>Invite a sample member</Words>
          </PressFeedback>
        </Rise>
      )}
      {row(chosen) >= row(last) && panel}
    </View>
  );
}

const styles = StyleSheet.create({
  crowd: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', rowGap: v3.space.s6, paddingTop: v3.space.s20, paddingBottom: v3.space.s36 },
  ground: { position: 'absolute', left: -people.bleed, right: -people.bleed, top: 0, bottom: 0 },
  spot: { width: people.third },
  half: { width: people.half },
  lower: { marginTop: people.drop },
  spare: { width: people.spare },
  friend: { alignItems: 'center', gap: v3.space.s6 },
  rim: { borderWidth: people.ring, borderRadius: crew.radius.pill },
  empty: { borderRadius: crew.radius.pill, borderWidth: v3.stroke.focus, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center' },
  name: { fontSize: v3.typeSize.pt17, lineHeight: v3.leading.pt22, textAlign: 'center' },
});
