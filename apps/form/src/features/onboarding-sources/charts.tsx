// The pictures of the findings. Each one draws only what its source reports: a field of studies, a range, a share, two
// groups that ended level. Marks and their numbers arrive on one clock, and a calm version is simply there.
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { G, Line, Path, Rect } from 'react-native-svg';
import type { Chart } from './evidence';
import { Stack } from './Stack';
import { LEVEL_AT, R, S, SIZE } from './tokens';
import { PageMark, Txt, useGrow, useLook } from './ui';

const dot = (x: number, y: number, r: number) => `M${(x - r).toFixed(2)} ${y.toFixed(2)}a${r.toFixed(2)} ${r.toFixed(2)} 0 1 0 ${(r * 2).toFixed(2)} 0a${r.toFixed(2)} ${r.toFixed(2)} 0 1 0 ${(-r * 2).toFixed(2)} 0`;
/** A fixed, repeatable scatter: the same study always starts from the same place. */
const noise = (n: number) => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };

/** A small sheet of paper, and the lines of print on it. */
const sheet = (x: number, y: number, w: number, h: number) => { const r = w * 0.12; return `M${(x + r).toFixed(1)} ${y.toFixed(1)}h${(w - 2 * r).toFixed(1)}q${r.toFixed(1)} 0 ${r.toFixed(1)} ${r.toFixed(1)}v${(h - 2 * r).toFixed(1)}q0 ${r.toFixed(1)} ${(-r).toFixed(1)} ${r.toFixed(1)}h${(2 * r - w).toFixed(1)}q${(-r).toFixed(1)} 0 ${(-r).toFixed(1)} ${(-r).toFixed(1)}v${(2 * r - h).toFixed(1)}q0 ${(-r).toFixed(1)} ${r.toFixed(1)} ${(-r).toFixed(1)}Z`; };
const print = (x: number, y: number, w: number, h: number, seed: number) => {
  const left = x + w * 0.17, wide = w * 0.66, lines = h > 26 ? 6 : 3;
  return Array.from({ length: lines }, (_, i) => `M${left.toFixed(1)} ${(y + h * (0.2 + (0.64 * i) / (lines - 1))).toFixed(1)}h${(wide * (i === 0 ? 0.72 : i === lines - 1 ? 0.35 + noise(seed + i) * 0.4 : 0.86 + noise(seed + i * 7) * 0.14)).toFixed(1)}`).join('');
};
const LEVELS = 8;
/** Once the light has passed, every study carries the same weight: brightness is not a ranking. */
const SETTLED = 0.86;

/** One page for every study counted, or one mark for every person. Light falls across them from one side, and they come up with it. */
export function Field({ count, height, width: fixed, people = false, run, focus = [0.3, 0.2], reach = 1.5, floor = 0.42 }: { count: number; height: number; width?: number; people?: boolean; run?: unknown; focus?: readonly [number, number]; reach?: number; floor?: number }) {
  const { palette: c } = useLook(), [measured, setWidth] = useState(0), width = fixed ?? measured, t = useGrow(`${count}:${run}:${width > 0}`, 1500);
  const levels = useMemo(() => {
    if (!width || !height) return [];
    const ratio = people ? 1 : 0.8, columns = Math.max(5, Math.round(Math.sqrt((count * width) / (ratio * height)))), rows = Math.ceil(count / columns), gx = width / columns, gy = height / rows, w = Math.min(gx * 0.74, gy * 0.6), h = w * 1.3;
    const out = Array.from({ length: LEVELS }, () => ({ marks: '', lines: '' }));
    for (let i = 0; i < count; i += 1) {
      const x = gx * ((i % columns) + 0.5), y = gy * (Math.floor(i / columns) + 0.5), dx = (x / width - focus[0]) * Math.min(1, width / height + 0.25), dy = y / height - focus[1], far = Math.min(0.999, Math.hypot(dx, dy) * reach), level = out[Math.floor(far * LEVELS)];
      if (people) level.marks += dot(x, y, Math.min(gx, gy) * 0.27);
      else { level.marks += sheet(x - w / 2, y - h / 2, w, h); if (w > 9) level.lines += print(x - w / 2, y - h / 2, w, h, i * 13); }
    }
    return out.map((level) => ({ ...level, stroke: Math.max(0.8, w * 0.055) }));
  }, [count, width, height, people, focus, reach]);
  return (
    <View style={{ height }} onLayout={fixed ? undefined : (e) => setWidth(e.nativeEvent.layout.width)} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {width ? (
        <Svg width={width} height={height}>
          {levels.map((level, i) => {
            const far = i / (LEVELS - 1), lit = floor + (1 - floor) * (1 - far), arrive = Math.min(1, Math.max(0, t * 1.9 - far * 0.9));
            return level.marks ? <G key={i} opacity={arrive * (lit * (1 - t) + SETTLED * t)}><Path d={level.marks} fill={c.mark} />{level.lines ? <Path d={level.lines} stroke={c.page} strokeWidth={level.stroke} strokeLinecap="round" fill="none" /> : null}</G> : null;
          })}
        </Svg>
      ) : null}
    </View>
  );
}

