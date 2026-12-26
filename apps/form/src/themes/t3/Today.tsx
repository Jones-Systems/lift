// Today: the week, the day's still life with a way in, the group's shared bouquet, and what comes next.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useDemo, useRoom } from '../t3t4-core/app';
import { DAYS, dateOf, monthOf, shortDate, TODAY, TODAY_ID, weekdayOf } from '../t3t4-core/model';
import { Txt } from './kit';
import { Page } from './stage';
import { dayStory } from './TodayDay';
import { TodayGroup } from './TodayGroup';
import { TodayAction, TodayHero } from './TodayHero';
import { NextUp } from './TodayNext';
import { WeekStrip } from './TodayWeek';
import { sp } from './tokens';

export function Today() {
  const { state, act, go } = useDemo();
  const { compact, fontScale } = useRoom();
  const big = fontScale > 1.4;
  const [dayId, setDayId] = useState(TODAY_ID);
  const open = (id: string) => { act({ type: 'day', id }); go('plan'); };
  // With large text the picture needs the whole screen, so the way in waits below it instead.
  const waiting = dayId === TODAY_ID && ((!!state.session && state.session.phase !== 'finished') || !!dayStory(state, DAYS[2]).open);
  return (
    <Page id="today" footer={big && waiting ? <TodayAction dayId={dayId} /> : undefined}>
      <View style={s.head}>
        <Txt role="heading" accessibilityRole="header">Hello, Alex.</Txt>
        {big && compact ? null : <Txt role="aside">{big ? shortDate(TODAY) : `${weekdayOf(TODAY)}, ${monthOf(TODAY)} ${dateOf(TODAY)}`}</Txt>}
      </View>
      <WeekStrip selected={dayId} onSelect={setDayId} />
      <TodayHero dayId={dayId} onToday={() => setDayId(TODAY_ID)} />
      <TodayGroup />
      <NextUp after={TODAY} title="Coming up" onOpen={open} />
    </Page>
  );
}

const s = StyleSheet.create({ head: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: sp[12], paddingTop: sp[4] } });
