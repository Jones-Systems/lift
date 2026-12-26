// Which days, and for how long. The stripe is a row of hills: tap a day and it rises, take longer and they all grow.
import { StyleSheet, View } from 'react-native';
import Reanimated, { useAnimatedStyle } from 'react-native-reanimated';
import { DAY_KEYS, type DayKey } from '../../shared/controls/model';
import { dayName, MINUTE_CHOICES, ready, sortedDays, toggle } from '../model';
import { goalColors } from '../bandShapes';
import { heroHeight, NextBar, Page, type ScreenProps } from '../page';
import { bundle, WEEK_WHOLE, weekLayout } from '../shapes/questions';
import { round, size, sp, state, stripe, white } from '../tokens';
import { Tap, Txt, useUi, Why } from '../ui';
import { art, q } from './questions.tokens';
import { HillMark } from './questionsArt';
import { Choice, Hop, useRide } from './questionsRide';

export function WeekScreen({ answers, set, next, scrollY }: ScreenProps) {
  const ui = useUi();
  const heroH = heroHeight('week', ui);
  const { base, peak } = weekLayout(ui, answers.minutes);
  const half = bundle(answers, ui, WEEK_WHOLE) / 2;
  const n = answers.days.length;
  const sum = n * answers.minutes;
  const days = `${n} ${n === 1 ? 'day' : 'days'}`;
  const total = n ? `${days}, ${sum} minutes a week` : 'All rest for now. Tap a day to raise it.';
  const head = (
    <View style={!ui.large && s.headIn} pointerEvents="box-none">
      <View style={s.head} pointerEvents="box-none"><Txt role="title" accessibilityRole="header" style={s.fill}>Which days?</Txt>
        <Why label="Why rest days help" title="Room to rest"><Txt>We suggest a day between strength days so you feel fresh for the next one. Back to back is fine too; the second day is just lighter.</Txt></Why></View>
      {n && !ui.short && !ui.large ? (
        <View style={s.sum} accessible accessibilityLabel={total} accessibilityLiveRegion="polite" testID="on4-week-total">
          <Hop on={sum} by={0.12}><Txt role="number">{sum}</Txt></Hop><View><Txt role="strong">minutes a week</Txt><Txt>{`over ${days}`}</Txt></View>
        </View>
      ) : <Hop on={total} by={0.03} style={s.total}><Txt role={ui.short ? 'body' : 'lead'} accessibilityLiveRegion="polite" testID="on4-week-total">{total}</Txt></Hop>}
    </View>
  );
  const colors = goalColors(answers);
  return (
    <Page heroH={heroH} scrollY={scrollY} footer={<NextBar onNext={() => next()} note={ready('week', answers)} />}
      hero={(
        <View style={s.fill}>
          <View style={s.days}>
            {DAY_KEYS.map((d) => <Day key={d} day={d} on={answers.days.includes(d)} minutes={answers.minutes} y={(answers.days.includes(d) ? peak : base) - half} foot={base + half} heroH={heroH}
              onPress={() => set({ days: sortedDays(toggle(answers.days, d)) })} />)}
          </View>
          {ui.large ? null : head}
        </View>
      )}>
      {ui.large ? head : null}
      <View style={s.long}>
        <Txt role="heading">How long each time?</Txt>
        <View style={[s.row, ui.large && s.wrap]} accessibilityRole="radiogroup">
          {MINUTE_CHOICES.map((m, i) => {
            const on = m === answers.minutes;
            return (
              <Choice key={m} label={`${m} min`} name={`${m} minutes`} on={on} onPress={() => set({ minutes: m })} testID={`on4-minutes-${m}`} style={ui.large ? s.half : s.one}>
                {ui.short ? null : <Hop on={on} by={0.2}><HillMark tall={(i + 1) / 4} width={q.dayMin} height={q.arch} color={on ? art.gold : stripe[colors[0]]} ground={on ? white : ui.ink} /></Hop>}
              </Choice>
            );
          })}
        </View>
      </View>
    </Page>
  );
}

/** A day is a whole column, from the sky to its name. */
function Day({ day, on, minutes, y, foot, heroH, onPress }: { day: DayKey; on: boolean; minutes: number; y: number; foot: number; heroH: number; onPress: () => void }) {
  const ui = useUi();
  const ride = useRide(y, ui.reduce);
  const motion = useAnimatedStyle(() => ({ transform: [{ translateY: ride.value }] }));
  return (
    <View style={s.fill}>
      <Tap role="checkbox" on={on} label={on ? `${dayName(day)}, ${minutes} minutes` : `${dayName(day)}, rest`} onPress={onPress} testID={`on4-day-${day}`} style={{ height: heroH }}>
        <Reanimated.View style={[s.peak, motion]}>
          <View style={[s.sign, ui.large && s.signWide]}>{on ? <><Txt role="heading" align="center">{minutes}</Txt>{ui.large ? null : <Txt role="meta" align="center" style={s.tight}>min</Txt>}</> : null}</View>
        </Reanimated.View>
        <View style={[s.name, { top: foot + sp.s10 }]}>
          <Hop on={on} style={[s.face, { backgroundColor: on ? ui.action : state.veil, borderColor: ui.ink, borderWidth: ui.easier ? q.slim : 0 }]}><Txt role="strong" align="center" tone={on ? 'white' : 'ink'}>{dayName(day).slice(0, ui.large ? 1 : 3)}</Txt></Hop>
          {on || ui.large ? null : <Txt role="meta" tone="soft">rest</Txt>}
        </View>
      </Tap>
    </View>
  );
}
const s = StyleSheet.create({
  fill: { flex: 1 }, headIn: { position: 'absolute', left: size.gutter, right: size.gutter, top: 0 }, head: { flexDirection: 'row', alignItems: 'center' }, total: { alignSelf: 'flex-start' }, sum: { flexDirection: 'row', alignItems: 'center', gap: sp.s10 },
  days: { flexDirection: 'row', flex: 1 },
  peak: { position: 'absolute', left: 0, right: 0, top: 0, height: 0 }, sign: { position: 'absolute', bottom: sp.s4, left: 0, right: 0 }, signWide: { left: -sp.s16, right: -sp.s16 }, tight: { marginTop: -sp.s6 },
  name: { position: 'absolute', left: 0, right: 0, alignItems: 'center' }, face: { minWidth: q.dayMin, minHeight: q.dayFace, borderRadius: round.pill, alignItems: 'center', justifyContent: 'center' },
  long: { gap: sp.s8 }, row: { flexDirection: 'row', gap: sp.s8 }, wrap: { flexWrap: 'wrap' }, one: { flex: 1 }, half: { flexGrow: 1, flexBasis: '45%' },
});
