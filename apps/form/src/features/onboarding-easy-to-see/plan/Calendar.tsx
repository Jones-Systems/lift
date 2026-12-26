// One big page of a wall calendar with the day on it, and the reminder bell hanging from its corner. The bell swings when a
// time is chosen.
import { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { Thing } from '../art/Thing';
import { DAY_NAMES } from '../../shared/controls/model';
import { Say, useLook } from '../look';
import { DAY_KEYS, type Answers } from '../model';
import { Settle } from '../parts';
import { focus, measure as M } from '../tokens';
import { Big } from './bits';
import { ready as R } from './plantokens';

type DayKey = Answers['days'][number];

/** `week` marks the training days along the bottom of the page. */
export function Calendar({ band, day, line, week, bell, ring }: { band: string; day: string; line: string; week: readonly DayKey[]; bell: boolean; ring: unknown }) {
  const look = useLook();
  const { c, light, still } = look;
  const paper = light === 'evening' ? c.page.sky : c.tile;
  const swing = useSharedValue(0);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (!still) swing.value = withSequence(withTiming(R.swing, { duration: 120 }), withTiming(-R.swing, { duration: 190 }), withSpring(0, focus.hop));
  }, [ring, still, swing]);
  const motion = useAnimatedStyle(() => ({ transform: [{ rotate: `${swing.value}deg` }] }));
  const high = look.roomy || look.small;
  // The name of a day never breaks: on a narrow page it is set as large as its longest word allows.
  const longest = Math.max(...day.split(' ').map((word) => word.length));
  const k = Math.min(R.calDay, (look.width * R.calendar - M.gutter * 2) / (longest * R.calLetter * look.px('title')));
  const ink = light === 'evening' ? c.ink : c.tileInk;
  const edge = { borderColor: c.edge, borderWidth: c.edgeWidth };
  return (
    <View style={[s.all, { width: look.width * R.calendar }]} accessible accessibilityRole="header" accessibilityLabel={`${band} ${day}. ${line}.${week.length ? ` Training days: ${week.map((key) => DAY_NAMES[key]).join(', ')}.` : ''}`} testID="ets-calendar">
      <View style={[s.back, edge, { backgroundColor: light === 'clear' ? c.tile : c.page.peach }]} />
      <View style={[s.sheet, edge, { backgroundColor: paper }]}>
        <View style={[s.band, { backgroundColor: c.action }]}><Say role="strong" align="center" color={c.onAction}>{band}</Say></View>
        <View style={s.words}>
          <Settle key={day}><Big k={k} align="center" color={ink}>{day}</Big></Settle>
          <Settle key={line} from={1.12}><Say role="strong" align="center" color={ink} accessibilityLiveRegion="polite">{line}</Say></Settle>
          {week.length && !high ? (
            <View style={s.week}>
              {DAY_KEYS.map((key) => {
                const on = week.includes(key);
                return <View key={key} style={[s.date, on && { backgroundColor: c.chosen, borderColor: c.edge, borderWidth: c.edgeWidth }]}><Say role={on ? 'strong' : 'body'} align="center" color={on ? c.onChosen : ink}>{DAY_NAMES[key].charAt(0)}</Say></View>;
              })}
            </View>
          ) : null}
        </View>
      </View>
      {(['left', 'right'] as const).map((side) => <View key={side} style={[s.hole, s[side], { backgroundColor: c.ink }]} />)}
      {bell ? <Reanimated.View pointerEvents="none" style={[s.bell, high ? s.high : s.low, motion]}><Thing name="bell" size={high ? R.bellSmall : R.bellHang} /></Reanimated.View> : null}
    </View>
  );
}

const s = StyleSheet.create({
  all: { alignSelf: 'center', marginTop: R.hole, marginBottom: M.tight },
  back: { position: 'absolute', top: R.calDrop, right: R.calDrop, bottom: -R.calDrop, left: R.calDrop, borderRadius: R.calRadius },
  sheet: { borderRadius: R.calRadius, overflow: 'hidden' },
  band: { paddingTop: M.gap, paddingBottom: R.calBand, paddingHorizontal: M.gutter },
  words: { paddingHorizontal: M.gutter, paddingTop: M.gap, paddingBottom: M.gutter },
  week: { flexDirection: 'row', justifyContent: 'space-between', paddingTop: M.gap },
  date: { width: R.date, minHeight: R.date, borderRadius: R.date, alignItems: 'center', justifyContent: 'center' },
  hole: { position: 'absolute', top: R.holeUp, width: R.hole, height: R.holeTall, borderRadius: R.hole },
  left: { left: R.middle, marginLeft: -M.wide * 3 },
  right: { right: R.middle, marginRight: -M.wide * 3 },
  bell: { position: 'absolute', right: R.bellRight, transformOrigin: 'top' },
  low: { bottom: R.bellLow },
  high: { top: R.bellHigh },
});
