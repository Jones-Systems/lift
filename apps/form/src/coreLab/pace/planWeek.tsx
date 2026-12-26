import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Icon } from '../../features/shared/icons';
import { PaperFigure } from '../../features/shared/illustration';
import { usePace } from './app';
import { p, Txt, useLarge } from './kit';
import { dayName, dayStart, plural, weekStart } from './model';
import { Hop, Lane, Tap } from './motion';
import { g } from './plan.tokens';

const w = g.week;
type Point = { x: number; y: number };

/** A smooth lane through some points, and how long it is. */
export function smooth(points: readonly Point[]) {
  let d = `M${points[0].x} ${points[0].y}`;
  let length = 0;
  for (let i = 0; i < points.length - 1; i++) {
    const [a, b, c, e] = [points[i - 1] ?? points[i], points[i], points[i + 1], points[i + 2] ?? points[i + 1]];
    const one = { x: b.x + (c.x - a.x) / 6, y: b.y + (c.y - a.y) / 6 };
    const two = { x: c.x - (e.x - b.x) / 6, y: c.y - (e.y - b.y) / 6 };
    d += `C${one.x} ${one.y} ${two.x} ${two.y} ${c.x} ${c.y}`;
    let last = b;
    for (let k = 1; k <= 12; k++) {
      const t = k / 12; const u = 1 - t;
      const at = (from: number, m: number, n: number, to: number) => u * u * u * from + 3 * u * u * t * m + 3 * u * t * t * n + t * t * t * to;
      const next = { x: at(b.x, one.x, two.x, c.x), y: at(b.y, one.y, two.y, c.y) };
      length += Math.hypot(next.x - last.x, next.y - last.y);
      last = next;
    }
  }
  return { d, length };
}

/** Which day a moved workout landed on, counted from today. The journey only keeps its label. */
export function movedAhead(moved: string | undefined, now: number) {
  if (!moved) return undefined;
  const date = moved.split(' · ')[0];
  if (date === 'Today') return 0;
  if (date === 'Tomorrow') return 1;
  for (let ahead = 2; ahead < 15; ahead++) {
    if (new Date(dayStart(now, ahead)).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }) === date) return ahead;
  }
  return undefined;
}

