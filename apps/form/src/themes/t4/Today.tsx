// Today: one landscape from sky to foreground. The far mountains are the person's own weeks, the week crosses the meadow,
// the day's workout is the near hill, and below it the group climbs together and a signpost points to what is next.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useDemo, useRoom } from '../t3t4-core/app';
import { DAYS, isSaved, monthOf, TODAY, TODAY_ID, dateOf, weekdayOf } from '../t3t4-core/model';
import { Txt } from './kit';
import { Page } from './stage';
import { TodayAhead } from './TodayAhead';
import { TodayGroup } from './TodayGroup';
import { SkyWeeks, TodaySky } from './TodaySky';
import { TodayWalk } from './TodayWalk';
import { TodayWeek } from './TodayWeek';
import { c, size, sp } from './tokens';

export function Today() {
  const { state } = useDemo();
  const { width, compact, fontScale } = useRoom();
  const [chosen, setChosen] = useState(TODAY_ID);
  const saved = isSaved(state);
  const live = !!state.session && state.session.phase !== 'finished';
  const big = fontScale > 1.4;
  const sky = big ? 240 : compact ? (live ? 106 : 118) : 196;
  return (
    <Page id="today" color={c.day} flush skyTop={saved ? c.clayPale : c.dawn} sky={<TodaySky width={width} height={sky} dusk={saved} bare={big} />}>
      <View style={[s.greeting, { minHeight: sky }]}>
        <Txt role="hero" accessibilityRole="header">{saved ? 'Lovely work, Alex.' : live ? 'On your way.' : 'Hello, Alex.'}</Txt>
        <Txt role="strong" accessibilityLabel={`${weekdayOf(TODAY)}, ${monthOf(TODAY)} ${dateOf(TODAY)}`}>{`${big ? weekdayOf(TODAY).slice(0, 3) : weekdayOf(TODAY)}, ${monthOf(TODAY)} ${dateOf(TODAY)}`}</Txt>
        <SkyWeeks />
      </View>
      <TodayWeek chosen={chosen} onChoose={(day) => setChosen(day.id)} />
      <TodayWalk day={DAYS.find((day) => day.id === chosen) ?? DAYS[2]} />
      <TodayGroup />
      <TodayAhead />
    </Page>
  );
}

const s = StyleSheet.create({ greeting: { paddingHorizontal: size.gutter, paddingTop: sp[12] } });
