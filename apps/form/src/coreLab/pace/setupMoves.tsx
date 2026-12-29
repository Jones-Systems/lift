import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { shortDay } from '../../features/onboarding/v3/weekPlacement';
import { Icon } from '../../features/shared/icons';
import { comingWeek, countLabel, goals, optionTitle } from '../intake/model';
import type { Aim } from '../intake/Preview';
import { Choice, laneFor, p, Txt, useLarge } from './kit';
import { moveWords, type PaceMove } from './model';
import { Stride, Tap } from './motion';
import { u } from './setup.tokens';
import { Fold, Group, type Setup } from './setupParts';
import { MoveThumb } from './Still';
import { FigureCredit, TurnFigure } from './TurnFigure';

const lying: readonly string[] = ['bridge', 'press', 'deadbug', 'push', 'plank'];
/** The person doing one exercise, small. Someone lying down is raised to the middle of the square. */
export const MovePicture = ({ move, size }: { move: PaceMove; size: number }) => (
  <View style={lying.includes(move.movement) && { transform: [{ translateY: -size * u.move.lift }] }}><MoveThumb movement={move.movement} goblet={move.id === 'goblet' && move.kg > 0} size={size} /></View>
);

function MoveRow({ move, unit, open, toggle, id }: { move: PaceMove; unit: Setup['profile']['unit']; open: boolean; toggle(): void; id: string }) {
  const large = useLarge();
  const words = moveWords(move, unit);
  return (
    <View style={[s.move, open && s.open]}>
      <Tap label={`${move.name}. ${words}`} hint={open ? 'Closes it' : 'Shows how it goes'} state={{ expanded: open }} feel="selection" onPress={toggle} testID={id} give={0.985} style={s.head}>
        {!open && <MovePicture move={move} size={u.move.thumb} />}
        <View style={s.fill}>
          <View style={s.name}><View style={[s.dot, { backgroundColor: laneFor(move).fill }]} /><Txt role="strong" style={s.shrink}>{move.name}</Txt></View>
          <View style={s.facts}>{words.split(' · ').map(fact => <Txt key={fact} role="small" color={p.theme.muted}>{fact}</Txt>)}</View>
        </View>
        <Icon name={open ? 'chevron-up' : 'chevron-down'} size={p.size.iconS} color={p.theme.muted} />
      </Tap>
      {open && (
        <Stride from="below" far={12}>
          <View style={[s.shown, large && s.stack]}>
            <TurnFigure move={move} size={u.move.open} playing label={`${move.name}, shown by a person. Drag to turn`} />
            <View style={[!large && s.fill, s.cues]}>{(move.cues ?? [move.cue]).slice(0, 3).map(cue => <Txt key={cue} role="detail">{cue}</Txt>)}</View>
          </View>
        </Stride>
      )}
    </View>
  );
}

/** The exercises of a plan. One at a time opens to show the person doing it and what to look for. */
export function MoveRows({ plan, profile, first = -1 }: Pick<Setup, 'plan' | 'profile'> & { first?: number }) {
  const [at, setAt] = useState(first);
  return (
    <View>
      <View style={s.moves} accessibilityLabel="Exercises">
        {plan.moves.map((move, i) => <MoveRow key={move.id} move={move} unit={profile.unit} open={at === i} toggle={() => setAt(at === i ? -1 : i)} id={`intake-move-${i}`} />)}
      </View>
      {at >= 0 && <View style={s.credit}><FigureCredit /></View>}
    </View>
  );
}

/* ---------- the first workout ---------- */

/** Why these exercises, in the person's own answers. */
function why({ profile, plan }: Pick<Setup, 'plan' | 'profile'>) {
  const weights = plan.moves.some(move => move.weighted && move.kg > 0);
  const kit = profile.equipment === 'bodyweight' ? 'just bodyweight' : weights ? profile.equipment === 'gym' ? 'gym dumbbells' : 'dumbbells' : 'no added weight to begin with';
  const around = profile.avoid === 'none' || profile.avoid === 'pause' ? '' : `, going easy on your ${profile.avoid}`;
  return `Chosen for “${optionTitle(goals, profile.goal).toLowerCase()}” with ${kit}${around}.`;
}

/** The first workout, when it is planned for, and a small aim for the week if someone wants one. */
export function FirstWorkout({ profile, plan, today, aim, setAim, reveal }: Setup & { aim: Aim; setAim(aim: Aim): void; reveal(): void }) {
  const [open, setOpen] = useState(false);
  const first = comingWeek(today).find(({ day }) => profile.days.includes(day));
  const count = profile.days.length;
  const label = aim === 'none' ? 'Set a weekly aim' : `Aim for ${countLabel(aim === 'first' ? 1 : count, 'workout')} in the next seven days.`;
  const aims: [Aim, string][] = [['first', 'Start with one'], ['week', `Aim for ${countLabel(count, 'workout')}`], ['none', 'No aim']];
  return (
    <>
      <MoveRows plan={plan} profile={profile} />
      <Txt role="detail" color={p.theme.muted}>{why({ profile, plan })}</Txt>
      <View>
        {first && <View style={s.first}>
          <Icon name="calendar-days" size={p.size.iconS} color={p.theme.action} />
          <Txt role="strong" style={s.shrink}>First planned day · {shortDay(first.date)}</Txt>
        </View>}
        <Fold label={label} open={open} toggle={() => setOpen(!open)} testID="intake-aim" />
        {open && <View onLayout={reveal} style={s.aims}>
          <Group label="Weekly aim" style={s.options}>
            {aims.map(([value, title]) => <Choice key={value} label={title} selected={aim === value} onPress={() => setAim(value)} testID={`intake-aim-${value}`} />)}
          </Group>
          <Txt role="detail" color={p.theme.muted}>It’s only an aim. Your days stay as they are.</Txt>
        </View>}
      </View>
    </>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1, minWidth: 0 },
  shrink: { flexShrink: 1 },
  moves: { backgroundColor: p.theme.soft, borderRadius: p.radius.l, padding: p.space.xs },
  move: { borderRadius: p.radius.l - p.space.xs },
  open: { backgroundColor: p.theme.card },
  head: { flexDirection: 'row', alignItems: 'center', gap: p.space.m, minHeight: p.size.big, paddingVertical: p.space.xs, paddingHorizontal: p.space.m },
  name: { flexDirection: 'row', alignItems: 'center', gap: p.space.s },
  facts: { flexDirection: 'row', flexWrap: 'wrap', columnGap: p.space.m },
  dot: { width: p.size.dot, height: p.size.dot, borderRadius: p.size.dot },
  shown: { flexDirection: 'row', alignItems: 'center', gap: p.space.s, paddingRight: p.space.m, paddingBottom: p.space.s },
  stack: { flexDirection: 'column', alignItems: 'stretch', paddingLeft: p.space.m },
  cues: { gap: p.space.s },
  credit: { alignItems: 'flex-end', paddingTop: p.space.xs },
  first: { flexDirection: 'row', alignItems: 'center', gap: p.space.s, minHeight: p.space.xxl },
  aims: { gap: p.space.s },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: p.space.s },
});