/** A stretch of a scale. The band grows out from its middle, because the range is the finding, not one number in it. */
export function RangeBand({ from, to, max, unit, ticks, you, youLabel, about, run, height = SIZE.bandBar }: {
  from: number; to: number; max: number; unit: string; ticks: readonly number[]; you?: number; youLabel?: string; about?: { at: number; label: string }; run?: unknown; height?: number;
}) {
  const { palette: c, scale } = useLook(), [width, setWidth] = useState(0), t = useGrow(`${from}:${to}:${run}`, 1000), inset = S.s16, span = Math.max(0, width - inset * 2);
  const past = you !== undefined && you > max, at = (v: number) => inset + (Math.min(v, max) / max) * span, mid = (from + to) / 2, a = mid + (from - mid) * t, b = mid + (to - mid) * t, label = 26 * Math.min(scale, 1.6);
  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={`From ${from} to ${to}${unit}${you !== undefined ? `. Yours: ${you}${unit}` : ''}`}>
      {width ? (
        <>
          {you !== undefined && !past ? <View style={{ height: label }}><View style={[s.tick, { left: at(you) }]}><Txt role="metaStrong" center>You</Txt></View></View> : null}
          <View style={{ height: height + S.s16 }}>
            <Svg width={width} height={height + S.s16}>
              <Rect x={inset} y={height / 2 + S.s8 - 3} width={span} height={6} rx={3} fill={c.ghost} />
              <Rect x={at(a)} y={S.s8} width={Math.max(2, at(b) - at(a))} height={height} rx={Math.min(height / 2, 12)} fill={c.mark} opacity={0.92} />
              {about ? <Line x1={at(about.at)} x2={at(about.at)} y1={S.s8} y2={height + S.s8} stroke={c.page} strokeWidth={2.5} opacity={t} /> : null}
              {past ? <Path d={`M${inset + span - 9} ${height / 2 + S.s8 - 10}l10 10l-10 10`} stroke={c.ink} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" fill="none" /> : you !== undefined ? <Rect x={at(you) - 2} y={0} width={4} height={height + S.s16} rx={2} fill={c.ink} /> : null}
            </Svg>
          </View>
          <View style={{ height: label }}>
            {ticks.map((tick) => <View key={tick} style={[s.tick, { left: at(tick) }]}><Txt role="tick" tone="soft" center>{tick}</Txt></View>)}
          </View>
          {about ? <View style={{ paddingLeft: Math.max(0, at(about.at) - S.s20) }}><Txt role="metaStrong">{about.label}</Txt></View> : null}
          {past ? <Txt role="metaStrong" style={s.past}>{`${you}${unit}, beyond this chart`}</Txt> : null}
          {you !== undefined && youLabel ? <Txt role="metaStrong" style={s.you}>{youLabel}</Txt> : null}
        </>
      ) : <View style={{ height: height + S.s16 + label }} />}
    </View>
  );
}

export function ShareBars({ items, run }: { items: readonly { label: string; value: number; display: string }[]; run?: unknown }) {
  const { palette: c } = useLook(), t = useGrow(run ?? items.length, 1100);
  return (
    <View style={s.bars}>
      {items.map((item, i) => (
        <View key={item.label} accessible accessibilityLabel={`${item.label}: ${item.display}`} style={s.bar}>
          <Txt role={items.length === 1 ? 'figureSmall' : 'heading'}>{item.display}</Txt>
          <View style={[s.track, { backgroundColor: c.ghost }]}><View style={[s.fillBar, { width: `${item.value * t}%`, backgroundColor: i === items.length - 1 && items.length > 1 ? c.markQuiet : c.mark }]} /></View>
          <Txt role="meta" tone="soft">{item.label}</Txt>
        </View>
      ))}
    </View>
  );
}

