import React, { useEffect, useRef, useState } from 'react';
import { Animated, View } from 'react-native';
import { Ask } from '../ask/Ask';
import { bars, samplePast, short, type Bar, type Measure, type Span } from '../data/past';
import { useNav } from '../nav';
import { Chip, TextLink } from '../paper/controls';
import { Cutout } from '../paper/Cutout';
import { native, Tap } from '../paper/motion';
import { useCalm, useSkin, Words } from '../theme';
import { Page } from './Page';
import { g } from './page.tokens';
import { chart, h } from './home.tokens';

const past = samplePast();

/** One paper bar. It grows from the ground with its number riding on top. */
function Column({ bar, top, i, on, press }: { bar: Bar; top: number; i: number; on: boolean; press(): void }) {
  const skin = useSkin();
  const calm = useCalm();
  const grow = useRef(new Animated.Value(calm ? 1 : 0)).current;
  useEffect(() => {
    if (calm) { grow.setValue(1); return; }
    grow.setValue(0.12);
    const up = Animated.spring(grow, { toValue: 1, delay: i * 55, stiffness: 130, damping: 13, useNativeDriver: false, isInteraction: false });
    up.start();
    return () => up.stop();
  }, [calm, grow, i, bar.value]);
  const height = bar.value ? Math.max(12, bar.value / top * chart.height) : 4;
  return <Tap label={`${bar.full}: ${bar.value.toLocaleString('en-US')}`} state={{ selected: on }} onPress={press} style={h.column} lift={0.4}>
    <View style={h.columnInner}>
      <Words as="small" bold color={on ? skin.ink : skin.soft}>{short(bar.value)}</Words>
      <Animated.View style={[h.bar, { height: grow.interpolate({ inputRange: [0, 1], outputRange: [0, height] }) }]}>
        <Cutout flat shape="tower" color={on ? skin.papers.hips.sheet : skin.papers.hips.pale} style={g.paper} />
      </Animated.View>
      <Words as="small" color={on ? skin.ink : skin.soft}>{bar.label}</Words>
    </View>
  </Tap>;
}

export function ProgressScreen() {
  const nav = useNav();
  const [what, setWhat] = useState<Measure>('weight');
  const [span, setSpan] = useState<Span>('weeks');
  const list = bars(past, span, what);
  const [picked, pick] = useState<string | null>(null);
  const chosen = list.find(bar => bar.key === picked) ?? list[list.length - 1];
  const top = Math.max(...list.map(bar => bar.value), 1);
  return <Page title="Progress">
    <View style={g.wrap}>
      <Chip label="Weight lifted" selected={what === 'weight'} onPress={() => setWhat('weight')} />
      <Chip label="Minutes" selected={what === 'minutes'} onPress={() => setWhat('minutes')} />
    </View>
    <View style={[g.tight, g.block]}>
      <View style={h.line}><Words soft>{chosen.full}</Words><Ask topic={what === 'weight' ? 'total' : 'minutes'} /></View>
      <Words as="display" live>{chosen.value.toLocaleString('en-US')} {what === 'weight' ? 'lb' : 'min'}</Words>
    </View>
    <View style={h.chart}>{list.map((bar, i) => <Column key={span + what + bar.key} bar={bar} i={i} top={top} on={bar.key === chosen.key} press={() => pick(bar.key)} />)}</View>
    <View style={[g.wrap, g.block]}>
      {([['weeks', 'Weeks'], ['months', 'Months'], ['all', 'All time']] as const).map(([key, label]) =>
        <Chip key={key} label={label} selected={span === key} onPress={() => { setSpan(key); pick(null); }} />)}
    </View>
    <TextLink icon="history" label="See every workout" onPress={() => nav.go({ screen: 'history' })} />
  </Page>;
}
