// The moment after sharing: the card settles once in front of the group's own land while the light opens behind it.
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import { PressFeedback } from '../../../features/shared/motionPrimitives';
import { useReduceMotion } from '../../../features/shared/motionProvider';
import type { Theme } from '../../contract';
import { Print } from '../../groups/art';
import { Link } from '../../groups/ui';
import { usePressGuard } from '../../usePressGuard';
import { Words } from './lettering';
import { visibleRoster, type Room, type SharedWorkout } from './model';
import { audienceName } from './ShareAudience';
import { ShareFrame, useSharePage } from './ShareFrame';
import { ShareScene } from './ShareScene';
import { sceneArt, shareArt as art } from './workout.tokens';
import { WorkoutCard } from './WorkoutCard';
import { crew } from './crew.tokens';

export function ShareSent({ theme, rooms, from, sent, workout, note, backLabel, undo, see, back }: {
  theme: Theme; rooms: readonly Room[];
  /** The group this was opened from. If it went there, that is the one to go back to. */
  from?: string; sent: readonly string[]; workout: SharedWorkout; note?: string; backLabel: string;
  undo(): void; see(id: string): void; back(): void;
}) {
  const reduced = useReduceMotion();
  const { inset, height, short } = useSharePage();
  const guard = usePressGuard();
  // The tap that opened this page never presses a button on it.
  useState(() => guard.take());
  const once = (run: () => void) => () => { if (guard.take()) run(); };
  const homes = rooms.filter(room => sent.includes(room.group.id)).sort((a, b) => Number(b.group.id === from) - Number(a.group.id === from));
  const landed = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    landed.value = reduced ? 1 : withDelay(40, withSpring(1, sceneArt.landing));
    return () => cancelAnimation(landed);
  }, [landed, reduced]);
  // It comes down from above, so it never passes over the words. A small screen has only a little sky to come from.
  const drop = short ? sceneArt.drop.short : sceneArt.drop.tall;
  const settle = useAnimatedStyle(() => ({ transform: [{ translateY: (landed.value - 1) * drop }] }));
  if (!homes.length) return null;
  const several = homes.length > 1;
  const land = homes[0].group.art;
  // Who is in these groups. It says nothing about who has seen it.
  const tight = short && several;
  const faces = tight ? [] : [...new Set(homes.flatMap(visibleRoster))].slice(0, 5);
  const sky = tight ? art.sky.tight : short ? art.sky.sentShort : height < 780 ? art.sky.middle : several || note ? art.sky.tall : art.sky.sent;
  return (
    <ShareFrame theme={theme} testID="share-sent" back={back} backLabel={backLabel} fill
      button={several ? `See it in ${homes[0].group.title}` : 'See it in the chat'} icon="message-square" onPress={once(() => see(homes[0].group.id))}
      extra={(
        <View style={styles.pair}>
          <Link theme={theme} label="Take it back" icon="undo-2" onPress={once(undo)} />
          <Link theme={theme} label={backLabel === 'Recap' ? 'Back to recap' : 'Done'} onPress={once(back)} />
        </View>
      )}>
      <View accessible accessibilityLiveRegion="polite" aria-live="polite" style={styles.words}>
        <Words theme={theme} role="title" style={[styles.headline, short && styles.shorter]}>{`Shared with ${audienceName(rooms, sent)}`}</Words>
        {!short && <Words theme={theme} color={theme.muted} style={styles.center}>You can take it back whenever you like.</Words>}
      </View>
      <ShareScene theme={theme} land={land} faces={faces} size={tight ? 'tight' : short ? 'short' : 'tall'} inset={inset} sun={sky * 0.87}>
        <Animated.View style={settle}>
          <WorkoutCard theme={theme} workout={workout} own arriving sky={sky} />
          {!!note && <View style={styles.note}><Words theme={theme} color={crew.color.ownInk}>{note}</Words></View>}
        </Animated.View>
        {several && (
          <View style={[styles.homes, tight && styles.near]}>
            {homes.slice(1).map(({ group }) => (
              <PressFeedback key={group.id} accessibilityLabel={`See it in ${group.title}`} onPress={once(() => see(group.id))}
                style={[styles.home, { backgroundColor: theme.card }]}>
                <View style={styles.orb}><Print theme={theme} art={group.art} size={art.home} /></View>
                <Words theme={theme} role="strong" color={theme.action} style={styles.homeName}>{`See it in ${group.title}`}</Words>
              </PressFeedback>
            ))}
          </View>
        )}
      </ShareScene>
    </ShareFrame>
  );
}

const styles = StyleSheet.create({
  headline: { fontSize: art.headline, lineHeight: art.headlineLead, letterSpacing: art.headlineTrack, textAlign: 'center' },
  shorter: { fontSize: art.barTitle, lineHeight: art.barTitleLead },
  center: { textAlign: 'center' },
  words: { gap: art.close, alignItems: 'center' },
  note: { alignSelf: 'flex-end', maxWidth: art.noteWidth, marginTop: art.gap, paddingHorizontal: art.field.pad, paddingVertical: art.gap,
    borderRadius: crew.radius.bubble, borderBottomRightRadius: crew.radius.tail, backgroundColor: crew.color.own },
  pair: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-evenly', columnGap: art.block },
  homes: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: art.gap, marginTop: art.gap },
  near: { marginTop: art.close * 1.5 },
  home: { flexDirection: 'row', alignItems: 'center', gap: art.close * 2, minHeight: art.toggle.height, borderRadius: art.toggle.radius,
    paddingLeft: art.close * 2, paddingRight: art.toggle.pad },
  homeName: { flexShrink: 1, fontSize: art.field.size, lineHeight: art.field.lead },
  orb: { width: art.home, height: art.home, borderRadius: art.home / 2, overflow: 'hidden' },
});
