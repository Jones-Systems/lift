import { ScrollView, StyleSheet, View } from 'react-native';
import type { Profile } from '../contract';
import { laneFor, p, Sheet, Txt, useLarge, useTextScale } from './kit';
import { plural, shortDate, whenWord, type Upcoming } from './model';
import { Stride, Tap } from './motion';
import { g } from './plan.tokens';
import { MoveFacts, Pose } from './planMove';

const a = g.ahead;

/** One workout still to come: when it is, its name, and every exercise in it. The first one is shown. */
function Card({ item, now, open }: { item: Upcoming; now: number; open(): void }) {
  const scale = Math.min(a.most, Math.max(1, useTextScale()));
  const large = useLarge();
  const { plan } = item;
  return (
    <Tap label={`${whenWord(item.at, now)}, ${shortDate(item.at)}. ${plan.name}. ${plan.minutes} minutes. ${plan.moves.map(move => move.name).join(', ')}`}
      hint="Shows every set" onPress={open} give={0.98} testID="plan-ahead" style={[s.card, { width: a.wide * scale }]}>
      <View>
        <Txt role="strong" color={p.theme.accent}>{whenWord(item.at, now)}</Txt>
        <Txt role="lead">{plan.name}</Txt>
        <Txt role="detail" color={p.theme.muted}>{`${plan.minutes} min · ${plural(plan.total, 'set')}`}</Txt>
      </View>
      <View style={s.what}>
        <View style={s.moves}>
          {plan.moves.map(move => (
            <View key={move.id} style={s.move}>
              <View style={[s.dot, { backgroundColor: laneFor(move).fill }]} />
              <Txt role="detail">{move.name}</Txt>
            </View>
          ))}
        </View>
        {!large && plan.moves[0] && <View style={s.figure}><Pose move={plan.moves[0]} size={a.figure} /></View>}
      </View>
    </Tap>
  );
}

/** The next workouts, side by side. */
export function Ahead({ items, now, open }: { items: Upcoming[]; now: number; open(at: number): void }) {
  return (
    <View style={s.block}>
      <Txt role="title">Coming up</Txt>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.bleed} contentContainerStyle={s.row}>
        {items.map((item, i) => (
          <Stride key={item.at} index={i} from="right" far={36} style={s.slot}><Card item={item} now={now} open={() => open(item.at)} /></Stride>
        ))}
      </ScrollView>
    </View>
  );
}

export function AheadSheet({ item, now, unit, onClose }: { item: Upcoming; now: number; unit: Profile['unit']; onClose(): void }) {
  const { plan } = item;
  return (
    <Sheet title={plan.name} detail={`${whenWord(item.at, now)}, ${shortDate(item.at)}. ${plan.minutes}\u00a0min, ${plural(plan.total, 'set')}`} onClose={onClose} testID="plan-ahead-sheet">
      {plan.moves.map(move => (
        <View key={move.id} style={s.item}>
          <Pose move={move} size={a.small} />
          <View style={s.words}>
            <Txt role="strong">{move.name}</Txt>
            <MoveFacts move={move} unit={unit} />
          </View>
        </View>
      ))}
      <Txt role="detail" color={p.theme.muted}>Nothing to do yet. You can change it on the day.</Txt>
    </Sheet>
  );
}

const s = StyleSheet.create({
  block: { gap: p.space.s },
  bleed: { marginHorizontal: -p.space.l, flexGrow: 0 },
  row: { paddingHorizontal: p.space.l, gap: p.space.sm, alignItems: 'stretch' },
  slot: { flexDirection: 'row' },
  card: { flexGrow: 1, backgroundColor: p.theme.card, borderRadius: p.radius.xl, padding: p.space.l, paddingBottom: p.space.ml, gap: p.space.sm, justifyContent: 'space-between' },
  what: { flexDirection: 'row', alignItems: 'flex-end' },
  moves: { flex: 1, gap: p.space.xs },
  move: { flexDirection: 'row', alignItems: 'center', gap: p.space.s },
  dot: { width: a.dot, height: a.dot, borderRadius: a.dot / 2 },
  figure: { marginRight: -p.space.sm, marginBottom: -p.space.xs, marginLeft: -p.space.s },
  item: { flexDirection: 'row', alignItems: 'center', gap: p.space.m },
  words: { flex: 1 },
});
