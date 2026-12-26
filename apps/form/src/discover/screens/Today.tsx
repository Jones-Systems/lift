import React, { useRef } from 'react';
import { Animated, ScrollView, View } from 'react-native';
import { civil, dayText, monday, shift } from '../../journeys/dates';
import { Ask } from '../ask/Ask';
import { articles } from '../data/articles.generated';
import { movementById } from '../data/movements';
import { samplePast } from '../data/past';
import { setsLine } from '../data/sample';
import { Mover } from '../figure/Mover';
import { useHost, useNav } from '../nav';
import { Button } from '../paper/controls';
import { Cutout } from '../paper/Cutout';
import { Icon } from '../paper/Icon';
import { Pinned, Tap } from '../paper/motion';
import { families, familyShape } from '../paper/shapes';
import { useCalm, useSkin, Words } from '../theme';
import { Page } from './Page';
import { g } from './page.tokens';
import { h } from './home.tokens';

const today = civil();
const past = samplePast();

function WeekStrip() {
  const skin = useSkin();
  const { workouts } = useHost();
  return <View style={h.week}>{Array.from({ length: 7 }, (_, i) => {
    const iso = shift(monday(today), i);
    const done = past.some(row => row.date === iso), planned = workouts.some(w => w.date === iso), now = iso === today;
    return <View key={iso} accessible accessibilityLabel={`${dayText(iso)}${done ? ', done' : planned ? ', planned' : ''}`} style={h.day}>
      {(now || done || planned) && <Cutout flat shape={now ? 'tab' : 'dot'} color={now ? skin.sun : done ? skin.papers.middle.sheet : skin.papers.arms.pale} style={h.dayPaper} />}
      <Words as="small" color={now || done ? skin.ink : skin.soft}>{dayText(iso, { weekday: 'short' }).slice(0, 2)}</Words>
      {done && !now ? <Icon name="check" color={skin.ink} size={20} weight={3} /> : <Words as="label" color={skin.ink}>{Number(iso.slice(-2))}</Words>}
    </View>;
  })}</View>;
}

/** An ordinary screen, here to show the bar, the coach button and the question marks at work. */
export function Today() {
  const nav = useNav();
  const { workouts, prefs } = useHost();
  const skin = useSkin();
  const calm = useCalm();
  const beat = useRef(new Animated.Value(0)).current;
  const plan = workouts[0];
  const lead = plan.moves[0] ? movementById[plan.moves[0].id] : undefined;
  const read = articles.find(a => a.slug === 'a-movement-week-that-fits') ?? articles[0];
  return <Page title="Today" right={<Words as="title" color={skin.action}>form</Words>}>
    <WeekStrip />
    <View style={h.hero}>
      <Cutout shape={lead ? familyShape[lead.family] : 'pebble'} color={skin.papers[lead?.family ?? 'legs'].sheet} beat={beat} flex={0.7} style={h.heroPaper} />
      {lead && <View style={h.heroPerson}><Mover hero item={lead} playing={!calm} beat={beat} label={lead.name} /></View>}
      <View style={h.heroWords}>
        <Words as="display">{plan.name}</Words>
        <View style={h.line}><Words as="label">{plan.minutes} min</Words><Ask topic="plan" /></View>
        <Words soft>{plan.moves.length} movements</Words>
      </View>
    </View>
    <Button label="See it and start" icon="play" onPress={() => nav.open({ kind: 'start', workoutId: plan.id })} />
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={[g.bleed, h.piecesBox]} contentContainerStyle={h.pieces}>
      {plan.moves.map((move, i) => {
        const item = movementById[move.id];
        return <Pinned key={move.key} delay={i * 60}><Tap label={`${item.name}. ${setsLine(move, prefs.unit)}`} onPress={() => nav.go({ screen: 'movement', id: item.id })} style={h.piece}>
          <View style={h.pieceArt}><Cutout shape={familyShape[item.family]} color={skin.papers[item.family].sheet} style={h.piecePaper} /><Mover item={item} playing={false} label="" /></View>
          <Words as="label" center lines={2}>{item.name}</Words>
        </Tap></Pinned>;
      })}
    </ScrollView>
    <View style={g.block}>
      <View style={h.line}><Words as="heading">Tuesday Movers</Words><Ask topic="group" /></View>
      <View style={h.group}>
        <View style={h.faces}>{['Jo', 'Al', 'Mi', 'Ro'].map((who, i) => <View key={who} style={h.face}>
          <Cutout flat shape={familyShape[families[i + 1]]} color={skin.papers[families[i + 1]].sheet} style={h.dayPaper} /><Words as="small" bold>{who}</Words></View>)}</View>
        <Words style={h.shrink}>9 of 12 sessions this week, together</Words>
      </View>
    </View>
    <Pinned style={g.block}><Tap label={`Read: ${read.title}`} onPress={() => nav.go({ screen: 'article', id: read.slug })}>
      <View style={h.read}>
        <Cutout shape="strip" color={skin.papers.back.pale} style={h.readPaper} />
        <View style={h.readArt}><Cutout shape="leaf" color={skin.papers.back.sheet} style={h.dayPaper} turn={-14} /></View>
        <Words as="small" bold color={skin.papers.back.deep}>Good with a cup of tea · {read.minutes} min</Words>
        <Words as="label">{read.title}</Words>
      </View>
    </Tap></Pinned>
  </Page>;
}
