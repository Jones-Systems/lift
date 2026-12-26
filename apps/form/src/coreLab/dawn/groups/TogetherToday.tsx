import { useEffect, useRef, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { Icon } from '../../../features/shared/icons';
import { PressFeedback } from '../../../features/shared/motionPrimitives';
import { useReduceMotion } from '../../../features/shared/motionProvider';
import { tokens as v3 } from '../../../features/shared/editions.tokens';
import type { Theme } from '../../contract';
import { Face } from '../../groups/art';
import { s } from '../../groups/ui';
import { useStudioFontScale } from '../../typeScale';
import { crew } from './crew.tokens';
import { together } from './horizon.tokens';
import { Words } from './lettering';
import { Cheer } from './MessageCheer';
import { nameOf, visibleCheckIns, type CheckIn, type Room } from './model';
import { Glow, lift, Rise } from './motion';
import { FeelingMark } from './TogetherMarks';

const cheerFor = (room: Room, id: string): Room =>
  ({ ...room, checkIns: room.checkIns.map(item => item.id === id ? { ...item, cheered: !item.cheered } : item) });

/** A card that was just added comes up into the row. The others are already there. */
function Card({ fresh, style, children }: { fresh: boolean; style: StyleProp<ViewStyle>; children: ReactNode }) {
  const reduced = useReduceMotion();
  const up = useSharedValue(fresh && !reduced ? 0 : 1);
  useEffect(() => {
    up.value = reduced ? 1 : withSpring(1, lift);
    return () => cancelAnimation(up);
  }, [reduced, up]);
  const rising = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - up.value) * 60 }] }));
  return <Animated.View style={[style, rising]}>{children}</Animated.View>;
}

function Arrival({ theme, room, item, wide, fresh, change, takeBack }: {
  theme: Theme; room: Room; item: CheckIn; wide: boolean; fresh: boolean; change(room: Room): void; takeBack(): void;
}) {
  const mine = item.author === 'me';
  const ink = mine ? crew.color.ownInk : theme.ink;
  return (
    <Card fresh={fresh} style={wide ? styles.wide : styles.card}>
      <View style={styles.person}>
        <Face who={nameOf(room, item.author)} size={together.card.face} />
        <View style={s.shrink}>
          <Words theme={theme} role="strong">{mine ? 'You' : nameOf(room, item.author)}</Words>
          <Words theme={theme} role="note" color={theme.muted}>{item.when}</Words>
        </View>
      </View>
      <View style={styles.grow}>
        <View style={styles.aura} pointerEvents="none"><Glow active={fresh} radius={crew.radius.card} /></View>
        <View style={[styles.bubble, { backgroundColor: mine ? crew.color.own : crew.color.sand }]}>
          <View style={styles.feeling}>
            <FeelingMark feeling={item.feeling} size={mine ? 32 : 26} plate={mine} />
            <Words theme={theme} role="strong" color={ink} style={s.shrink}>{item.feeling}</Words>
          </View>
          {!!item.note && <Words theme={theme} color={ink}>{item.note}</Words>}
          <View style={styles.foot}>
            {mine ? (
              <PressFeedback accessibilityLabel="Take it back" onPress={takeBack} style={styles.back}>
                <Icon name="undo-2" size={18} color={ink} />
                <Words theme={theme} role="noteStrong" color={ink}>Take it back</Words>
              </PressFeedback>
            ) : <Cheer theme={theme} room={room} item={item} author={nameOf(room, item.author)} wordy toggle={() => change(cheerFor(room, item.id))} />}
          </View>
        </View>
      </View>
    </Card>
  );
}

/** Today's check-ins, yours first and then the newest. They go sideways, so the page stays short however many there are. */
export function TogetherToday({ theme, room, change, padding, fresh, takeBack }: {
  theme: Theme; room: Room; change(room: Room): void; padding: number; takeBack(): void;
  /** The check-in that was just added on this visit. */
  fresh?: string;
}) {
  const wide = useStudioFontScale() > 1.3;
  const strip = useRef<ScrollView>(null);
  // Yours lands first in the row, so the row goes back to its start to show it.
  useEffect(() => { if (fresh) strip.current?.scrollTo({ x: 0, animated: false }); }, [fresh]);
  const cards = [...visibleCheckIns(room)].reverse().map(item => (
    <Arrival key={item.id} theme={theme} room={room} item={item} wide={wide} fresh={item.id === fresh} change={change} takeBack={takeBack} />
  ));
  if (wide) return <View style={[styles.stack, { paddingHorizontal: padding }]}>{cards}</View>;
  return (
    <Rise>
      <ScrollView ref={strip} horizontal showsHorizontalScrollIndicator={false} accessibilityLabel="Today’s check-ins, side by side"
        contentContainerStyle={[styles.strip, { paddingHorizontal: padding }]}>
        {cards}
      </ScrollView>
    </Rise>
  );
}

const styles = StyleSheet.create({
  // Every card is as tall as the tallest, so the row ends in one line.
  strip: { gap: v3.space.s12, alignItems: 'stretch' },
  stack: { gap: v3.space.s20 },
  wide: { width: '100%' },
  card: { width: together.card.width },
  grow: { flexGrow: 1 },
  person: { flexDirection: 'row', alignItems: 'center', gap: v3.space.s10, marginBottom: v3.space.s8 },
  bubble: { flexGrow: 1, borderRadius: crew.radius.bubble, borderTopLeftRadius: crew.radius.tail, padding: v3.space.s14, paddingBottom: v3.space.s6, gap: v3.space.s6 },
  aura: { position: 'absolute', left: -v3.space.s8, right: -v3.space.s8, top: -v3.space.s8, bottom: -v3.space.s8 },
  feeling: { flexDirection: 'row', alignItems: 'center', gap: v3.space.s8 },
  foot: { flexGrow: 1, justifyContent: 'flex-end', alignItems: 'flex-start' },
  back: { flexDirection: 'row', alignItems: 'center', gap: v3.space.s8, minHeight: v3.size.touchMinimum, paddingRight: v3.space.s12 },
});
