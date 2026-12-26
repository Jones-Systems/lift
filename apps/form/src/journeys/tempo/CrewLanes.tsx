import React, { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';
import { useReduceMotion } from '../../features/shared/motionProvider';
import type { Journey } from '../model';
import { Icon } from './Icon';
import { Burst, Pop, Squeeze, useSeen } from './motion';
import { crewFor, useExtras, type Member } from './store';
import { color, pull, s, spring } from './tokens';
import { lanes, todayKit as t } from './today.tokens';
import { Snap, Strand } from './todayBand';
import { T, useLayout } from './ui';

/** Colour says one thing each: evergreen is you, marigold has finished the week, water is on the way. */
const skinOf = (member: Member) => member.you ? { fill: color.action, ink: color.surface }
  : { fill: member.done >= member.target ? color.done : color.ice, ink: color.ink };
type Place = { member: Member; skin: ReturnType<typeof skinOf>; x: number; y: number; order: number };

/** Two lanes, so runners who are level still have room. Order always follows who is further along. */
function line(members: Member[], wide: number, runner: number, low: number): Place[] {
  const room = wide - runner - lanes.finish - lanes.start;
  const ranked = members.map(member => ({ member, skin: skinOf(member), part: member.target ? Math.min(1, member.done / member.target) : 0 }))
    .sort((a, b) => a.part - b.part);
  const placed = ranked.map((item, order) => ({ member: item.member, skin: item.skin, order, x: lanes.start + room * item.part,
    y: order % 2 ? 0 : low }));
  for (let i = placed.length - 1; i > 1; i--) placed[i - 2].x = Math.min(placed[i - 2].x, placed[i].x - runner - lanes.gap);
  return placed.map(item => ({ ...item, x: Math.max(lanes.start - lanes.gap, item.x) }));
}

function Runner({ place, runner, half, middle, seen, cheers, cheer }: {
  place: Place; runner: number; half: number; middle: number; seen: boolean; cheers: number; cheer(): void;
}) {
  const quiet = useReduceMotion();
  const { member, skin, x, y, order } = place;
  const out = useSharedValue(quiet ? x : 0), hop = useSharedValue(0);
  useEffect(() => {
    if (quiet) out.value = x; else if (seen) out.value = withDelay(order * lanes.wait, withSpring(x, spring.stretch));
  }, [order, out, quiet, seen, x]);
  const strand = useAnimatedProps(() => {
    const endX = out.value + 20, endY = y + half + hop.value;
    const mid = lanes.anchor + (endX - lanes.anchor) * lanes.sag;
    return { d: `M${lanes.anchor} ${middle}C${mid.toFixed(1)} ${middle} ${mid.toFixed(1)} ${endY.toFixed(1)} ${endX.toFixed(1)} ${endY.toFixed(1)}` };
  }, [half, middle, y]);
  const moving = useAnimatedStyle(() => ({ transform: [{ translateX: out.value }, { translateY: y + hop.value }] }), [y]);
  const press = () => {
    if (!quiet) hop.value = withSequence(withTiming(lanes.hop, { duration: 90 }), withSpring(0, spring.snap));
    cheer();
  };
  const label = member.you ? 'You' : member.name;
  return <>
    <Svg style={t.cover} width="100%" height="100%" pointerEvents="none" accessible={false}>
      <Strand animatedProps={strand} stroke={skin.fill} strokeWidth={lanes.strand} strokeLinecap="round" fill="none" />
    </Svg>
    <Animated.View style={[t.runner, { width: runner }, moving]}>
      <Squeeze accessibilityRole="button" accessibilityLabel={`${label}, ${member.done} of ${member.target} done`}
        accessibilityHint={member.you ? 'Cheers yourself on.' : 'Sends a cheer.'} onPress={press} style={[t.runnerPill, { backgroundColor: skin.fill }]}>
        <T kind="small" maxFontSizeMultiplier={1.3} numberOfLines={1} style={[t.runnerName, { color: skin.ink }]}>{label}</T>
        <T kind="caption" maxFontSizeMultiplier={1.3} style={[t.runnerName, { color: skin.ink }]}>{member.done} of {member.target}</T>
      </Squeeze>
      {cheers > 0 && <Snap style={t.heartBadge}><Pop mark={cheers}><Icon name="heart" size={16} tint={color.peachInk} /></Pop></Snap>}
      <Burst mark={cheers} count={10} reach={62} style={{ left: runner / 2, top: half }} />
    </Animated.View>
  </>;
}

/** The crew's week as strands pulled from one anchor: whoever has done more is further along. */
export function CrewLanes({ j }: { j: Journey }) {
  const crew = crewFor(j);
  const store = useExtras();
  const { width, scale } = useLayout();
  const ref = useRef<View>(null);
  const seen = useSeen(ref);
  const [thanks, thank] = useState<Member>();
  if (!crew) return null;
  const wide = width - 44, runner = lanes.runner * scale, half = lanes.runnerHeight * scale / 2;
  const tall = lanes.height * scale, middle = tall / 2;
  const places = line(crew.members, wide, runner, tall - half * 2);
  return <View style={t.crew}>
    <View style={t.crewHead}>
      <T kind="sub" accessibilityRole="header">{crew.name}</T>
      <T kind="small" style={s.muted} accessibilityLiveRegion="polite">
        {thanks ? thanks.you ? 'Go you!' : `${thanks.name} got your cheer!` : `${crew.done} of ${crew.target} · tap to cheer`}</T>
    </View>
    <View ref={ref} style={{ height: tall }}>
      <View style={t.finish} aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <View style={[t.finishLine, s.active]} /><View style={[t.finishLine, s.done]} />
      </View>
      {places.map(place => <Runner key={place.member.name} place={place} runner={runner} half={half} middle={middle} seen={seen}
        cheers={store.cheers[place.member.name] ?? 0} cheer={() => { store.cheer(place.member.name); thank(place.member); }} />)}
      <Svg style={[t.cover, t.anchor]} width="100%" height="100%" pointerEvents="none" accessible={false}>
        <Circle cx={lanes.anchor} cy={middle} r={lanes.anchor - 2} fill={color.surface} stroke={color.ink} strokeWidth={4} />
      </Svg>
    </View>
  </View>;
}