/** This week as one long bend of track: finished days ticked, today with the athlete on it, planned days waiting ahead. */
export function Week({ openDay }: { openDay(at: number): void }) {
  const { now, history, profile, moved, openRecap } = usePace();
  const large = useLarge();
  const [width, setWidth] = useState(0);
  const monday = weekStart(now);
  const today = Math.round((dayStart(now) - monday) / 86400000);
  const shift = movedAhead(moved, now);
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => {
    const from = dayStart(monday, i);
    const saved = history.find(item => !item.snack && item.savedAt >= from && item.savedAt < dayStart(monday, i + 1));
    const planned = i > today && (profile.days.includes(i) || i === today + (shift ?? -9)) && profile.avoid !== 'pause';
    return { i, from, saved, planned, today: i === today, movedHere: i === today + (shift ?? 0) && !!shift };
  }), [history, monday, profile, shift, today]);
  const x = (i: number) => w.edge + i * (width - w.edge * 2) / 6;
  const y = (i: number) => w.lift + w.bend * Math.sin(i * 0.98 - 0.5);
  const spots = days.map(day => ({ x: x(day.i), y: y(day.i) }));
  const start = { x: -w.track, y: y(-1) };
  const whole = smooth([start, ...spots, { x: width + w.track, y: y(7) }]);
  const run = smooth([start, ...spots.slice(0, today + 1)]);
  return (
    <View style={s.bleed} onLayout={event => setWidth(event.nativeEvent.layout.width)}>
      <View style={{ height: w.high + w.bend }}>
        {width > 0 && <>
          <View style={StyleSheet.absoluteFill} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <Svg width={width} height={w.high + w.bend}>
              <Path d={whole.d} fill="none" stroke={p.color.skyBed} strokeWidth={w.track} />
              <Lane d={run.d} length={run.length} color={p.color.sky} width={w.track} duration={900} />
              <Path d={whole.d} fill="none" stroke={p.theme.paper} strokeWidth={w.line} strokeDasharray={[7, 9]} />
            </Svg>
          </View>
          <View pointerEvents="none" style={[s.athlete, { left: spots[today].x - w.athlete / 2, top: spots[today].y - w.athlete + 4 }]}>
            <Hop beat={shift ?? 0}><PaperFigure movement="stand" size={w.athlete} decorative /></Hop>
          </View>
          {days.map(day => {
            const date = new Date(day.from).getDate();
            const size = day.today ? w.today : w.disc;
            const say = `${dayName(day.from, 'long')} ${date}. ${day.saved ? 'Workout done' : day.movedHere ? 'Your moved workout' : day.today ? 'Today' : day.planned ? 'Workout planned' : day.i < today ? 'No workout' : 'Rest day'}`;
            const mark = (
              <View style={[s.disc, { width: size, height: size, borderRadius: size / 2 },
                day.today ? s.today : day.saved ? s.done : day.planned ? s.planned : s.rest]}>
                {day.today ? <Txt role="strong" style={s.date}>{date}</Txt>
                  : day.saved ? <Icon name="check" size={p.size.iconS} color={p.color.chalk} />
                    : <Txt role="small" color={day.planned ? p.color.skyDeep : p.theme.muted} style={day.planned && s.strong}>{date}</Txt>}
              </View>
            );
            // Today's disc sits under the athlete's feet, so its number stays in the lower half.
            const spot = { left: spots[day.i].x - p.size.touch / 2, top: spots[day.i].y - p.size.touch / 2 + (day.today ? w.under : 0) };
            const saved = day.saved;
            const press = saved ? () => openRecap(saved.id) : day.planned && !day.movedHere ? () => openDay(day.from) : undefined;
            return press ? <Tap key={day.i} label={say} hint={saved ? 'Opens that workout' : 'Shows what is in it'} onPress={press} style={[s.spot, spot]} give={0.88}>{mark}</Tap>
              : <View key={day.i} accessible accessibilityLabel={say} style={[s.spot, spot]}>{mark}</View>;
          })}
        </>}
      </View>
      <View style={s.names} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        {width > 0 && days.map(day => (
          <View key={day.i} style={[s.name, { left: x(day.i) - w.name / 2 }]}>
            <Txt role="small" center color={day.today ? p.theme.ink : p.theme.muted} style={day.today && s.strong}>{dayName(day.from, large ? 'narrow' : 'short')}</Txt>
          </View>
        ))}
        {/* Holds the row open at any text size. */}
        <Txt role="small" color={p.color.clear}>M</Txt>
      </View>
    </View>
  );
}

/** "2 done, 1 more planned" for the week. */
export function useWeekWords() {
  const { now, week, profile } = usePace();
  const today = (new Date(now).getDay() + 6) % 7;
  const ahead = profile.avoid === 'pause' ? 0 : profile.days.filter(day => day > today).length;
  const done = week ? `${plural(week, 'workout')} done` : 'A fresh week';
  return ahead ? `${done}, ${ahead} to come` : done;
}

const s = StyleSheet.create({
  bleed: { marginHorizontal: -p.space.l },
  athlete: { position: 'absolute' },
  spot: { position: 'absolute', width: p.size.touch, height: p.size.touch, alignItems: 'center', justifyContent: 'center' },
  disc: { alignItems: 'center', justifyContent: 'center' },
  done: { backgroundColor: p.color.skyDeep },
  today: { backgroundColor: p.color.sun, borderWidth: w.rim, borderColor: p.theme.paper },
  planned: { backgroundColor: p.color.chalk },
  rest: { backgroundColor: p.color.clear },
  date: { fontFamily: p.font.figure },
  strong: { fontFamily: p.theme.bold },
  names: { flexDirection: 'row' },
  name: { position: 'absolute', width: w.name },
});
