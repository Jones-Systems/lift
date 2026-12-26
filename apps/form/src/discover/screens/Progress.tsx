import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, View } from 'react-native';
import { Ask } from '../ask/Ask';
import { movementById } from '../data/movements';
import { inUnit, weigh } from '../data/weight';
import { bars, samplePast, short, type Bar, type Measure, type Span } from '../data/past';
import type { Family } from '../contract';
import { useHost, useNav } from '../nav';
import { Chip, TextLink } from '../paper/controls';
import { Cutout } from '../paper/Cutout';
import { Tap } from '../paper/motion';
import { families, familyName, familyShape } from '../paper/shapes';
import { useCalm, useSkin, Words } from '../theme';
import { Page } from './Page';
import { g } from './page.tokens';
import { areaSize, chart, h } from './home.tokens';

const past = samplePast();

/** One paper bar. It grows from the ground with its number riding on top. */
function Column({ bar, top, i, on, press, weight }: { weight: boolean; bar: Bar; top: number; i: number; on: boolean; press(): void }) {
  const skin = useSkin();
  const calm = useCalm();
  const { prefs } = useHost();
  const grow = useRef(new Animated.Value(calm ? 1 : 0)).current;
  useEffect(() => {
    if (calm) { grow.setValue(1); return; }
    grow.setValue(0.12);
    const up = Animated.spring(grow, { toValue: 1, delay: i * 55, stiffness: 130, damping: 13, useNativeDriver: false, isInteraction: false });
    up.start();
    return () => up.stop();
  }, [calm, grow, i, bar.value]);
  const shown = weight ? Math.round(inUnit(bar.value, prefs.unit)) : bar.value;
  const height = bar.value ? Math.max(12, bar.value / top * chart.height) : 4;
  return <Tap label={`${bar.full}: ${shown.toLocaleString('en-US')} ${weight ? prefs.unit : 'minutes'}`} state={{ selected: on }} onPress={press} style={h.column} lift={0.4}>
    <View style={h.columnInner}>
      <Words as="small" bold color={on ? skin.ink : skin.soft}>{short(shown)}</Words>
      <Animated.View style={[h.bar, { height: grow.interpolate({ inputRange: [0, 1], outputRange: [0, height] }) }]}>
        <Cutout flat shape="tower" color={on ? skin.papers.hips.sheet : skin.papers.hips.pale} style={g.paper} />
      </Animated.View>
      <Words as="small" color={on ? skin.ink : skin.soft}>{bar.label}</Words>
    </View>
  </Tap>;
}

/** One body area. Its paper is as big as the share of the work it did, and it opens those movements. */
function Area({ family, count, most, open }: { family: Family; count: number; most: number; open(): void }) {
  const skin = useSkin();
  const calm = useCalm();
  const size = areaSize(count, most);
  const grow = useRef(new Animated.Value(size)).current;
  useEffect(() => {
    if (calm) { grow.setValue(size); return; }
    const move = Animated.spring(grow, { toValue: size, stiffness: 170, damping: 14, useNativeDriver: false, isInteraction: false });
    move.start();
    return () => move.stop();
  }, [calm, grow, size]);
  return <Tap label={`${familyName[family]}: ${count} ${count === 1 ? 'time' : 'times'}. See these movements`} onPress={open} style={h.area}>
    <View style={h.areaInner}>
      <View style={h.areaArt}>
        <Animated.View style={{ width: grow, height: grow }}><Cutout shape={familyShape[family]} color={count ? skin.papers[family].sheet : skin.papers[family].pale} style={g.paper} /></Animated.View>
        <View style={h.areaCount}><Words as="label" color={skin.papers[family].deep}>{count}</Words></View>
      </View>
      <Words as="small" center>{familyName[family]}</Words>
    </View>
  </Tap>;
}

export function ProgressScreen() {
  const { prefs } = useHost();
  const nav = useNav();
  const [what, setWhat] = useState<Measure>('weight');
  const [span, setSpan] = useState<Span>('weeks');
  const list = bars(past, span, what);
  const [picked, pick] = useState<string | null>(null);
  const chosen = list.find(bar => bar.key === picked) ?? list[list.length - 1];
  const top = Math.max(...list.map(bar => bar.value), 1);
  const counts = useMemo(() => {
    const seen: Record<Family, number> = { legs: 0, hips: 0, chest: 0, back: 0, arms: 0, middle: 0 };
    for (const row of chosen.rows) for (const id of row.moves) seen[movementById[id].family]++;
    return seen;
  }, [chosen]);
  const most = Math.max(1, ...Object.values(counts));
  return <Page title="Progress">
    <View style={g.wrap}>
      <Chip label="Weight lifted" selected={what === 'weight'} onPress={() => setWhat('weight')} />
      <Chip label="Minutes" selected={what === 'minutes'} onPress={() => setWhat('minutes')} />
    </View>
    <View style={[g.tight, g.block]}>
      <View style={h.line}><Words soft>{chosen.full}</Words><Ask topic={what === 'weight' ? 'total' : 'minutes'} /></View>
      <Words as="display" live>{what === 'weight' ? weigh(chosen.value, prefs.unit) : `${chosen.value.toLocaleString('en-US')}\u00a0min`}</Words>
    </View>
    <View style={h.chart}>{list.map((bar, i) => <Column weight={what === 'weight'} key={span + what + bar.key} bar={bar} i={i} top={top} on={bar.key === chosen.key} press={() => pick(bar.key)} />)}</View>
    <View style={[g.wrap, g.block]}>
      {([['weeks', 'Weeks'], ['months', 'Months'], ['all', 'All time']] as const).map(([key, label]) =>
        <Chip key={key} label={label} selected={span === key} onPress={() => { setSpan(key); pick(null); }} />)}
    </View>
    <View style={g.block}><Words as="heading">What you worked</Words></View>
    <View style={h.areas}>{families.map(family => <Area key={family} family={family} count={counts[family]} most={most} open={() => nav.go({ screen: 'library', family })} />)}</View>
    <TextLink icon="history" label="See every workout" onPress={() => nav.go({ screen: 'history' })} />
  </Page>;
}
