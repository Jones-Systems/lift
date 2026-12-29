import { useEffect, useState, type RefObject } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { Icon } from '../../features/shared/icons';
import type { Profile } from '../contract';
import { p, Txt } from './kit';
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

function Row({ item, now, unit, open, toggle, room }: { item: Upcoming; now: number; unit: Profile['unit']; open: boolean; toggle(): void; room: Room }) {
  const still = useStill();
  const { plan } = item;
  const turned = useSharedValue(open ? 1 : 0);
  useEffect(() => { turned.value = still ? Number(open) : withTiming(Number(open), run(240)); }, [open, still, turned]);
  const turn = useAnimatedStyle(() => ({ transform: [{ rotate: `${turned.value * 180}deg` }] }));
  const when = whenWord(item.at, now);
  return (
    <View ref={room.row(`ahead-${item.at}`)} collapsable={false}>
      <Tap label={`${when}, ${shortDate(item.at)}. ${plan.name}. ${plan.minutes} minutes. ${plan.moves.map(move => move.name).join(', ')}`}
        hint={open ? 'Closes it' : 'Shows what is in it'} state={{ expanded: open }} feel="selection" onPress={toggle} give={0.985} testID="plan-ahead" style={s.row}>
        <View style={s.fill}>
          <Txt role="small" color={p.theme.accent}>{`${when}, ${shortDate(item.at)}`}</Txt>
          <Txt role="strong">{plan.name}</Txt>
          <Txt role="detail" color={p.theme.muted}>{`${plan.minutes} min · ${plural(plan.total, 'set')}`}</Txt>
        </View>
        <Animated.View style={turn}><Icon name="chevron-down" size={p.size.iconS + 2} color={p.theme.muted} /></Animated.View>
      </Tap>
      <Unroll open={open} onTall={high => room.tall(`ahead-${item.at}`, g.ahead.closed + high)}>
        <View style={s.open}>
          <MoveList plan={plan} unit={unit} />
          <Txt role="small" color={p.theme.muted}>You can change it on the day.</Txt>
        </View>
      </Unroll>
    </View>
  );
}

/** The next workouts, each opening in place. */
export function Ahead({ items, now, unit, room }: { items: Upcoming[]; now: number; unit: Profile['unit']; room: Room }) {
  const [open, setOpen] = useState<number>();
  const toggle = (at: number) => {
    if (open !== at) room.make(`ahead-${at}`, open !== undefined);
    setOpen(open === at ? undefined : at);
  };
  return (
    <View style={s.block}>
      <Txt role="title">Coming up</Txt>
      <Group>
        {items.map(item => <Row key={item.at} item={item} now={now} unit={unit} open={open === item.at} toggle={() => toggle(item.at)} room={room} />)}
      </Group>
    </View>
  );
}

const s = StyleSheet.create({
  block: { gap: p.space.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: p.space.m, minHeight: p.size.big, paddingVertical: p.space.s, paddingHorizontal: p.space.xs },
  fill: { flex: 1 },
  open: { gap: p.space.m, paddingBottom: p.space.m, paddingHorizontal: p.space.xs },
  list: { gap: p.space.s },
  item: { flexDirection: 'row', alignItems: 'center', gap: p.space.m, minHeight: g.ahead.row },
  name: { flexDirection: 'row', alignItems: 'center', gap: p.space.s },
});
