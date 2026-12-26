// Today: one landscape from sky to foreground. The week crosses the meadow, the day's workout is the near hill, and below
// it the group climbs together and a signpost points to what is next.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useDemo, useRoom } from '../t3t4-core/app';
import { DAYS, isSaved, monthOf, TODAY, TODAY_ID, dateOf, weekdayOf } from '../t3t4-core/model';
import { Txt } from './kit';
import { Scene } from './land';
import { Page } from './stage';
import { TodayAhead } from './TodayAhead';
import { TodayGroup } from './TodayGroup';
import { StatusBand } from './TodaySky';
import { TodayWalk } from './TodayWalk';
import { TodayWeek } from './TodayWeek';
import { c, size, sp } from './tokens';

export function Today() {
  const { state } = useDemo();
  const { width, compact, large } = useRoom();
  const [chosen, setChosen] = useState(TODAY_ID);
  const saved = isSaved(state);
  const live = !!state.session && state.session.phase !== 'finished';
  const sky = large ? 220 : compact ? 118 : 196;
  return (
    <>
      <Page id="today" color={c.day} flush sky={<Scene width={width} height={sky / 0.84} seed={3} mood={saved ? 'dusk' : 'dawn'} sun={saved ? 0.9 : live ? 0.62 : 0.8} />}>
        <View style={[s.greeting, { minHeight: sky }]}>
          <Txt role="hero" accessibilityRole="header">{saved ? 'Lovely work, Alex.' : live ? 'On your way, Alex.' : 'Hello, Alex.'}</Txt>
          <Txt role="noteStrong">{`${weekdayOf(TODAY)}, ${monthOf(TODAY)} ${dateOf(TODAY)}`}</Txt>
        </View>
        <TodayWeek chosen={chosen} onChoose={(day) => setChosen(day.id)} />
        <TodayWalk day={DAYS.find((day) => day.id === chosen) ?? DAYS[2]} />
        <TodayGroup />
        <TodayAhead />
      </Page>
      <StatusBand color={saved ? c.clayPale : c.dawn} />
    </>
  );
}

const s = StyleSheet.create({ greeting: { paddingHorizontal: size.gutter, paddingTop: sp[12] } });