/** Two groups that ended up alike. The bars are the same length because that is the finding, and nothing else is drawn. */
function Level({ a, b, result, weeks }: { a: string; b: string; result: string; weeks?: number }) {
  const { palette: c } = useLook(), t = useGrow(a, 1100);
  const bar = (name: string, color: string) => <View style={s.levelRow}><Txt role="metaStrong">{name}</Txt><View style={[s.levelBar, { backgroundColor: color, width: `${LEVEL * t}%` }]} /></View>;
  return (
    <View accessible accessibilityLabel={`${a} and ${b}. ${result}.`}>
      <View style={s.level}>{bar(a, c.mark)}{bar(b, c.markQuiet)}<View style={[s.levelLine, { backgroundColor: c.ink, opacity: Math.max(0, t * 4 - 3) }]} /></View>
      <Txt role="heading" style={s.result}>{result}</Txt>
      <Txt role="small" tone="soft">{`${weeks ? `Over ${weeks} weeks. ` : ''}Drawn alike to show the finding, not measured amounts.`}</Txt>
    </View>
  );
}
const LEVEL = 86;
/** What each group did, side by side. One trained on, one stopped for ten weeks, and they end at the same line. */
function BreakLine({ caption }: { caption: string }) {
  const { palette: c } = useLook(), t = useGrow('break', 1500), part = (from: number, to: number) => `${Math.min(1, Math.max(0, (t - from) / (to - from))) * 100}%` as const;
  return (
    <View accessible accessibilityLabel={`One group trained without stopping. One took a 10-week break. ${caption}.`}>
      <View style={s.level}>
        <View style={s.levelRow}><Txt role="metaStrong">Took 10 weeks off</Txt>
          <View style={s.breakRow}><View style={s.breakPart}><View style={[s.levelBar, { backgroundColor: c.mark, width: part(0, 0.33) }]} /></View><View style={[s.breakPart, s.breakOff, { borderColor: c.markQuiet, opacity: t > 0.33 ? 1 : 0 }]}><Txt role="small" tone="soft" center numberOfLines={1}>off</Txt></View><View style={s.breakPart}><View style={[s.levelBar, { backgroundColor: c.mark, width: part(0.6, 1) }]} /></View></View></View>
        <View style={s.levelRow}><Txt role="metaStrong">Never stopped</Txt><View style={s.breakRow}><View style={[s.levelBar, { backgroundColor: c.markQuiet, width: part(0, 1) }]} /></View></View>
        <View style={[s.levelLine, { backgroundColor: c.ink, opacity: Math.max(0, t * 4 - 3) }]} />
      </View>
      <Txt role="heading" style={s.result}>{caption}</Txt>
      <Txt role="small" tone="soft">Shows who trained when, not to scale.</Txt>
    </View>
  );
}

function Reps({ total, spare, caption }: { total: number; spare: number; caption: string }) {
  const { palette: c } = useLook(), t = useGrow('reps', 1300);
  return (
    <View accessible accessibilityLabel={caption}>
      <View style={s.reps}>{Array.from({ length: total }, (_, i) => { const open = i >= total - spare, on = t * total > i; return <View key={i} style={[s.rep, { borderColor: open ? c.markQuiet : c.mark, backgroundColor: !open && on ? c.mark : 'transparent' }]} />; })}</View>
      <Txt role="heading" style={s.result}>{caption}</Txt>
    </View>
  );
}

