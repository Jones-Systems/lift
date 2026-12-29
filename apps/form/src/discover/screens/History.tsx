import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { civil, dayText, monday, shift } from '../../journeys/dates';
import { movementById } from '../data/movements';
import type { Past } from '../data/past';
import { usePast } from '../data/record';
import { weigh } from '../data/weight';
import { useHost, useNav } from '../nav';
import { Button, TextLink } from '../paper/controls';
import { Choice } from '../paper/Choice';
import { Pinned, Tap } from '../paper/motion';
import { useSkin, Words } from '../theme';
import { Page } from './Page';
import { h, markSize } from './home.tokens';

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

/** A week as it was lived: one mark for each day someone moved, taller for longer. Press a day to open it. */
function WeekCard({ week, first }: { week: Week; first: string | null }) {
  const skin = useSkin();
  const nav = useNav();
  const { prefs } = useHost();
  const [picked, pick] = useState<string | null>(first);
  const chosen = week.rows.filter(row => row.date === picked);
  const minutes = week.rows.reduce((sum, row) => sum + row.minutes, 0);
  const weight = week.rows.reduce((sum, row) => sum + row.weight, 0);
  return <View style={h.weekCard}>
    <View><Words as="heading">{weekName(week.from)}</Words>
      <Words soft>{week.rows.length} {week.rows.length === 1 ? 'session' : 'sessions'}, {minutes} min{weight ? `, ${weigh(weight, prefs.unit)}` : ''}</Words></View>
    <View style={h.marks}>{Array.from({ length: 7 }, (_, i) => {
      const iso = shift(week.from, i);
      const rows = week.rows.filter(r => r.date === iso);
      const name = dayText(iso, { weekday: 'short' });
      if (!rows.length) return <View key={iso} style={[h.markSlot, h.markInner]}><View style={h.markArt}><View style={[h.noMark, { backgroundColor: skin.line }]} /></View>
        <View style={h.markName}><Words as="small" soft>{name}</Words></View></View>;
      const on = iso === picked, brief = rows.every(r => r.snack), long = rows.reduce((sum, r) => sum + r.minutes, 0);
      return <Tap key={iso} label={`${dayText(iso)}, ${rows.map(r => r.name).join(' and ')}, ${long} minutes`} state={{ expanded: on }} onPress={() => pick(on ? null : iso)} style={h.markSlot}>
        <View style={h.markInner}>
          <View style={h.markArt}><View style={[h.mark, { height: markSize(long), backgroundColor: brief ? on ? skin.brief : skin.briefQuiet : on ? skin.bar : skin.barQuiet }]} /></View>
          <View style={[h.markName, on && { backgroundColor: skin.sun }]}><Words as="small" bold color={skin.ink}>{name}</Words></View>
        </View>
      </Tap>;
    })}</View>
    {chosen.map(row => <Pinned key={row.id} from={10} style={[h.dayCard, { backgroundColor: skin.surface }]}>
      <Words as="label">{row.name}</Words>
      <Words soft>{dayText(row.date, { weekday: 'long', month: 'long', day: 'numeric' })}. {row.minutes} min, {row.weight ? weigh(row.weight, prefs.unit) : 'bodyweight'}.</Words>
      <View style={h.dayLinks}>{row.moves.map(id => <TextLink key={id} label={movementById[id].name} onPress={() => nav.go({ screen: 'movement', id })} />)}</View>
    </Pinned>)}
  </View>;
}

type Kind = 'all' | 'full' | 'brief';
export function History({ day }: { day?: string }) {
  const past = usePast();
  const [kind, setKind] = useState<Kind>('all');
  const [count, setCount] = useState(5);
  const weeks = useMemo(() => byWeek(past.filter(row => kind === 'all' || !!row.snack === (kind === 'brief'))), [past, kind]);
  return <Page title="History" back>
    <Choice<Kind> fill label="Which sessions" value={kind} onChange={setKind} options={[{ id: 'all', label: 'All' }, { id: 'full', label: 'Workouts' }, { id: 'brief', label: 'Short', say: 'Short sessions' }]} style={{ marginBottom: 18 }} />
    {weeks.slice(0, count).map((week, i) => <WeekCard key={kind + week.from + (day ?? '')} week={week} first={week.rows.find(row => row.date === day)?.date ?? (i === 0 && !day ? week.rows[0].date : null)} />)}
    {!weeks.length && <Words soft>Nothing of this kind yet.</Words>}
    {count < weeks.length && <Button quiet label="Show earlier weeks" onPress={() => setCount(n => n + 6)} />}
  </Page>;
}
