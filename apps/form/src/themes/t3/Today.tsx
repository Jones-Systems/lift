// Today: the week, the day's still life with a way in, the group's garden, and what comes next.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useDemo } from '../t3t4-core/app';
import { dateOf, monthOf, TODAY, TODAY_ID, weekdayOf } from '../t3t4-core/model';
import { Txt } from './kit';
import { Page } from './stage';
import { TodayGroup } from './TodayGroup';
import { TodayHero } from './TodayHero';
import { NextUp } from './TodayNext';
import { WeekStrip } from './TodayWeek';
import { sp } from './tokens';

export function Today() {
  const { act, go } = useDemo();
  const [dayId, setDayId] = useState(TODAY_ID);
  const open = (id: string) => { act({ type: 'day', id }); go('plan'); };
  return (
    <Page id="today">
      <View style={s.head}>
        <Txt role="heading" accessibilityRole="header">Hello, Alex.</Txt>
        <Txt role="aside">{weekdayOf(TODAY)}, {monthOf(TODAY)} {dateOf(TODAY)}</Txt>
      </View>
      <WeekStrip selected={dayId} onSelect={setDayId} />
      <TodayHero dayId={dayId} onToday={() => setDayId(TODAY_ID)} />
      <TodayGroup />
      <NextUp after={TODAY} title="Coming up" onOpen={open} />
    </Page>
  );
}

const s = StyleSheet.create({ head: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: sp[12], paddingTop: sp[4] } });
