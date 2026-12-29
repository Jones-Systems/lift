import { useEffect, useState, type RefObject } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { Icon } from '../../features/shared/icons';
import type { Profile } from '../contract';
import { usePace } from './app';
import { Button, p, Txt } from './kit';
import { plural, shortDate, whenWord, type PacePlan, type Upcoming } from './model';
import { run, Tap, useStill } from './motion';
import { g } from './plan.tokens';
import { Group, Mark, MoveFacts, Pose } from './planMove';
import { Unroll } from './planUnroll';

/** The exercises of a workout that is not today's: picture, name and sets, with nothing to press. */
export function MoveList({ plan, unit }: { plan: PacePlan; unit: Profile['unit'] }) {
  return (
    <View style={s.list}>
      {plan.moves.map(move => (
        <View key={move.id} style={s.item}>
          <Pose move={move} size={g.ahead.thumb} />
          <View style={s.fill}>
            <View style={s.name}><Txt role="strong">{move.name}</Txt><Mark move={move} /></View>
            <MoveFacts move={move} unit={unit} />
          </View>
        </View>
      ))}
    </View>
  );
}

/** Lets the page bring an opened row into view. */
export type Room = { row(id: string): RefObject<View | null>; tall(id: string, high: number): void; make(id: string, closing: boolean): void };

/** A workout to come. `moved` marks today's workout after it was moved to this day, and `part` is its time of day. */
type Coming = Upcoming & { moved?: boolean; part?: string };
const keyOf = (item: Coming) => `ahead-${item.at}${item.moved ? '-moved' : ''}`;

function Row({ item, now, unit, open, toggle, room }: { item: Coming; now: number; unit: Profile['unit']; open: boolean; toggle(): void; room: Room }) {
  const still = useStill();
  const { go, reschedule } = usePace();
  const { plan, moved } = item;
  const turned = useSharedValue(open ? 1 : 0);
  useEffect(() => { turned.value = still ? Number(open) : withTiming(Number(open), run(240)); }, [open, still, turned]);
  const turn = useAnimatedStyle(() => ({ transform: [{ rotate: `${turned.value * 180}deg` }] }));
  const when = `${whenWord(item.at, now)}, ${shortDate(item.at)}${item.part ? `, ${item.part}` : ''}`;
  return (
    <View ref={room.row(keyOf(item))} collapsable={false}>
      <Tap label={`${when}. ${plan.name}.${moved ? ' Moved from today.' : ''} ${plan.minutes} minutes. ${plan.moves.map(move => move.name).join(', ')}`}
        hint={open ? 'Closes it' : 'Shows what is in it'} state={{ expanded: open }} feel="selection" onPress={toggle} give={0.985} testID="plan-ahead" style={s.row}>
        <View style={s.fill}>
          <Txt role="small" color={p.theme.accent}>{when}</Txt>
          <Txt role="strong">{plan.name}</Txt>
          <Txt role="detail" color={p.theme.muted}>{`${plan.minutes} min · ${plural(plan.total, 'set')}`}</Txt>
        </View>
        <Animated.View style={turn}><Icon name="chevron-down" size={p.size.iconS + 2} color={p.theme.muted} /></Animated.View>
      </Tap>
      {moved && <View style={s.moved}>
        <Txt role="small" color={p.theme.muted}>Moved from today</Txt>
        {reschedule && <Button kind="plain" compact label="Change the day" onPress={reschedule} testID="plan-ahead-change" style={s.change} />}
      </View>}
      <Unroll open={open} onTall={high => room.tall(keyOf(item), g.ahead.closed + (moved ? p.size.touch : 0) + high)}>
        <View style={s.open}>
          <MoveList plan={plan} unit={unit} />
          {moved ? <Button kind="soft" compact icon="pencil" label="Edit workout" onPress={() => go('edit')} style={s.edit} />
            : <Txt role="small" color={p.theme.muted}>You can change it on the day.</Txt>}
        </View>
      </Unroll>
    </View>
  );
}

/** The next workouts, each opening in place. */
export function Ahead({ items, now, unit, room }: { items: readonly Coming[]; now: number; unit: Profile['unit']; room: Room }) {
  const [open, setOpen] = useState<string>();
  const toggle = (key: string) => {
    if (open !== key) room.make(key, open !== undefined);
    setOpen(open === key ? undefined : key);
  };
  return (
    <View style={s.block}>
      <Txt role="title">Coming up</Txt>
      <Group>
        {items.map(item => <Row key={keyOf(item)} item={item} now={now} unit={unit} open={open === keyOf(item)} toggle={() => toggle(keyOf(item))} room={room} />)}
      </Group>
    </View>
  );
}

const s = StyleSheet.create({
  block: { gap: p.space.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: p.space.m, minHeight: p.size.big, paddingVertical: p.space.s, paddingHorizontal: p.space.xs },
  fill: { flex: 1 },
  moved: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: p.space.m, marginTop: -p.space.s, paddingHorizontal: p.space.xs },
  change: { paddingHorizontal: 0 },
  edit: { alignSelf: 'flex-start', backgroundColor: p.color.chalk },
  open: { gap: p.space.m, paddingBottom: p.space.m, paddingHorizontal: p.space.xs },
  list: { gap: p.space.s },
  item: { flexDirection: 'row', alignItems: 'center', gap: p.space.m, minHeight: g.ahead.row },
  name: { flexDirection: 'row', alignItems: 'center', gap: p.space.s },
});
