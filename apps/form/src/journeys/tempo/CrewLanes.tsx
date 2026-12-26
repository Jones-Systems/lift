import React, { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';
import { useReduceMotion } from '../../features/shared/motionProvider';
import type { Journey } from '../model';
import { Squeeze, useSeen } from './motion';
import { crewFor, useExtras, type Member } from './store';
import { color, s, spring } from './tokens';
import { lanes, todayKit as t, tone } from './today.tokens';
import { Strand } from './todayBand';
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

/** Part of the strand between two points of its curve, 0 at the anchor and 1 at the runner. */
function stretchOf(endX: number, middle: number, endY: number, from: number, to: number) {
  'worklet';
  const mid = lanes.anchor + (endX - lanes.anchor) * lanes.sag;
  let path = '';
  for (let i = 0; i <= lanes.glow.steps; i++) {
    const t = from + (to - from) * i / lanes.glow.steps, u = 1 - t;
    const x = u * u * u * lanes.anchor + 3 * u * t * mid + t * t * t * endX;
    const y = (u * u * u + 3 * u * u * t) * middle + (3 * u * t * t + t * t * t) * endY;
    path += (i ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1);
  }
  return path;
}

function Runner({ place, runner, half, middle, seen, cheers, cheer }: {
  place: Place; runner: number; half: number; middle: number; seen: boolean; cheers: number; cheer(): void;
}) {
  const quiet = useReduceMotion();
  const { member, skin, x, y, order } = place;
  const out = useSharedValue(quiet ? x : 0), sent = useSharedValue(0), warm = useSharedValue(0);
  const before = useRef(cheers);
  useEffect(() => {
    if (quiet) out.value = x; else if (seen) out.value = withDelay(order * lanes.wait, withSpring(x, spring.stretch));
  }, [order, out, quiet, seen, x]);
  // A cheer runs along the person's own band and warms their name when it arrives.
  useEffect(() => {
    if (before.current === cheers) return;
    before.current = cheers;
    const { travel, fade } = lanes.glow;
    if (!quiet) { sent.value = 0; sent.value = withTiming(1, { duration: travel }); }
    warm.value = withDelay(quiet ? 0 : travel * 0.7, withSequence(withTiming(1, { duration: 140 }), withDelay(260, withTiming(0, { duration: fade }))));
  }, [cheers, quiet, sent, warm]);
  const endY = y + half;
  const strand = useAnimatedProps(() => ({ d: stretchOf(out.value + 20, middle, endY, 0, 1) }), [endY, middle]);
  const light = useAnimatedProps(() => {
    const head = sent.value * (1 + lanes.glow.length);
    return { d: stretchOf(out.value + 20, middle, endY, Math.max(0, head - lanes.glow.length), Math.min(1, head)), opacity: head > 0 && head < 1 + lanes.glow.length ? 1 : 0 };
  }, [endY, middle]);
  const moving = useAnimatedStyle(() => ({ transform: [{ translateX: out.value }, { translateY: y }] }), [y]);
  const ring = useAnimatedStyle(() => ({ opacity: warm.value }));
  const label = member.you ? 'You' : member.name;
  const pill = [t.runnerPill, { backgroundColor: skin.fill }];
  const words = <>
    <T kind="small" maxFontSizeMultiplier={1.3} numberOfLines={1} style={[t.runnerName, { color: skin.ink }]}>{label}</T>
    <T kind="caption" maxFontSizeMultiplier={1.3} style={[t.runnerName, { color: skin.ink }]}>{member.done} of {member.target}</T>
  </>;
  const said = `${label}, ${member.done} of ${member.target} done`;
  return <>
    <Svg style={t.cover} width="100%" height="100%" pointerEvents="none" accessible={false}>
      <Strand animatedProps={strand} stroke={skin.fill} strokeWidth={lanes.strand} strokeLinecap="round" fill="none" />
    </Svg>
    {!member.you && <Svg style={[t.cover, t.anchor]} width="100%" height="100%" pointerEvents="none" accessible={false}>
      <Strand animatedProps={light} stroke={tone.sunBright} strokeWidth={lanes.glow.thick} strokeLinecap="round" fill="none" />
    </Svg>}
    <Animated.View style={[t.runner, { width: runner }, moving]}>
      <Animated.View pointerEvents="none" style={[t.runnerGlow, ring]} />
      {member.you ? <View accessible accessibilityLabel={said} style={pill}>{words}</View>
        : <Squeeze accessibilityRole="button" accessibilityLabel={said} accessibilityHint="Sends a cheer." onPress={cheer} style={pill}>{words}</Squeeze>}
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
  const [thanks, thank] = useState<string>();
  if (!crew) return null;
  const wide = width - 44, runner = lanes.runner * scale, half = lanes.runnerHeight * scale / 2;
  const tall = lanes.height * scale, middle = tall / 2;
  const places = line(crew.members, wide, runner, tall - half * 2);
  return <View style={t.crew}>
    <View style={t.crewHead}>
      <T kind="sub" accessibilityRole="header">{crew.name}</T>
      <T kind="small" style={s.muted} accessibilityLiveRegion="polite">
        {thanks ? `Cheer sent to ${thanks}` : `${crew.done} of ${crew.target} · tap to cheer`}</T>
    </View>
    <View ref={ref} style={{ height: tall }}>
      <View style={t.finish} aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <View style={[t.finishLine, s.active]} /><View style={[t.finishLine, s.done]} />
      </View>
      {places.map(place => <Runner key={place.member.name} place={place} runner={runner} half={half} middle={middle} seen={seen}
        cheers={store.cheers[place.member.name] ?? 0} cheer={() => { store.cheer(place.member.name); thank(place.member.name); }} />)}
      <Svg style={[t.cover, t.anchor]} width="100%" height="100%" pointerEvents="none" accessible={false}>
        <Circle cx={lanes.anchor} cy={middle} r={lanes.anchor - 2} fill={color.surface} stroke={color.ink} strokeWidth={4} />
      </Svg>
    </View>
  </View>;
}
