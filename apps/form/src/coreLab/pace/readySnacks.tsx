import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';
import { Icon } from '../../features/shared/icons';
import { PaperFigure, type FigureMovement } from '../../features/shared/illustration';
import type { Profile } from '../contract';
import { sameDay } from '../demoStore';
import { usePace } from './app';
import { p, Txt, useLarge } from './kit';
import { longMinutes, weekStart } from './model';
import { Lane, settle, Tap, useStill } from './motion';
import { r } from './ready.tokens';

type Snack = { name: string; short: string; minutes: number; movement: FigureMovement; skip: readonly Profile['avoid'][] };
const ideas: Snack[] = [
  { name: 'Kitchen counter push-ups', short: 'Counter\npush-ups', minutes: 4, movement: 'wallpush', skip: ['shoulders'] },
  { name: 'Stair calf raises', short: 'Stair\ncalf raises', minutes: 3, movement: 'calf', skip: [] },
  { name: 'Sit-to-stands', short: 'Chair\nsit-to-stands', minutes: 5, movement: 'squat', skip: ['knees'] },
  { name: 'Bridges by the sofa', short: 'Bridges\nby the sofa', minutes: 4, movement: 'bridge', skip: ['back'] },
];

const across = r.snack.size;
const radius = (across - r.snack.ring) / 2;
const loop = `M${across / 2} ${r.snack.ring / 2}a${radius} ${radius} 0 1 1 -0.01 0`;

/** A tiny lap. Adding it runs the ring once round and turns the minutes into a tick. */
function Lap({ snack, added, toggle }: { snack: Snack; added: boolean; toggle(): void }) {
  const still = useStill();
  const [before] = useState(added);
  const large = useLarge();
  const tick = useSharedValue(added ? 1 : 0);
  useEffect(() => { tick.value = still || !added ? Number(added) : withSpring(1, settle); }, [added, still, tick]);
  const mark = useAnimatedStyle(() => ({ transform: [{ scale: 0.6 + 0.4 * tick.value }] }));
  return (
    <Tap label={added ? `${snack.name}, added` : `Add ${snack.name}, ${snack.minutes} minutes`} hint={added ? 'Takes it out again' : 'Tap once you have done it'}
      onPress={toggle} testID={`ready-snack-${snack.movement}`} style={[s.snack, large && s.beside]}>
      <View style={s.lap}>
        <View style={StyleSheet.absoluteFill}>
          <Svg width={across} height={across}>
            <Circle cx={across / 2} cy={across / 2} r={radius} fill={p.theme.soft} />
            <Lane d={loop} length={Math.PI * 2 * radius} width={r.snack.ring} color={p.theme.action} share={added ? 1 : 0} duration={before ? 0 : 900} />
          </Svg>
        </View>
        <PaperFigure decorative movement={snack.movement} size={across * 0.8} style={snack.movement === 'bridge' ? { marginTop: -across * 0.16 } : undefined} />
        {added && <Animated.View style={[s.tick, mark]}><Icon name="check" size={p.size.iconS} color={p.theme.onAction} /></Animated.View>}
      </View>
      <View style={large && s.words}>
        <Txt role="detail" center={!large}>{large ? snack.short.replace('\n', ' ') : snack.short}</Txt>
        <Txt role="strong" color={added ? p.theme.action : p.theme.accent} center={!large}>{added ? 'Added, undo' : `+ ${snack.minutes} min`}</Txt>
      </View>
    </Tap>
  );
}

/** Short exercise ideas for a busy day. They are only added when the person says they did one. */
export function Snacks() {
  const { addSnack, removeSnack, history, now, profile } = usePace();
  const large = useLarge();
  const offers = ideas.filter(idea => !idea.skip.includes(profile.avoid)).slice(0, 3);
  const week = Math.round(history.filter(item => item.savedAt >= weekStart(now)).reduce((sum, item) => sum + item.seconds, 0) / 60);
  // The history remembers what was added today, so leaving this page and coming back changes nothing.
  const today = (name: string) => history.find(item => item.snack && item.plan.name === name && sameDay(item.savedAt, now));
  const toggle = ({ name, minutes }: Snack) => {
    const saved = today(name);
    if (saved) removeSnack(saved.id);
    else addSnack(name, minutes);
  };
  const any = offers.some(offer => today(offer.name));
  return (
    <View style={s.block}>
      <View>
        <Txt role="title">Only a few minutes?</Txt>
        <Txt role="detail" color={p.theme.muted} live>
          {any ? `Added to your minutes: ${longMinutes(week)} this week.` : 'Short ones count too. Tap one when it’s done.'}
        </Txt>
      </View>
      <View style={[s.row, large && s.wrap]}>
        {offers.map(snack => <Lap key={snack.name} snack={snack} added={!!today(snack.name)} toggle={() => toggle(snack)} />)}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  block: { gap: p.space.m },
  row: { flexDirection: 'row', gap: p.space.s, alignItems: 'flex-start' },
  // Larger words get a line each instead of a narrow column.
  wrap: { flexDirection: 'column', alignItems: 'stretch', gap: p.space.ml },
  snack: { flexGrow: 1, flexBasis: 'auto', alignItems: 'center', gap: p.space.xs },
  beside: { flexDirection: 'row', gap: p.space.ml },
  words: { flex: 1 },
  lap: { width: across, height: across, alignItems: 'center', justifyContent: 'center' },
  tick: { position: 'absolute', right: 0, bottom: 0, borderRadius: p.radius.pill, padding: p.space.xs, backgroundColor: p.theme.action },
});
