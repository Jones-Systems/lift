import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, View } from 'react-native';
import { Ask } from '../ask/Ask';
import { movementById } from '../data/movements';
import { inUnit, weigh } from '../data/weight';
import { bars, short, type Bar, type Measure, type Span } from '../data/past';
import { usePast } from '../data/record';
import type { Family } from '../contract';
import { useHost, useNav } from '../nav';
import { Chip, TextLink } from '../paper/controls';
import { Choice } from '../paper/Choice';
import { glide, Pinned, Roll, Tap } from '../paper/motion';
import { families, familyName } from '../paper/areas';
import { useCalm, useSkin, Words } from '../theme';
import { Page } from './Page';
import { g } from './page.tokens';
import { chart, h } from './home.tokens';

/** One bar. It grows from the ground with its number riding on top. Short sessions are the part in the second colour. */
function Column({ bar, top, i, on, press, weight }: { weight: boolean; bar: Bar; top: number; i: number; on: boolean; press(): void }) {
  const skin = useSkin();
  const calm = useCalm();
  const { prefs } = useHost();
  const grow = useRef(new Animated.Value(calm ? 1 : 0.08)).current;
  useEffect(() => {
    if (calm) { grow.setValue(1); return; }
    const up = Animated.timing(grow, { toValue: 1, delay: i * 60, duration: 620, easing: glide, useNativeDriver: false, isInteraction: false });
    up.start();
    return () => up.stop();
  }, [calm, grow, i, bar.value]);
  const shown = weight ? Math.round(inUnit(bar.value, prefs.unit)) : bar.value;
  const height = bar.value ? Math.max(10, bar.value / top * chart.height) : 3;
  const brief = bar.value ? bar.brief / bar.value : 0;
  const size = (share: number) => grow.interpolate({ inputRange: [0, 1], outputRange: [0, height * share] });
  return <Tap label={`${bar.full}: ${shown.toLocaleString('en-US')} ${weight ? prefs.unit : 'minutes'}${!weight && bar.brief ? `, ${bar.brief} of them in short sessions` : ''}`} state={{ selected: on }} onPress={press} style={h.column} lift={0.4}>
    <View style={h.columnInner}>
      <Words as="small" bold={on} color={on ? skin.ink : skin.soft}>{short(shown)}</Words>
      <View style={h.bar}>
        {brief > 0 && <Animated.View style={[h.barPart, { height: size(brief), backgroundColor: on ? skin.brief : skin.briefQuiet }]} />}
        {brief < 1 && <Animated.View style={[h.barPart, { height: size(1 - brief), backgroundColor: on ? skin.bar : skin.barQuiet }]} />}
      </View>
      <Words as="small" bold={on} color={on ? skin.ink : skin.soft}>{bar.label}</Words>
    </View>
  </Tap>;
}

