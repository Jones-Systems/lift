import React, { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useReduceMotion } from '../../features/shared/motionProvider';
import type { Journey } from '../model';
import { Fill, Pop, useSeen } from './motion';
import { crewRow, r, show } from './receipt.tokens';
import { crewFor, type Member } from './store';
import { s, spring } from './tokens';
import { T, useLayout } from './ui';

const part = (member: Member) => member.target ? member.done / member.target : 0;
/** Furthest along first; you stand ahead of anyone you have drawn level with. */
const ranked = (members: Member[]) => [...members].sort((a, b) => part(b) - part(a) || Number(!!b.you) - Number(!!a.you));

function Runner({ member, place, seen, tall }: { member: Member; place: number; seen: boolean; tall: number }) {
  const quiet = useReduceMotion();
  const at = useSharedValue(place * tall);
  useEffect(() => { at.value = quiet ? place * tall : withSpring(place * tall, spring.stretch); }, [at, place, quiet, tall]);
  const moving = useAnimatedStyle(() => ({ transform: [{ translateY: at.value }] }));
  return <Animated.View style={[r.member, member.you && { zIndex: 1 }, moving]} accessible accessibilityLabel={`${member.name}, ${member.done} of ${member.target} workouts`}>
    <View style={[r.lane, { minHeight: tall - 8 }]}>
      <Fill value={part(member)} seen={seen} style={[r.laneFill, member.you && r.laneYou]} />
      <View style={r.laneText}>
        <T kind="label" numberOfLines={1} style={s.shrink}>{member.name}</T>
        <Pop mark={member.done}><T kind="small">{`${member.done} of ${member.target}`}</T></Pop>
      </View>
    </View>
  </Animated.View>;
}

/** The crew as it stood before this workout; then your row climbs to where you are now. */
export function CelebrateCrew({ j, counted }: { j: Journey; counted: boolean }) {
  const quiet = useReduceMotion();
  const { scale } = useLayout();
  const crew = crewFor(j);
  const ref = useRef<View>(null);
  const seen = useSeen(ref);
  const [arrived, arrive] = useState(quiet || !counted);
  useEffect(() => {
    if (!seen || arrived) return;
    const wait = setTimeout(() => arrive(true), show.climb);
    return () => clearTimeout(wait);
  }, [arrived, seen]);
  if (!crew) return null;
  const now = ranked(crew.members);
  const before = ranked(crew.members.map(member => member.you ? { ...member, done: member.done - 1 } : member));
  const order = arrived ? now : before;
  const passed = counted ? before.findIndex(member => member.you) - now.findIndex(member => member.you) : 0;
  const tall = crewRow * scale;
  return <View style={r.block} ref={ref}>
    <T kind="sub" accessibilityRole="header">{passed > 0 ? 'You moved up in the crew!' : crew.name}</T>
    <T kind="detail" style={s.muted}>{`${passed > 0 ? crew.name + ' · ' : ''}${crew.done} of ${crew.target} workouts together`}</T>
    <View style={[r.crew, { height: order.length * tall }]}>
      {crew.members.map(({ name }) => {
        const place = order.findIndex(member => member.name === name);
        return <Runner key={name} member={order[place]} place={place} seen={seen} tall={tall} />;
      })}
    </View>
  </View>;
}
