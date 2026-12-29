import { StyleSheet, View } from 'react-native';
import { countLabel } from '../intake/model';
import { laneFor, p, Txt } from './kit';
import { plural } from './model';
import { Counter } from './motion';
import { u } from './setup.tokens';
import { Fresh, Segments, useShort, type Setup } from './setupParts';
import { weekTotal } from './setupWeek';

const lengths = [10, 20, 35] as const;
export const lengthOptions = lengths.map(value => ({ value, text: `${value} min` }));

/** How long, as one large number, and the exercises that fit into it. */
export function MinuteAnswers({ profile, plan, update }: Setup) {
  const { minutes, days } = profile;
  const short = useShort();
  return (
    <>
      <View style={s.number}>
        <Counter value={`${minutes}`} label={`${minutes} minutes`} size={short ? u.counter.big : u.counter.huge} maxScale={1.2} />
        <Txt role="lead" style={s.word}>minutes</Txt>
      </View>
      <Segments label="Time per workout" id="minutes" options={lengthOptions} value={minutes} choose={value => update({ minutes: value })} />
      <Txt role="detail" color={p.theme.muted}>{countLabel(days.length, 'workout')} a week, {weekTotal(profile)}</Txt>
      {!!plan.total && <View style={s.fits}>
        <Txt role="strong">What fits</Txt>
        {plan.moves.map(move => (
          <Fresh key={move.id} on={move.sets} style={s.move}>
            <View style={[s.dot, { backgroundColor: laneFor(move).fill }]} />
            <Txt style={s.name}>{move.name}</Txt>
            <Txt role="detail" color={p.theme.muted}>{plural(move.sets, 'set')}</Txt>
          </Fresh>
        ))}
      </View>}
    </>
  );
}

const s = StyleSheet.create({
  number: { flexDirection: 'row', alignItems: 'baseline', gap: p.space.s },
  word: { flexShrink: 1 },
  fits: { gap: p.space.s, paddingTop: p.space.s },
  move: { flexDirection: 'row', alignItems: 'center', gap: p.space.m, minHeight: p.space.xxl },
  dot: { width: p.size.dot, height: p.size.dot, borderRadius: p.size.dot },
  name: { flex: 1 },
});
