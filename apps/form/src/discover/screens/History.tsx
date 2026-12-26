import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { civil, dayText, monday, shift, weekday } from '../../journeys/dates';
import { movementById } from '../data/movements';
import { samplePast, type Past } from '../data/past';
import { weigh } from '../data/weight';
import { useHost, useNav } from '../nav';
import { Button, TextLink } from '../paper/controls';
import { Cutout } from '../paper/Cutout';
import { Pinned, Tap } from '../paper/motion';
import { familyShape } from '../paper/shapes';
import { useSkin, Words } from '../theme';
import { Page } from './Page';
import { g } from './page.tokens';
import { h, markSize } from './home.tokens';

const past = samplePast();
const today = civil();
type Week = { from: string; rows: Past[] };
function byWeek(rows: Past[]): Week[] {
  const weeks: Week[] = [];
  for (const row of rows) {
    const from = monday(row.date);
    const last = weeks[weeks.length - 1];
    if (last?.from === from) last.rows.push(row); else weeks.push({ from, rows: [row] });
  }
  return weeks;
}
function weekName(from: string) {
  const now = monday(today);
  if (from === now) return 'This week';
  if (from === shift(now, -7)) return 'Last week';
  const to = shift(from, 6);
  return `${dayText(from, { month: 'short', day: 'numeric' })} to ${dayText(to, from.slice(0, 7) === to.slice(0, 7) ? { day: 'numeric' } : { month: 'short', day: 'numeric' })}`;
}

/** A week as it was lived: a mark on each day someone moved, larger for longer. Press a mark to see that day. */
function WeekCard({ week, first }: { week: Week; first: boolean }) {
  const skin = useSkin();
  const nav = useNav();
  const { prefs } = useHost();
  const [picked, pick] = useState<string | null>(first ? week.rows[0].id : null);
  const chosen = week.rows.find(row => row.id === picked);
  const minutes = week.rows.reduce((sum, row) => sum + row.minutes, 0);
  const weight = week.rows.reduce((sum, row) => sum + row.weight, 0);
  return <View style={h.weekCard}>
    <View><Words as="heading">{weekName(week.from)}</Words>
      <Words soft>{week.rows.length} {week.rows.length === 1 ? 'session' : 'sessions'} · {minutes} min{weight ? ` · ${weigh(weight, prefs.unit)}` : ''}</Words></View>
    <View style={h.marks}>{Array.from({ length: 7 }, (_, i) => {
      const iso = shift(week.from, i);
      const row = week.rows.find(r => r.date === iso);
      const letter = dayText(iso, { weekday: 'short' }).slice(0, 2);
      if (!row) return <View key={iso} style={h.markSlot}><View style={h.markArt}><View style={[h.noMark, { backgroundColor: skin.line }]} /></View><Words as="small" soft>{letter}</Words></View>;
      const family = movementById[row.moves[0]].family;
      const size = markSize(row.minutes);
      const on = row.id === picked;
      return <Tap key={iso} label={`${dayText(row.date)}, ${row.name}, ${row.minutes} minutes`} state={{ expanded: on }} onPress={() => pick(on ? null : row.id)} style={h.markSlot}>
        <View style={h.markInner}>
          <View style={h.markArt}><View style={{ width: size, height: size }}><Cutout flat shape={familyShape[family]} color={skin.papers[family].sheet} style={g.paper} /></View></View>
          <Words as="small" bold={on} color={skin.ink}>{letter}</Words>
          <View style={[h.markLine, on && { backgroundColor: skin.ink }]} />
        </View>
      </Tap>;
    })}</View>
    {chosen && <Pinned key={chosen.id} tilt={weekday(chosen.date) > 4 ? -2 : 2} style={h.dayCard}>
      <Cutout flat shape="page" color={skin.papers[movementById[chosen.moves[0]].family].pale} style={g.paper} />
      <Words as="label">{chosen.name}</Words>
      <Words soft>{dayText(chosen.date, { weekday: 'long', month: 'long', day: 'numeric' })}. {chosen.minutes} min, {chosen.weight ? weigh(chosen.weight, prefs.unit) : 'bodyweight'}.</Words>
      <View style={h.dayLinks}>{chosen.moves.map(id => <TextLink key={id} label={movementById[id].name} onPress={() => nav.go({ screen: 'movement', id })} />)}</View>
    </Pinned>}
  </View>;
}

export function History() {
  const [count, setCount] = useState(5);
  const weeks = useMemo(() => byWeek(past), []);
  return <Page title="History" back>
    {weeks.slice(0, count).map((week, i) => <WeekCard key={week.from} week={week} first={i === 0} />)}
    {count < weeks.length && <Button quiet label="Show earlier weeks" onPress={() => setCount(n => n + 6)} />}
  </Page>;
}
