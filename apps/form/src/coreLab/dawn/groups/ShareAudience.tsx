// Who gets to see it. Every choice starts with nobody, and "Just me" is as good an answer as any group.
import { useEffect, useRef } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { Icon } from '../../../features/shared/icons';
import { PressFeedback } from '../../../features/shared/motionPrimitives';
import { useReduceMotion } from '../../../features/shared/motionProvider';
import type { Theme } from '../../contract';
import { Print } from '../../groups/art';
import { choiceProps } from '../../groups/choices';
import { Tick } from '../../kit';
import { Words } from './lettering';
import { crew } from './crew.tokens';
import type { Room } from './model';
import { Burst, lift } from './motion';
import { shareArt as art } from './workout.tokens';

/** The words on the button. They always say exactly what is about to happen. */
export function audienceName(rooms: readonly Room[], chosen: readonly string[]) {
  if (chosen.length === 1) return rooms.find(room => room.group.id === chosen[0])?.group.title ?? 'your group';
  return `${chosen.length} groups`;
}

function Tile({ theme, title, label, selected, there, onPress, children }: {
  theme: Theme; title: string; label: string; selected: boolean; there?: boolean; onPress(): void; children: React.ReactNode;
}) {
  const reduced = useReduceMotion();
  const up = useSharedValue(selected ? 1 : 0);
  const beat = useRef(0);
  const was = useRef(selected);
  if (was.current !== selected) { was.current = selected; if (selected) beat.current += 1; }
  useEffect(() => {
    up.value = reduced ? Number(selected) : withSpring(selected ? 1 : 0, lift);
    return () => cancelAnimation(up);
  }, [reduced, selected, up]);
  const rise = useAnimatedStyle(() => ({ transform: [{ translateY: -4 * up.value }, { scale: 1 + 0.06 * up.value }] }));
  return (
    <PressFeedback accessibilityLabel={label} disabled={there} {...choiceProps('checkbox', selected, onPress)} style={styles.tile}>
      <View style={styles.orb}>
        <Burst beat={beat.current} reach={art.orb * 0.66} />
        <Animated.View style={rise}>
          <View style={[styles.round, { borderColor: selected ? theme.action : art.ring, opacity: there ? art.there : 1 }]}>{children}</View>
          <View style={[styles.badge, { backgroundColor: theme.card }]}>
            {there ? <Icon name="check-check" size={18} color={theme.muted} /> : <Tick theme={theme} checked={selected} />}
          </View>
        </Animated.View>
      </View>
      <Words theme={theme} role={selected ? 'noteStrong' : 'note'} color={selected ? theme.ink : theme.muted} style={styles.name}>{title}</Words>
      {there && <Words theme={theme} role="note" color={theme.muted} style={styles.name}>Already there</Words>}
    </PressFeedback>
  );
}

export function ShareAudience({ theme, rooms, from, chosen, choose, posted = [], inset }: {
  theme: Theme; rooms: readonly Room[];
  /** The group this was opened from. It comes first, and is never chosen for anyone. */
  from?: string;
  chosen: readonly string[]; choose(rooms: string[]): void;
  posted?: readonly string[]; inset: number;
}) {
  const ordered = [...rooms].sort((a, b) => Number(b.group.id === from) - Number(a.group.id === from));
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -inset }}
      contentContainerStyle={[styles.lane, { paddingHorizontal: inset }]}>
      <Tile theme={theme} title={posted.length ? 'Nobody else' : 'Just me'} label={posted.length ? 'Nobody else' : 'Just me. Nobody else sees it'} selected={!chosen.length} onPress={() => choose([])}>
        <View style={styles.home}><Icon name="lock" size={24} color={crew.color.own} /></View>
      </Tile>
      {ordered.map(({ group }) => {
        const there = posted.includes(group.id);
        const selected = !there && chosen.includes(group.id);
        return (
          <Tile key={group.id} theme={theme} title={group.title} label={there ? `${group.title}. Already there` : group.title} selected={selected} there={there}
            onPress={() => choose(selected ? chosen.filter(id => id !== group.id) : [...chosen, group.id])}>
            <Print theme={theme} art={group.art} size={art.orb} />
          </Tile>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  lane: { gap: art.tileGap, paddingTop: art.room, flexGrow: 1 },
  tile: { minWidth: art.orb, maxWidth: art.tile, alignItems: 'center', gap: art.close },
  orb: { width: art.orb, height: art.orb, alignItems: 'center', justifyContent: 'center' },
  round: { width: art.orb, height: art.orb, borderRadius: art.orb / 2, borderWidth: art.line, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', right: -art.close, bottom: -art.close, borderRadius: art.badge, padding: art.line },
  home: { flex: 1, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center', backgroundColor: crew.color.ownSoft },
  name: { textAlign: 'center' },
});
