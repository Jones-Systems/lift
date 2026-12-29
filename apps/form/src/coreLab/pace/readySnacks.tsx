import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { Icon } from '../../features/shared/icons';
import type { FigureMovement } from '../../features/shared/illustration';
import type { Profile } from '../contract';
import { sameDay } from '../demoStore';
import { usePace } from './app';
import { Button, p, Txt, useLarge } from './kit';
import { longMinutes, weekStart } from './model';
import { Counter, run, Tap, useStill } from './motion';
import { r } from './ready.tokens';
import { MoveThumb } from './Still';

type Snack = { name: string; minutes: number; movement: FigureMovement; skip: readonly Profile['avoid'][] };
const ideas: Snack[] = [
  { name: 'Kitchen counter push-ups', minutes: 4, movement: 'wallpush', skip: ['shoulders'] },
  { name: 'Stair calf raises', minutes: 3, movement: 'calf', skip: [] },
  { name: 'Sit-to-stands', minutes: 5, movement: 'squat', skip: ['knees'] },
  { name: 'Bridges by the sofa', minutes: 4, movement: 'bridge', skip: ['back'] },
];

/** One idea. Tapping it says it was done: the minutes turn into a tick where they stood, and Undo takes its place beside it. */
function Idea({ snack, added, toggle }: { snack: Snack; added: boolean; toggle(): void }) {
  const still = useStill();
  const large = useLarge();
  const on = useSharedValue(added ? 1 : 0);
  useEffect(() => {
    on.value = withTiming(added ? 1 : 0, run(still ? 0 : r.snack.time));
    return () => cancelAnimation(on);
  }, [added, on, still]);
  const lit = useAnimatedStyle(() => ({ opacity: on.value }));
  const mark = useAnimatedStyle(() => ({ opacity: on.value, transform: [{ scale: 0.6 + 0.4 * on.value }] }));
  const words = (
    <>
      {!large && <MoveThumb empty movement={snack.movement} size={r.snack.thumb} />}
      <View style={s.words}>
        <Txt role="strong">{snack.name}</Txt>
        <Txt role="detail" color={added ? p.theme.action : p.theme.muted}>{added ? `${snack.minutes} min added` : `${snack.minutes} min`}</Txt>
      </View>
    </>
  );
  return (
    <View style={s.idea}>
      <Animated.View style={[StyleSheet.absoluteFill, s.lit, lit]} pointerEvents="none" />
      {added ? (
        <>
          <View accessible accessibilityLabel={`${snack.name}, added`} style={s.said}>{words}</View>
          <Animated.View style={mark}><Icon name="check" size={p.size.iconS + 2} color={p.theme.action} /></Animated.View>
          <Button compact kind="plain" label="Undo" hint={`Takes ${snack.name.toLowerCase()} out again`} onPress={toggle} testID={`ready-snack-undo-${snack.movement}`} style={s.undo} />
        </>
      ) : (
        <Tap label={`Add ${snack.name}, ${snack.minutes} minutes`} hint="Tap once you have done it" onPress={toggle} give={0.985} testID={`ready-snack-${snack.movement}`} style={s.said}>
          {words}
          <View style={s.plus}><Icon name="plus" size={p.size.iconS + 2} color={p.theme.accent} /></View>
        </Tap>
      )}
    </View>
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
  return (
    <View style={s.block}>
      <View style={s.title}>
        <Txt role="title">Only a few minutes?</Txt>
        <Txt role="detail" color={p.theme.muted}>Short ones count too. Tap one when it’s done.</Txt>
        <View style={s.week} accessible accessibilityLiveRegion="polite" accessibilityLabel={`${longMinutes(week)} this week`}>
          <Counter value={longMinutes(week)} size={p.type.detail[0]} maxScale={3} label=" " /><Txt role="detail" color={p.theme.muted}>of moving this week</Txt>
        </View>
      </View>
      <View style={s.ideas}>
        {offers.map(snack => <Idea key={snack.name} snack={snack} added={!!today(snack.name)} toggle={() => toggle(snack)} />)}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  block: { gap: p.space.m, paddingTop: p.space.s },
  title: { gap: p.space.xxs },
  week: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: p.space.xs + 1 },
  ideas: { borderRadius: p.radius.xl, backgroundColor: p.theme.soft, overflow: 'hidden' },
  idea: { flexDirection: 'row', alignItems: 'center', paddingRight: p.space.s },
  lit: { backgroundColor: p.theme.card },
  said: { flex: 1, minHeight: r.snack.high, flexDirection: 'row', alignItems: 'center', gap: p.space.m, paddingLeft: p.space.m, paddingVertical: p.space.xs },
  words: { flex: 1 },
  plus: { width: p.size.avatar, alignItems: 'center' },
  undo: { paddingHorizontal: p.space.m },
});
