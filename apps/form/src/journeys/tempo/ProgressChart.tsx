import React, { useMemo, useRef, useState } from 'react';
import { PanResponder, Platform, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useReduceMotion } from '../../features/shared/motionProvider';
import type { Journey } from '../model';
import { weightText } from '../progress/records';
import { ChartBars, type Column } from './ChartBars';
import { ChartLine } from './ChartLine';
import { Icon } from './Icon';
import { Squeeze, useCount, useSeen } from './motion';
import { bigNumber, chart, inks, p } from './progress.tokens';
import { Field, Switch, useKept } from './ProgressParts';
import { amountOf, amountText, bestSpan, compared, heavyAs, metricName, metrics, spanOf, spans, whole, type Act, type Bucket, type Metric, type SpanName } from './stats';
import { color, s, spring } from './tokens';
import { T, useLayout } from './ui';

const digits = (value: number, metric: Metric) => metric === 'lifted' ? weightText(value) : Math.round(value).toLocaleString('en-US');

function BigNumber({ value, metric, unit, seen }: { value: number; metric: Metric; unit: string; seen: boolean }) {
  const { width, scale } = useLayout();
  const shown = useCount(value, seen);
  const text = digits(value, metric);
  const size = bigNumber(text, width - 44 - 64 * scale, scale);
  return <View style={p.figureRow} accessible accessibilityLabel={`${text} ${unit}`}>
    <T kind="giant" style={[p.white, size]}>{shown === value ? text : digits(Math.round(shown), metric)}</T>
    <T kind="label" style={p.ice}>{unit}</T>
  </View>;
}

function dayNote(acts: Act[]) {
  const names = [...new Set(acts.map(act => act.name))];
  const sets = acts.reduce((sum, act) => sum + act.sets, 0);
  const listed = names.length > 3 ? names.slice(0, 2).join(', ') + ` and ${names.length - 2} more` : names.join(', ').replace(/, ([^,]*)$/, ' and $1');
  return listed + (sets ? ` · ${sets} sets` : '');
}

