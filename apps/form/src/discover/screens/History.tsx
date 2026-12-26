import React, { useState } from 'react';
import { View } from 'react-native';
import { dayText } from '../../journeys/dates';
import { movementById } from '../data/movements';
import { samplePast } from '../data/past';
import { weigh } from '../data/weight';
import { useHost, useNav } from '../nav';
import { Button, TextLink } from '../paper/controls';
import { Cutout } from '../paper/Cutout';
import { Tap } from '../paper/motion';
import { familyShape } from '../paper/shapes';
import { useSkin, Words } from '../theme';
import { Page } from './Page';
import { g } from './page.tokens';
import { h } from './home.tokens';

const past = samplePast();
export function History() {
  const skin = useSkin();
  const nav = useNav();
  const { prefs } = useHost();
  const [count, setCount] = useState(12);
  const [open, setOpen] = useState<string | null>(null);
  const shown = past.slice(0, count);
  const months = [...new Set(shown.map(row => row.date.slice(0, 7)))];
  return <Page title="History" back>
    {months.map(month => <View key={month} style={g.block}>
      <Words as="heading">{dayText(month + '-01', { month: 'long' })}</Words>
      <View>{shown.filter(row => row.date.startsWith(month)).map(row => {
        const items = row.moves.map(id => movementById[id]);
        const on = open === row.id;
        return <View key={row.id}>
          <Tap label={`${dayText(row.date)}, ${row.name}, ${row.minutes} minutes${row.weight ? `, ${weigh(row.weight, prefs.unit)}` : ', bodyweight'}`} state={{ expanded: on }} onPress={() => setOpen(on ? null : row.id)} lift={0.4}>
            <View style={h.past}>
              <View style={h.date}><Cutout flat shape={row.snack ? 'dot' : 'tab'} color={row.snack ? skin.sunPale : skin.papers[items[0].family].sheet} style={g.paper} />
                <Words as="small">{dayText(row.date, { weekday: 'short' })}</Words><Words as="label">{Number(row.date.slice(-2))}</Words></View>
              <View style={h.shrink}><Words as="label">{row.name}</Words><Words as="small" soft>{row.minutes} min · {row.weight ? weigh(row.weight, prefs.unit) : 'bodyweight'}</Words></View>
              <View style={h.pastArts}>{items.slice(0, 3).map(item => <View key={item.id} style={h.pastArt}><Cutout flat shape={familyShape[item.family]} color={skin.papers[item.family].sheet} style={g.paper} /></View>)}</View>
            </View>
          </Tap>
          {on && <View style={g.wrap}>{items.map(item => <TextLink key={item.id} label={item.name} onPress={() => nav.go({ screen: 'movement', id: item.id })} />)}</View>}
        </View>;
      })}</View>
    </View>)}
    {count < past.length && <Button quiet label="Show earlier" onPress={() => setCount(n => n + 14)} />}
  </Page>;
}