function WeekMarks({ days, caption }: { days: readonly number[]; caption: string }) {
  const { palette: c } = useLook(), t = useGrow('week', 900);
  return (
    <View accessible accessibilityLabel={caption}>
      <View style={s.week}>{['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => { const on = days.includes(i); return <View key={i} style={s.weekDay}><View style={[s.weekBar, { backgroundColor: c.ghost }]}>{on ? <View style={[s.weekFill, { backgroundColor: c.mark, height: `${t * 100}%` }]} /> : null}</View><Txt role="small" tone={on ? 'ink' : 'soft'}>{d}</Txt></View>; })}</View>
      <Txt role="heading" style={s.result}>{caption}</Txt>
    </View>
  );
}

export function ChartView({ chart, run }: { chart: Chart; run?: unknown }) {
  const { palette: c } = useLook();
  switch (chart.type) {
    case 'field': return <View accessible accessibilityLabel={`${chart.count} ${chart.noun}`}>{chart.edges ? <Stack room={SIZE.chart} bare /> : <Field count={chart.count} people={chart.people} height={chart.count > 200 ? SIZE.artSmall : SIZE.chart} run={run} />}<View style={s.count}><Txt role="figureSmall">{chart.count}</Txt><Txt role="body" tone="soft" style={s.countText}>{`${chart.noun}, one ${chart.people ? 'mark' : chart.edges ? 'edge' : 'page'} each`}</Txt></View></View>;
    case 'range': return <View><Txt role="figure">{`${chart.from}–${chart.to}${chart.unit}`}</Txt><Txt role="body" tone="soft" style={s.rangeCaption}>{chart.caption}</Txt><RangeBand from={chart.from} to={chart.to} max={chart.max} unit={chart.unit} ticks={chart.ticks} about={chart.about} run={run} /></View>;
    case 'share': return <View><ShareBars items={chart.items} run={run} /><Txt role="small" tone="soft" style={s.of}>{`Shown as a share of ${chart.of}.`}</Txt></View>;
    case 'level': return <Level a={chart.a} b={chart.b} result={chart.result} weeks={chart.weeks} />;
    case 'week': return <WeekMarks days={chart.days} caption={chart.caption} />;
    case 'break': return <BreakLine caption={chart.caption} />;
    case 'reps': return <Reps total={chart.total} spare={chart.spare} caption={chart.caption} />;
    case 'panel': return <View style={s.panel}>{chart.items.map((item) => <View key={item.name} style={s.check}><PageMark color={c.mark} size={S.s28} /><View style={s.flex}><Txt role="strong">{item.name}</Txt><Txt role="meta" tone="soft">{item.says}</Txt></View></View>)}</View>;
    case 'checks': return <View style={s.panel}><Txt role="metaStrong" tone="mark">Some of what the guidance looks at</Txt>{chart.items.map((item, i) => <View key={item} style={s.asked}><Txt role="figureSmall" style={s.askedNumber}>{i + 1}</Txt><Txt role="lead" style={s.flex}>{item}</Txt></View>)}<Txt role="heading" style={s.result}>{chart.result}</Txt></View>;
  }
}

const s = StyleSheet.create({
  flex: { flex: 1 }, tick: { position: 'absolute', width: S.s56, marginLeft: -S.s28 }, you: { marginTop: S.s4 }, past: { textAlign: 'right' },
  bars: { gap: S.s20 }, bar: { gap: S.s6 }, track: { height: SIZE.bar, borderRadius: R.full, overflow: 'hidden' }, fillBar: { height: '100%', borderRadius: R.full }, of: { marginTop: S.s12 },
  level: { gap: S.s16, paddingVertical: S.s4 }, levelRow: { gap: S.s6 }, levelBar: { height: S.s28, borderRadius: S.s8 }, levelLine: { position: 'absolute', left: LEVEL_AT, top: 0, bottom: 0, width: SIZE.marker, borderRadius: R.full },
  breakRow: { width: LEVEL_AT, flexDirection: 'row', gap: S.s4 }, breakPart: { flex: 1 }, breakOff: { height: S.s28, justifyContent: 'center', borderRadius: S.s8, borderWidth: SIZE.stroke, borderStyle: 'dashed' },
  result: { marginTop: S.s14, marginBottom: S.s4 }, count: { flexDirection: 'row', alignItems: 'baseline', gap: S.s10, marginTop: S.s12, flexWrap: 'wrap' }, countText: { flexShrink: 1 }, rangeCaption: { marginBottom: S.s8 },
  reps: { flexDirection: 'row', justifyContent: 'space-between' }, rep: { width: S.s24, height: S.s24, borderRadius: R.full, borderWidth: SIZE.stroke },
  week: { flexDirection: 'row', gap: S.s8 }, weekDay: { flex: 1, alignItems: 'center', gap: S.s6 }, weekBar: { alignSelf: 'stretch', height: SIZE.chartShort, borderRadius: S.s12, overflow: 'hidden', justifyContent: 'flex-end' }, weekFill: { borderRadius: S.s12 },
  panel: { gap: S.s16 }, check: { flexDirection: 'row', alignItems: 'center', gap: S.s14 }, asked: { flexDirection: 'row', alignItems: 'baseline', gap: S.s14 }, askedNumber: { minWidth: S.s24 },
});
