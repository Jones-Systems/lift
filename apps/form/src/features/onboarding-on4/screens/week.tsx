// Which days, and for how long. The stripe is a row of hills: tap a day and it rises, take longer and they all grow.
import { StyleSheet, View } from 'react-native';
import Reanimated, { useAnimatedStyle } from 'react-native-reanimated';
import { DAY_KEYS, type DayKey } from '../../shared/controls/model';
import { dayName, MINUTE_CHOICES, ready, sortedDays, toggle } from '../model';
import { makePlan, type PlanDay } from '../plan';
import { goalColors } from '../bandShapes';
import { heroHeight, NextBar, Page, type ScreenProps } from '../page';
import { bundle, riseOf, stacks, WEEK_WHOLE, weekDays, weekLayout } from '../shapes/questions';
import { round, size, sp, state, stripe, white } from '../tokens';
import { Tap, Txt, useUi, Why } from '../ui';
import { art, q } from './questions.tokens';
import { HillMark } from './questionsArt';
import { Choice, Hop, useRide } from './questionsRide';

/** For a week with something in every day. */
const SKIP = 'Skip one if you need to.';

export function WeekScreen({ answers, set, next, scrollY }: ScreenProps) {
  const ui = useUi();
  const heroH = heroHeight('week', ui);
  const { base, peak } = weekLayout(ui, answers.minutes);
  const half = bundle(answers, ui, WEEK_WHOLE) / 2;
  const n = answers.days.length;
  const week = weekDays(answers);
  const sum = answers.days.reduce((all, d) => all + (week[d]?.minutes ?? 0), 0);
  const light = answers.days.filter((d) => week[d]?.light).length;
  const days = `${n} ${n === 1 ? 'day' : 'days'}${light && !ui.short ? `, ${light} lighter` : ''}`;
  const every = n === DAY_KEYS.length;
  const total = every && ui.short && !stacks(ui) ? `${n} days. ${SKIP}` : n ? `${sum} minutes a week over ${days}` : 'No days yet. Tap one to raise it.';
  const head = (
    <View style={!stacks(ui) && s.headIn} pointerEvents="box-none">
      <View style={s.head} pointerEvents="box-none"><Txt role="title" accessibilityRole="header" style={s.fill}>Which days?</Txt>
        <Why label="Why rest days help" title="Room to rest"><Txt>{`We suggest a day between strength days, so you feel fresh for the next one. Two days in a row are fine too: the plan makes the second one lighter, with ${makePlan(answers).lightWords}.`}</Txt></Why></View>
      {n && !ui.short && !stacks(ui) ? (
        <View style={s.sum} accessible accessibilityLabel={every ? `${total}. ${SKIP}` : total} accessibilityLiveRegion="polite" testID="on4-week-total">
          <Hop on={sum} by={0.05}><Txt role="number">{sum}</Txt></Hop><View style={s.shrink}><Txt role="strong">minutes a week</Txt><Txt>{every ? SKIP : `over ${days}`}</Txt></View>
        </View>
      ) : <Hop on={total} by={0.02} style={s.total}><Txt role={ui.short ? 'body' : 'lead'} accessibilityLiveRegion="polite" testID="on4-week-total">{total}</Txt></Hop>}
    </View>
  );
  const colors = goalColors(answers);
  return (
    <Page heroH={heroH} scrollY={scrollY} footer={<NextBar onNext={() => next()} note={ready('week', answers)} />}
      hero={(
        <View style={s.fill}>
          <View style={s.days}>
            {DAY_KEYS.map((d) => <Day key={d} day={d} plan={week[d]} y={base - (base - peak) * riseOf(week[d], answers.minutes) - half} foot={base + half} heroH={heroH}
              onPress={() => set({ days: sortedDays(toggle(answers.days, d)) })} />)}
          </View>
          {stacks(ui) ? null : head}
        </View>
      )}>
      {stacks(ui) ? head : null}
      <View style={s.long}>
        <Txt role="heading">How long each time?</Txt>
        <View style={[s.row, stacks(ui) && s.wrap]} accessibilityRole="radiogroup">
          {MINUTE_CHOICES.map((m, i) => {
            const on = m === answers.minutes;
            return (
              <Choice key={m} label={`${m} min`} name={`${m} minutes`} on={on} onPress={() => set({ minutes: m })} testID={`on4-minutes-${m}`} style={stacks(ui) ? s.half : s.one}>
                {ui.short ? null : <Hop on={on}><HillMark tall={(i + 1) / 4} width={q.dayMin} height={q.arch} color={on ? art.gold : stripe[colors[0]]} ground={on ? white : ui.ink} /></Hop>}
              </Choice>
            );
          })}
        </View>
        {every && stacks(ui) ? <Txt testID="on4-week-rest" accessibilityLiveRegion="polite">{SKIP}</Txt> : null}
      </View>
    </Page>
  );
}