/** In how many sessions one body area was worked, with a bar under the words. Opens its movements. */
function Area({ family, count, sessions, open }: { family: Family; count: number; sessions: number; open(): void }) {
  const skin = useSkin();
  const calm = useCalm();
  const share = count / sessions;
  const grow = useRef(new Animated.Value(share)).current;
  useEffect(() => {
    if (calm) { grow.setValue(share); return; }
    const move = Animated.timing(grow, { toValue: share, duration: 520, easing: glide, useNativeDriver: false, isInteraction: false });
    move.start();
    return () => move.stop();
  }, [calm, grow, share]);
  return <Tap label={`${familyName[family]}: in ${count} of ${sessions} sessions. See these movements`} onPress={open} style={h.area} lift={0.4}>
    <View style={h.areaInner}><Words as="label">{familyName[family]}</Words><Words soft>{count} of {sessions} {sessions === 1 ? 'session' : 'sessions'}</Words></View>
    <View style={[h.areaTrack, { backgroundColor: skin.quiet }]}><Animated.View style={[h.areaBar, { backgroundColor: skin.bar, width: grow.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]} /></View>
  </Tap>;
}

type Kind = 'all' | 'full' | 'brief';
export function ProgressScreen() {
  const { prefs } = useHost();
  const nav = useNav();
  const skin = useSkin();
  const past = usePast();
  const [what, setWhat] = useState<Measure>('weight');
  const [span, setSpan] = useState<Span>('weeks');
  const [kind, setKind] = useState<Kind>('all');
  const rows = useMemo(() => past.filter(row => kind === 'all' || !!row.snack === (kind === 'brief')), [past, kind]);
  const list = bars(rows, span, what);
  const [picked, pick] = useState<string | null>(null);
  // Early in a week there may be nothing yet, so start on the last bar that has something to say.
  const chosen = list.find(bar => bar.key === picked) ?? [...list].reverse().find(bar => bar.value) ?? list[list.length - 1];
  const top = Math.max(...list.map(bar => bar.value), 1);
  const counts = useMemo(() => {
    const seen: Record<Family, number> = { legs: 0, hips: 0, chest: 0, back: 0, arms: 0, middle: 0 };
    for (const row of chosen?.rows ?? []) for (const family of new Set(row.moves.map(id => movementById[id].family))) seen[family]++;
    return seen;
  }, [chosen]);
  if (!chosen) return null;
  const sessions = chosen.rows.length;
  const worked = families.filter(family => counts[family]).sort((a, b) => counts[b] - counts[a]);
  const rested = families.filter(family => !counts[family]).map(family => familyName[family].toLowerCase());
  // Short sessions here were all without weights, so a chart of their weight would only be a row of zeros.
  const empty = what === 'weight' && list.every(bar => !bar.value);
  return <Page title="Progress">
    <Choice fill label="What to show" value={what} onChange={id => { setWhat(id); }} options={[{ id: 'weight', label: 'Weight lifted' }, { id: 'minutes', label: 'Minutes' }]} />
    <View style={[g.tight, h.apart]}>
      <View style={h.line}><Words soft>{chosen.full}, {sessions} {sessions === 1 ? 'session' : 'sessions'}</Words><Ask topic={what === 'weight' ? 'total' : 'minutes'} /></View>
      <Roll value={chosen.value}><Words as="display" live>{what === 'weight' ? weigh(chosen.value, prefs.unit) : `${chosen.value.toLocaleString('en-US')}\u00a0min`}</Words></Roll>
    </View>
    {empty ? <View style={h.noChart}><Words center>These sessions were bodyweight, so there’s no weight to add up. Their minutes count.</Words><TextLink label="See the minutes" icon="progress" onPress={() => setWhat('minutes')} /></View> : <View style={h.chart}>{list.map((bar, i) => <Column weight={what === 'weight'} key={span + what + kind + bar.key} bar={bar} i={i} top={top} on={bar.key === chosen.key} press={() => pick(bar.key)} />)}</View>}
    {what === 'minutes' && kind === 'all' && <View style={h.legend}>{([['Workouts', skin.bar], ['Short sessions', skin.brief]] as const).map(([label, color]) =>
      <View key={label} style={h.line}><View style={[h.legendMark, { backgroundColor: color }]} /><Words as="small">{label}</Words></View>)}</View>}
    <Choice fill label="How far back" value={span} onChange={id => { setSpan(id); pick(null); }} options={[{ id: 'weeks', label: 'Weeks' }, { id: 'months', label: 'Months' }, { id: 'all', label: 'All time' }]} />
    <View style={[g.wrap, h.near]}>
      {([['full', 'Workouts only'], ['brief', 'Short sessions only']] as const).map(([id, label]) => <Chip key={id} label={label} selected={kind === id} onPress={() => { setKind(kind === id ? 'all' : id); if (id === 'brief') setWhat('minutes'); pick(null); }} />)}
    </View>
    <Pinned style={g.block}><Words as="heading">What you worked</Words>
      <View style={h.areas}>{worked.map(family => <Area key={family} family={family} count={counts[family]} sessions={sessions} open={() => nav.go({ screen: 'library', family })} />)}{rested.length > 0 && <Words soft>{worked.length ? 'Not this time: ' : 'Nothing here yet for '}{rested.join(', ')}.</Words>}</View>
      <TextLink icon="history" label="See every workout" onPress={() => nav.go({ screen: 'history' })} />
    </Pinned>
  </Page>;
}
