// The moment after sharing: the card comes down and lands in front of the group's own landscape.
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { PressFeedback } from '../../../features/shared/motionPrimitives';
import { useReduceMotion } from '../../../features/shared/motionProvider';
import type { Theme } from '../../contract';
import { Print } from '../../groups/art';
import { Link } from '../../groups/ui';
import { usePressGuard } from '../../usePressGuard';
import { Words } from './lettering';
import type { Room, SharedWorkout } from './model';
import { lift, Rise } from './motion';
import { audienceName } from './ShareAudience';
import { ShareFrame, useSharePage } from './ShareFrame';
import { shareArt as art } from './workout.tokens';
import { WorkoutCard } from './WorkoutCard';
import { crew } from './crew.tokens';

function Hop({ index, children }: { index: number; children: React.ReactNode }) {
  const reduced = useReduceMotion();
  const up = useSharedValue(0);
  useEffect(() => {
    if (reduced) return;
    up.value = withDelay(620 + index * 130, withSequence(withTiming(1, { duration: 170 }), withSpring(0, lift)));
    return () => cancelAnimation(up);
  }, [index, reduced, up]);
  const hop = useAnimatedStyle(() => ({ transform: [{ translateY: -14 * up.value }] }));
  return <Animated.View style={hop}>{children}</Animated.View>;
}

export function ShareSent({ theme, rooms, sent, workout, note, backLabel, undo, see, back }: {
  theme: Theme; rooms: readonly Room[]; sent: readonly string[]; workout: SharedWorkout; note?: string; backLabel: string;
  undo(): void; see(id: string): void; back(): void;
}) {
  const reduced = useReduceMotion();
  const { inset, height, short } = useSharePage();
  const spill = height > 740 ? art.stage.spill : art.stage.spillShort;
  const guard = usePressGuard();
  // The tap that opened this page never presses a button on it.
  useState(() => guard.take());
  const once = (run: () => void) => () => { if (guard.take()) run(); };
  const homes = rooms.filter(room => sent.includes(room.group.id));
  const flight = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    flight.value = reduced ? 1 : withDelay(60, withSpring(1, { stiffness: 95, damping: 13, mass: 1 }));
    return () => cancelAnimation(flight);
  }, [flight, reduced]);
  const settle = useAnimatedStyle(() => ({
    // It lands from above, so it never passes over the words below it.
    transform: [{ translateY: (flight.value - 1) * 96 }, { rotate: `${(1 - flight.value) * -5}deg` }, { scale: 1.05 - 0.05 * flight.value }],
  }));
  if (!homes.length) return null;
  const several = homes.length > 1;
  const words = (
    <View accessible accessibilityLiveRegion="polite" aria-live="polite" style={styles.words}>
      <Words theme={theme} role="title" style={styles.headline}>{`Shared with ${audienceName(rooms, sent)}`}</Words>
      {!short && <Words theme={theme} color={theme.muted} style={styles.name}>You can take it back whenever you like.</Words>}
    </View>
  );
  return (
    <ShareFrame theme={theme} testID="share-sent" back={back} backLabel={backLabel}
      button={several ? `See it in ${homes[0].group.title}` : 'See it in the chat'} icon="message-square" onPress={once(() => see(homes[0].group.id))}
      extra={(
        <View style={styles.pair}>
          <Link theme={theme} label="Take it back" icon="undo-2" onPress={once(undo)} />
          <Link theme={theme} label={backLabel === 'Recap' ? 'Back to recap' : 'Done'} onPress={once(back)} />
        </View>
      )}>
      {short && words}
      <View style={styles.stage}>
        <Rise distance={60} style={{ marginHorizontal: -inset - spill }}>
          <Print theme={theme} art={homes[0].group.art} />
        </Rise>
        <Animated.View style={[styles.card, settle]}>
          <WorkoutCard theme={theme} workout={workout} own arriving />
          {!!note && <View style={styles.note}><Words theme={theme} color={crew.color.ownInk}>{note}</Words></View>}
        </Animated.View>
      </View>
      {!short && words}
      {several && (
        <View style={styles.homes}>
          {homes.map(({ group }, i) => (
            <Hop key={group.id} index={i}>
              <PressFeedback accessibilityLabel={`See it in ${group.title}`} onPress={once(() => see(group.id))} style={styles.home}>
                <View style={styles.orb}><Print theme={theme} art={group.art} size={art.orb} /></View>
                <Words theme={theme} role="note" style={styles.name}>{group.title}</Words>
              </PressFeedback>
            </Hop>
          ))}
        </View>
      )}
    </ShareFrame>
  );
}

const styles = StyleSheet.create({
  headline: { fontSize: art.headline, lineHeight: art.headlineLead, letterSpacing: art.headlineTrack, textAlign: 'center' },
  // The card passes in front of the words on its way up.
  stage: { zIndex: 1 },
  words: { gap: art.close, alignItems: 'center' },
  note: { alignSelf: 'flex-end', maxWidth: art.noteWidth, marginTop: art.gap, paddingHorizontal: art.field.pad, paddingVertical: art.gap,
    borderRadius: crew.radius.bubble, borderBottomRightRadius: crew.radius.tail, backgroundColor: crew.color.own },
  card: { marginTop: -art.stage.over },
  pair: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-evenly', columnGap: art.block },
  homes: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: art.tileGap },
  home: { minWidth: art.orb, maxWidth: art.tile, alignItems: 'center', gap: art.close },
  orb: { width: art.orb, height: art.orb, borderRadius: art.orb / 2, overflow: 'hidden' },
  name: { textAlign: 'center' },
});