/** Everything lifted, moved and done, by week, month or lifetime. */
export function ProgressChart({ j, acts, today }: { j: Journey; acts: Act[]; today: string }) {
  const { large } = useLayout();
  const quiet = useReduceMotion();
  const unit = j.data.prefs.unit;
  const fallback = useMemo(() => bestSpan(acts, today), [acts, today]);
  const [chosen, choose] = useKept<SpanName | ''>('span', '');
  const [metric, setMetric] = useKept<Metric>('metric', acts.some(act => act.lifted) ? 'lifted' : 'minutes');
  const [back, setBack] = useState(0);
  const [picked, pick] = useState<string>();
  const name = chosen || fallback;
  const lifetime = name === 'Lifetime';
  const span = useMemo(() => spanOf(name, acts, today, back), [acts, back, name, today]);
  const inside = useMemo(() => span.buckets.flatMap(row => row.acts), [span]);
  const total = amountOf(inside, metric);
  const planned = new Set(j.data.schedule?.value?.days.filter(day => day.status === 'planned' && day.date >= today).map(day => day.date));
  const ref = useRef<View>(null);
  const seen = useSeen(ref);

  const first = acts[0]?.day ?? today;
  const canBack = !lifetime && span.start > first, canNext = !lifetime && back < 0;
  const steps = useRef({ canBack, canNext, back });
  steps.current = { canBack, canNext, back };
  // Pull the chart sideways and let go to move to the period next to it.
  const tug = useSharedValue(0);
  const move = (by: number) => {
    const now = steps.current;
    if (by < 0 ? !now.canBack : !now.canNext) return;
    pick(undefined);
    setBack(now.back + by);
    if (!quiet) { tug.value = by * chart.reach; tug.value = withSpring(0, spring.settle); }
  };
  const moving = useRef(move);
  moving.current = move;
  const pan = useRef(PanResponder.create({
    onMoveShouldSetPanResponderCapture: (_, drag) => Math.abs(drag.dx) > 10 && Math.abs(drag.dx) > Math.abs(drag.dy) * 1.5,
    onPanResponderMove: (_, drag) => { tug.value = drag.dx * chart.follow; },
    onPanResponderRelease: (_, drag) => {
      const by = drag.dx > chart.tug ? -1 : drag.dx < -chart.tug ? 1 : 0;
      const now = steps.current;
      if (by && (by < 0 ? now.canBack : now.canNext)) moving.current(by);
      else tug.value = withSpring(0, spring.settle);
    },
    onPanResponderTerminate: () => { tug.value = withSpring(0, spring.settle); },
  })).current;
  const pulled = useAnimatedStyle(() => ({ transform: [{ translateX: tug.value }, { skewX: `${-tug.value / chart.reach * chart.recoil}deg` }] }));

  const running = useMemo(() => {
    const sum = { main: 0, snack: 0 };
    return span.buckets.map(row => {
      const part = amountOf(row.acts, metric);
      sum.main += part.main; sum.snack += part.snack;
      return { ...sum };
    });
  }, [metric, span]);
  const sizes = span.buckets.map(row => amountOf(row.acts, metric));
  const open = span.buckets.findIndex(row => row.key === picked);
  const row = open < 0 ? undefined : span.buckets[open];
  const value = row ? whole(sizes[open]) : whole(total);
  const versus = compared(name, acts, today, back, metric, unit);
  const about = lifetime && metric === 'lifted' ? heavyAs(whole(total), unit) : null;
  const note = row ? readout(row) : lifetime
    ? about ? `Every set since you began. That’s ${about}!` : `Everything since ${span.title.slice(6)}. It all adds up.` : versus.text;
  function readout(item: Bucket) {
    if (!item.acts.length) return planned.has(item.key) && name === 'Week' ? 'A workout is planned here.' : item.ahead ? 'Still to come.' : 'Rest. That’s when your body gets stronger.';
    if (lifetime) return `Brought you to ${amountText(whole(running[open]), metric, unit)} in all.`;
    return name === 'Week' ? dayNote(item.acts) : dayNote(item.acts.filter(act => !act.snack).length ? item.acts.filter(act => !act.snack) : item.acts);
  }
  const snacks = metric !== 'lifted' && inside.some(act => act.snack);
  const spoken = (item: Bucket, i: number) => {
    const size = sizes[i], both = size.main && size.snack;
    return `${item.name}, ${whole(size) ? amountText(whole(size), metric, unit) : planned.has(item.key) && name === 'Week' ? 'workout planned' : 'nothing logged'}`
      + (both ? `, ${amountText(size.main, metric, unit)} in workouts and ${amountText(size.snack, metric, unit)} in snacks` : '')
      + (lifetime ? `, ${amountText(whole(running[i]), metric, unit)} so far` : '');
  };
  const columns: Column[] = span.buckets.map((item, i) => ({ key: item.key, label: item.label, now: item.now, planned: name === 'Week' && planned.has(item.key),
    main: sizes[i].main, snack: sizes[i].snack, text: digits(whole(sizes[i]), metric), spoken: spoken(item, i) }));
  const change = (next: SpanName) => { choose(next); setBack(0); pick(undefined); };

  return <Field tint="deep">
    <Switch options={spans} value={name} onChange={change} field />
    <View style={p.period}>
      <View style={p.periodName} accessibilityLiveRegion="polite">
        <T kind="sub" accessibilityRole="header" style={p.white}>{row ? row.name : span.title}</T>
      </View>
      {!lifetime && <View style={p.arrows}>
        {([[-1, 'Earlier', canBack], [1, 'Later', canNext]] as const).map(([by, label, can]) => <Squeeze key={label} accessibilityRole="button"
          accessibilityLabel={`${label} ${name.toLowerCase()}`} accessibilityState={{ disabled: !can }} disabled={!can} onPress={() => move(by)}
          style={[p.arrow, !can && p.arrowOff]}>
          <Icon name={by < 0 ? 'back' : 'next'} size={20} tint={color.surface} />
        </Squeeze>)}
      </View>}
    </View>
    <BigNumber value={value} metric={metric} unit={metric === 'lifted' ? unit : metric === 'minutes' ? 'min' : Math.round(value) === 1 ? 'session' : 'sessions'} seen={seen} />
    <View style={p.compare}>
      {!row && !lifetime && versus.trend !== 'none' && <View style={[p.trend, versus.trend === 'up' ? p.trendUp : p.trendCalm]}>
        <Icon name={versus.trend === 'up' ? 'up' : versus.trend === 'level' ? 'check' : 'down'} size={14} tint={versus.trend === 'up' ? color.ink : color.surface} />
      </View>}
      <T kind="detail" style={[p.white, s.shrink]}>{note}</T>
    </View>
    <Animated.View ref={ref as never} {...(lifetime ? {} : pan.panHandlers)} style={[Platform.OS === 'web' && { touchAction: 'pan-y' } as never, !quiet && pulled]}>
      {lifetime && span.buckets.length > 1 ? <ChartLine key={metric} height={chart.plot} floor low={0} high={Math.max(1, whole(total))} inks={inks.field} seen={seen}
        points={span.buckets.map((item, i) => ({ key: item.key, label: item.label, spoken: spoken(item, i) }))}
        layers={snacks ? [{ values: running.map(size => size.main), tint: inks.field.main, wash: true }, { values: running.map(whole), tint: inks.field.snack, wash: true }]
          : [{ values: running.map(whole), tint: inks.field.main, wash: true }]}
        picked={picked} onPick={pick} />
        : <ChartBars key={name} columns={columns} inks={inks.field} seen={seen} picked={picked} onPick={pick} testID="progress-bars" />}
    </Animated.View>
    <View style={[p.picks, large && p.picksTall]}>
      {metrics.map(item => {
        const on = item === metric, size = digits(whole(amountOf(inside, item)), item);
        return <Squeeze key={item} accessibilityRole="button" accessibilityLabel={`${metricName[item]}, ${amountText(whole(amountOf(inside, item)), item, unit)}`}
          accessibilityState={{ selected: on }} onPress={() => { setMetric(item); pick(undefined); }} style={[p.pick, on && p.pickOn]}>
          <T kind="label" style={on ? s.accent : p.white}>{size + (item === 'lifted' ? ' ' + unit : '')}</T>
          <T kind="small" style={on ? p.ink : p.ice}>{metricName[item]}</T>
        </Squeeze>;
      })}
    </View>
    {snacks && <View style={p.legend}>
      {([['Workouts', inks.field.main, total.main], ['Exercise snacks', inks.field.snack, total.snack]] as const).map(([label, tint, size]) => <View key={label} style={p.key}>
        <View style={[p.swatch, { backgroundColor: tint }]} />
        <T kind="small" style={p.white}>{`${label} · ${digits(size, metric)}${metric === 'minutes' ? ' min' : ''}`}</T>
      </View>)}
    </View>}
  </Field>;
}
