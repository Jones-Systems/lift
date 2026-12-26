import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import { shortDay } from '../../features/onboarding/v3/weekPlacement';
import { Icon } from '../../features/shared/icons';
import { PaperFigure } from '../../features/shared/illustration';
import { PlannedGrip } from '../athlete/PlannedGrip';
import { comingWeek, countLabel, goals, optionTitle } from '../intake/model';
import type { Aim } from '../intake/Preview';
import { Choice, p, Txt, useLarge } from './kit';
import { moveWords, type PaceMove } from './model';
import { settle, useStill } from './motion';
import { ExerciseLane, lying, MoveDisc } from './readyLanes';
import { u } from './setup.tokens';
import { Fold, Group, Pick, Room, type Setup } from './setupParts';

function Badge({ move, on }: { move: PaceMove; on: boolean }) {
  const still = useStill();
  const up = useSharedValue(on ? 1 : 0);
  useEffect(() => { up.value = still ? Number(on) : withSpring(Number(on), settle); }, [on, still, up]);
  const grow = useAnimatedStyle(() => ({ transform: [{ scale: 1 + up.value * (u.moves.on - 1) }] }));
  return (
    <Animated.View style={[s.badge, on && s.on, grow]}><MoveDisc move={move} size={u.moves.badge} on={on} /></Animated.View>
  );
}

/** Each exercise that suits, shown properly: the athlete on a large stage, how it goes, and the others a tap away on the lane below. */
export function MoveStage({ plan, profile }: Setup) {
  const large = useLarge();
  const [at, setAt] = useState(0);
  const { moves } = plan;
  const move = moves[Math.min(at, moves.length - 1)];
  if (!move) return null;
  return (
    <>
      <Room least={u.moves.least} most={u.moves.most}>
        {({ width, height }) => {
          const low = lying(move);
          const figure = Math.min(height * (low ? 1.3 : 1), width * 0.86);
          const ground = height / 2 + Math.min(height, figure) * 0.45;
          const disc = Math.min(height, figure) * 0.4;
          return (
            <>
              <Svg width={width} height={height} style={StyleSheet.absoluteFill} pointerEvents="none">
                <Circle cx={width / 2} cy={ground - disc * 1.08} r={disc} fill={p.color.sunBed} />
                <Path d={`M${width / 2 - figure * 0.46} ${ground + 3}H${width / 2 + figure * 0.46}`} stroke={p.color.sun} strokeWidth={10} strokeLinecap="round" />
              </Svg>
              <View pointerEvents="none" style={[s.absolute, { left: (width - figure) / 2, top: ground - figure * 0.945 }]}>
                <PlannedGrip move={move}><PaperFigure key={move.id} movement={move.movement} size={figure} state="demo" label={`${move.name}, shown by the paper athlete`} /></PlannedGrip>
              </View>
            </>
          );
        }}
      </Room>
      <View accessibilityLiveRegion="polite" aria-live="polite" style={s.words}>
        <Txt role="title" center={!large}>{move.name}</Txt>
        <Txt role="detail" color={p.theme.muted} center={!large}>{moveWords(move, profile.unit)}</Txt>
        <Txt center={!large}>{move.cue}</Txt>
      </View>
      {moves.length > 1 && (
        <View>
          <View style={s.rail} pointerEvents="none" />
          <Group label="Exercises" style={s.badges}>
            {moves.map((item, i) => (
              <Pick key={item.id} label={`${item.name}. ${moveWords(item, profile.unit)}`} checked={item === move} choose={() => setAt(i)} testID={`intake-move-${i}`} give={0.94}><Badge move={item} on={item === move} /></Pick>
            ))}
          </Group>
        </View>
      )}
    </>
  );
}

/* ---------- the first workout ---------- */

/** Why these exercises, in the person's own answers. */
function why({ profile, plan }: Answers) {
  const weights = plan.moves.some(move => move.weighted && move.kg > 0);
  const kit = profile.equipment === 'bodyweight' ? 'just bodyweight' : weights ? profile.equipment === 'gym' ? 'gym dumbbells' : 'dumbbells' : 'no added weight to begin with';
  const around = profile.avoid === 'none' || profile.avoid === 'pause' ? '' : `, keeping your ${profile.avoid} in mind`;
  return `Picked for “${optionTitle(goals, profile.goal).toLowerCase()}” with ${kit}${around}.`;
}
type Answers = { profile: Setup['profile']; plan: Setup['plan'] };

/** The first workout on its start line, when it is planned for, and a small aim for the week if someone wants one. */
export function FirstWorkout({ profile, plan, today, aim, setAim, reveal }: Setup & { aim: Aim; setAim(aim: Aim): void; reveal(): void }) {
  const [open, setOpen] = useState(false);
  const large = useLarge();
  const first = comingWeek(today).find(({ day }) => profile.days.includes(day));
  const count = profile.days.length;
  const label = aim === 'none' ? 'Set a weekly aim' : `Aim for ${countLabel(aim === 'first' ? 1 : count, 'workout')} in the next seven days.`;
  const aims: [Aim, string][] = [['first', 'Start with one'], ['week', `Aim for ${countLabel(count, 'workout')}`], ['none', 'No aim']];
  return (
    <>
      <Txt role="detail" center={!large}>{why({ profile, plan })}</Txt>
      <ExerciseLane moves={plan.moves} unit={profile.unit} started={false} done={() => 0} />
      <View style={s.after}>
        {first && <View style={s.first}>
          <View style={s.sun}><Icon name="calendar-days" size={p.size.iconS} color={p.theme.ink} /></View>
          <View style={s.shrink}><Txt role="strong">First planned day · {shortDay(first.date)}</Txt></View>
        </View>}
        <Fold label={label} open={open} toggle={() => setOpen(!open)} testID="intake-aim" />
        {open && <View onLayout={reveal} style={s.aims}>
          <Group label="Weekly aim" style={s.options}>
            {aims.map(([value, title]) => <Choice key={value} label={title} selected={aim === value} tone={p.color.sun} onPress={() => setAim(value)} testID={`intake-aim-${value}`} />)}
          </Group>
          <Txt role="detail" color={p.theme.muted}>It’s only an aim. Your days stay as they are.</Txt>
        </View>}
      </View>
    </>
  );
}

const s = StyleSheet.create({
  absolute: { position: 'absolute' },
  badge: { borderRadius: p.radius.pill, borderWidth: p.size.ring, borderColor: p.theme.paper },
  on: { borderColor: p.theme.action },
  badges: { flexDirection: 'row', justifyContent: 'space-evenly', paddingVertical: p.space.s },
  rail: { position: 'absolute', left: -p.space.l, right: -p.space.l, top: p.space.s + p.size.ring + (u.moves.badge - u.moves.lane) / 2, height: u.moves.lane, backgroundColor: p.theme.line },
  words: { gap: p.space.xs },
  after: { gap: p.space.xs },
  first: { flexDirection: 'row', alignItems: 'center', gap: p.space.s },
  sun: { width: p.size.avatar, height: p.size.avatar, borderRadius: p.size.avatar, backgroundColor: p.color.sun, alignItems: 'center', justifyContent: 'center' },
  shrink: { flexShrink: 1 },
  aims: { gap: p.space.s },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: p.space.s },
});
