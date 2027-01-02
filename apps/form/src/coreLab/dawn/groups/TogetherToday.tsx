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
import { Opened } from './HorizonScroll';
import { together } from './horizon.tokens';
import { Words } from './lettering';
import { Cheer } from './MessageCheer';
import { nameOf, visibleCheckIns, type CheckIn, type Identity, type Room } from './model';
import { Glow, lift, Rise } from './motion';
import type { Draft } from './TogetherCheckIn';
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

/** One person's answer. The one being prepared is this same card in this same place, with a dashed ring while only its writer can see it. */
function Arrival({ theme, room, item, wide, fresh = false, draft = false, brief = false, seen, change, takeBack, person }: {
  theme: Theme; room: Room; item: CheckIn; wide: boolean; fresh?: boolean; draft?: boolean;
  /** Hardly any height is left, so only the answer itself has to stay in sight. Changing `seen` brings it back there. */
  brief?: boolean; seen?: string;
  change(room: Room): void; takeBack(): void; person(who: Identity): void;
}) {
  const mine = item.author === 'me';
  const ink = mine ? crew.color.ownInk : theme.ink;
  const who = nameOf(room, item.author);
  const head = (
    <>
      <Face who={who} size={together.card.face} />
      <View style={s.shrink}>
        <Words theme={theme} role="strong">{mine ? 'You' : who}</Words>
        <Words theme={theme} role="note" color={theme.muted}>{item.when}</Words>
      </View>
    </>
  );
  return (
    <Opened when={draft && !brief ? seen : null}><Card fresh={fresh || draft} style={[styles.full, wide ? styles.wide : styles.card]}>
      {mine ? <View style={styles.person}>{head}</View> : (
        <PressFeedback accessibilityLabel={`About ${who}. You can also block them there.`} onPress={() => person(who)} style={styles.person}>
          {head}
          <View style={styles.more}><Icon name="ellipsis" size={20} color={theme.muted} /></View>
        </PressFeedback>
      )}
      <Opened when={draft && brief ? seen : null} style={styles.grow}>
        <View style={styles.aura} pointerEvents="none"><Glow active={fresh} radius={crew.radius.card} /></View>
        {draft && <View pointerEvents="none" style={styles.ring} />}
        <View style={[styles.bubble, brief && styles.low, { backgroundColor: mine ? crew.color.own : crew.color.sand }]} testID={draft ? 'check-in-preview' : undefined}>
          <View style={styles.feeling}>
            <FeelingMark mark={item.mark} size={mine ? 34 : 28} plate={mine} />
            <Words theme={theme} role="strong" color={ink} style={[s.shrink, styles.words, !item.feeling && styles.hint]}>{item.feeling || 'Your words go here'}</Words>
          </View>
          {!!item.note && <Words theme={theme} color={ink}>{item.note}</Words>}
          {!brief && <View style={styles.foot}>
            {draft ? (
              <View style={styles.back}>
                <Icon name="eye" size={18} color={ink} />
                <Words theme={theme} role="note" color={ink} style={s.shrink}>Only you see it so far</Words>
              </View>
            ) : mine ? (
              <PressFeedback accessibilityLabel="Take it back" onPress={takeBack} style={styles.back}>
                <Icon name="undo-2" size={18} color={ink} />
                <Words theme={theme} role="noteStrong" color={ink}>Take it back</Words>
              </PressFeedback>
            ) : <Cheer theme={theme} room={room} item={item} author={who} wordy toggle={() => change(cheerFor(room, item.id))} />}
          </View>}
        </View>
      </Opened>
    </Card></Opened>
  );
}

/** Today's answers, yours first and then the newest. They go sideways, so the page stays short however many there are. */
export function TogetherToday({ theme, room, change, padding, fresh, draft, brief, seen, takeBack, person }: {
  theme: Theme; room: Room; change(room: Room): void; padding: number; takeBack(): void;
  /** Opens someone's own page, which is also where they can be blocked. */
  person(who: Identity): void;
  /** The reader's answer before it is sent, already where it will stand. */
  draft?: Draft; brief?: boolean; seen?: string;
  /** The check-in that was just added on this visit. */
  fresh?: string;
}) {
  const wide = useStudioFontScale() > 1.3;
  const strip = useRef<ScrollView>(null);
  // Yours lands first in the row, so the row goes back to its start to show it.
  const drafting = !!draft;
  useEffect(() => { if (fresh || drafting) strip.current?.scrollTo({ x: 0, animated: false }); }, [fresh, drafting]);
  const shared = { theme, room, wide, change, takeBack, person };
  const cards = [...visibleCheckIns(room)].reverse().map(item => <Arrival key={item.id} {...shared} item={item} fresh={item.id === fresh} />);
  if (draft) cards.unshift(<Arrival key="draft" {...shared} draft brief={brief} seen={seen} item={{ id: 'draft', author: 'me', mark: draft.mark, feeling: draft.feeling.trim(), note: draft.note?.trim() || undefined, when: 'Not sent yet', cheers: [] }} />);
  if (wide) return <View style={[styles.stack, { paddingHorizontal: padding }]}>{cards}</View>;
  return (
    <Rise>
      <ScrollView ref={strip} horizontal showsHorizontalScrollIndicator={false} accessibilityLabel="Today’s answers, side by side"
        contentContainerStyle={[styles.strip, { paddingHorizontal: padding }]}>
        {cards}
      </ScrollView>
    </Rise>
  );
}

const styles = StyleSheet.create({
  // Every card is as tall as the tallest, so the row ends in one line.
  strip: { gap: v3.space.s12, alignItems: 'stretch', paddingBottom: together.card.ring * 2 },
  stack: { gap: v3.space.s20 },
  full: { flexGrow: 1 },
  wide: { width: '100%' },
  card: { width: together.card.width },
  grow: { flexGrow: 1 },
  person: { flexDirection: 'row', alignItems: 'center', gap: v3.space.s10, marginBottom: v3.space.s8 },
  bubble: { flexGrow: 1, borderRadius: crew.radius.bubble, borderTopLeftRadius: crew.radius.tail, padding: v3.space.s14, paddingBottom: v3.space.s6, gap: v3.space.s6 },
  low: { paddingBottom: v3.space.s14 },
  aura: { position: 'absolute', left: -v3.space.s8, right: -v3.space.s8, top: -v3.space.s8, bottom: -v3.space.s8 },
  // Stands just outside the bubble, so the bubble itself is exactly what will be sent.
  ring: { position: 'absolute', left: -together.card.ring, right: -together.card.ring, top: -together.card.ring, bottom: -together.card.ring,
    borderRadius: crew.radius.bubble + together.card.ring, borderWidth: v3.stroke.focus, borderStyle: 'dashed', borderColor: crew.color.own },
  hint: { opacity: together.card.hint },
  words: { flex: 1 },
  more: { marginLeft: 'auto', width: v3.size.touchMinimum, height: v3.size.touchMinimum, alignItems: 'center', justifyContent: 'center' },
  feeling: { flexDirection: 'row', alignItems: 'center', gap: v3.space.s8 },
  foot: { flexGrow: 1, justifyContent: 'flex-end', alignItems: 'flex-start' },
  back: { flexDirection: 'row', alignItems: 'center', gap: v3.space.s8, minHeight: v3.size.touchMinimum, paddingRight: v3.space.s12 },
});