/** A day is a whole column, from the sky to its name. */
function Day({ day, plan, y, foot, heroH, onPress }: { day: DayKey; plan: PlanDay | undefined; y: number; foot: number; heroH: number; onPress: () => void }) {
  const ui = useUi();
  const on = !!plan, note = !on ? 'rest' : plan.light ? 'light' : null;
  const ride = useRide(y, ui.reduce);
  const motion = useAnimatedStyle(() => ({ transform: [{ translateY: ride.value }] }));
  return (
    <View style={s.fill}>
      <Tap role="checkbox" on={on} label={plan ? `${dayName(day)}, ${plan.minutes} minutes${plan.light ? ', a lighter day' : ''}` : `${dayName(day)}, rest`} onPress={onPress} testID={`on4-day-${day}`} style={{ height: heroH }}>
        <Reanimated.View style={[s.peak, motion]}>
          <View style={[s.sign, plan?.light && s.signLight, stacks(ui) && s.signWide]}>{plan ? <><Txt role="heading" align="center">{plan.minutes}</Txt>{stacks(ui) ? null : <Txt role="meta" align="center" style={s.tight}>min</Txt>}</> : null}</View>
        </Reanimated.View>
        <View style={[s.name, { top: foot + sp.s10 }]}>
          <Hop on={on} style={[s.face, { backgroundColor: on ? ui.action : state.veil, borderColor: ui.ink, borderWidth: ui.easier ? q.slim : 0 }]}><Txt role="strong" align="center" tone={on ? 'white' : 'ink'}>{dayName(day).slice(0, stacks(ui) ? 1 : 3)}</Txt></Hop>
          {note && !stacks(ui) ? <Txt role="meta" tone={on ? 'ink' : 'soft'}>{note}</Txt> : null}
        </View>
      </Tap>
    </View>
  );
}
const s = StyleSheet.create({
  fill: { flex: 1 }, shrink: { flexShrink: 1 }, headIn: { position: 'absolute', left: size.gutter, right: size.gutter, top: 0 }, head: { flexDirection: 'row', alignItems: 'center' }, total: { alignSelf: 'flex-start' }, sum: { flexDirection: 'row', alignItems: 'center', gap: sp.s10 },
  days: { flexDirection: 'row', flex: 1 },
  peak: { position: 'absolute', left: 0, right: 0, top: 0, height: 0 }, sign: { position: 'absolute', bottom: sp.s4, left: 0, right: 0 }, signLight: { bottom: sp.s12 }, signWide: { left: -sp.s16, right: -sp.s16 }, tight: { marginTop: -sp.s6 },
  name: { position: 'absolute', left: 0, right: 0, alignItems: 'center' }, face: { minWidth: q.dayMin, minHeight: q.dayFace, borderRadius: round.pill, alignItems: 'center', justifyContent: 'center' },
  long: { gap: sp.s8 }, row: { flexDirection: 'row', gap: sp.s8 }, wrap: { flexWrap: 'wrap' }, one: { flex: 1 }, half: { flexGrow: 1, flexBasis: '45%' },
});
