// The pictures of the findings. Each one draws only what its source reports: a field of studies, a range, a share, two
// groups that ended level. Marks and their numbers arrive on one clock, and a calm version is simply there.
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';
import type { Chart } from './evidence';
import { R, S, SIZE } from './tokens';
import { PageMark, Txt, useGrow, useLook } from './ui';
import { Icon } from '../shared/icons';

const TAU = Math.PI * 2;
const dot = (x: number, y: number, r: number) => `M${(x - r).toFixed(2)} ${y.toFixed(2)}a${r.toFixed(2)} ${r.toFixed(2)} 0 1 0 ${(r * 2).toFixed(2)} 0a${r.toFixed(2)} ${r.toFixed(2)} 0 1 0 ${(-r * 2).toFixed(2)} 0`;
/** A fixed, repeatable scatter: the same study always starts from the same place. */
const noise = (n: number) => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };

/** One mark for every study or person counted. They start loose and settle into rows. */
export function Field({ count, height, run, tiers = 3 }: { count: number; height: number; run?: unknown; tiers?: number }) {
  const { palette: c, calm } = useLook(), [width, setWidth] = useState(0), t = useGrow(`${count}:${run}:${width > 0}`, 1500);
  const marks = useMemo(() => {
    if (!width) return [];
    const columns = Math.max(6, Math.round(Math.sqrt((count * width) / height))), rows = Math.ceil(count / columns), gx = width / columns, gy = height / rows;
    return Array.from({ length: count }, (_, i) => {
      const col = i % columns, row = Math.floor(i / columns), a = noise(i) * TAU, far = 24 + noise(i + 900) * 70;
      return { x: gx * (col + 0.5), y: gy * (row + 0.5), dx: Math.cos(a) * far, dy: Math.sin(a) * far, r: Math.min(gx, gy) * 0.27, late: noise(i + 333) * 0.35, tier: Math.floor(noise(i + 71) * tiers) };
    });
  }, [count, width, height, tiers]);
  const paths = Array.from({ length: tiers }, (_, tier) => marks.filter((m) => m.tier === tier).map((m) => {
    const p = calm ? 1 : Math.min(1, Math.max(0, (t - m.late) / (1 - m.late)));
    return dot(m.x + m.dx * (1 - p), m.y + m.dy * (1 - p), m.r * (0.4 + 0.6 * p));
  }).join(''));
  return (
    <View style={{ height }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {width ? <Svg width={width} height={height}>{paths.map((d, tier) => <Path key={tier} d={d} fill={c.mark} opacity={1 - tier * 0.24} />)}</Svg> : null}
    </View>
  );
}

/** A stretch of a scale. The band grows out from its middle, because the range is the finding, not one number in it. */
export function RangeBand({ from, to, max, unit, ticks, you, youLabel, about, run, height = SIZE.bandBar }: {
  from: number; to: number; max: number; unit: string; ticks: readonly number[]; you?: number; youLabel?: string; about?: { at: number; label: string }; run?: unknown; height?: number;
}) {
  const { palette: c, scale } = useLook(), [width, setWidth] = useState(0), t = useGrow(`${from}:${to}:${run}`, 1000), inset = S.s16, span = Math.max(0, width - inset * 2);
  const at = (v: number) => inset + (Math.min(v, max) / max) * span, mid = (from + to) / 2, a = mid + (from - mid) * t, b = mid + (to - mid) * t, label = 26 * Math.min(scale, 1.6);
  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={`From ${from} to ${to}${unit}${you !== undefined ? `. Yours: ${you}${unit}` : ''}`}>
      {width ? (
        <>
          <View style={{ height: height + S.s16 }}>
            <Svg width={width} height={height + S.s16}>
              <Rect x={inset} y={height / 2 + S.s8 - 3} width={span} height={6} rx={3} fill={c.ghost} />
              <Rect x={at(a)} y={S.s8} width={Math.max(2, at(b) - at(a))} height={height} rx={Math.min(height / 2, 12)} fill={c.mark} opacity={0.92} />
              {about ? <Line x1={at(about.at)} x2={at(about.at)} y1={S.s8} y2={height + S.s8} stroke={c.page} strokeWidth={2.5} opacity={t} /> : null}
              {you !== undefined ? <Circle cx={at(you)} cy={height / 2 + S.s8} r={13} fill={c.page} stroke={c.ink} strokeWidth={4} /> : null}
            </Svg>
          </View>
          <View style={{ height: label }}>
            {ticks.map((tick) => <View key={tick} style={[s.tick, { left: at(tick) }]}><Txt role="small" tone="soft" center>{tick}</Txt></View>)}
          </View>
          {about ? <View style={{ paddingLeft: Math.max(0, at(about.at) - S.s20) }}><Txt role="metaStrong">{about.label}</Txt></View> : null}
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

function Level({ a, b, result, weeks }: { a: string; b: string; result: string; weeks?: number }) {
  const { palette: c } = useLook(), t = useGrow(a, 1300), [w, setW] = useState(0);
  const lane = (y: number, color: string) => <Path d={`M8 ${y + 46}C${w * 0.35} ${y + 44} ${w * 0.6} ${y + 8} ${w - 14} ${y}`} stroke={color} strokeWidth={9} strokeLinecap="round" fill="none" strokeDasharray={[w * 1.2, w * 1.2]} strokeDashoffset={w * 1.2 * (1 - t)} />;
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} accessible accessibilityLabel={`${a} and ${b}. ${result}.`}>
      {w ? <Svg width={w} height={SIZE.level}>{lane(12, c.mark)}{lane(44, c.markQuiet)}</Svg> : <View style={s.levelGap} />}
      <View style={s.legend}><Key color={c.mark} text={a} /><Key color={c.markQuiet} text={b} /></View>
      <Txt role="heading" style={s.result}>{result}</Txt>
      <Txt role="small" tone="soft">{weeks ? `Over ${weeks} weeks. ` : ''}A sketch of the finding, not measured values.</Txt>
    </View>
  );
}
const Key = ({ color, text }: { color: string; text: string }) => <View style={s.key}><View style={[s.keyDot, { backgroundColor: color }]} /><Txt role="metaStrong">{text}</Txt></View>;

/** Two lines of training: one never stops, one pauses, and they finish level. */
function BreakLine({ caption }: { caption: string }) {
  const { palette: c } = useLook(), t = useGrow('break', 1600), [w, setW] = useState(0), end = w - 14, x = (v: number) => 10 + v * (end - 10);
  const seg = (d: string, color: string, from: number, to: number, width = 9) => { const p = Math.min(1, Math.max(0, (t - from) / (to - from))); return p > 0 ? <Path d={d} stroke={color} strokeWidth={width} strokeLinecap="round" fill="none" strokeDasharray={[w * 1.3, w * 1.3]} strokeDashoffset={w * 1.3 * (1 - p)} /> : null; };
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} accessible accessibilityLabel={`One group trained without stopping. One took a 10-week break. ${caption}.`}>
      {w ? (
        <Svg width={w} height={SIZE.pause}>
          {seg(`M${x(0)} 118C${x(0.3)} 92 ${x(0.6)} 44 ${x(1)} 26`, c.markQuiet, 0, 1)}
          {seg(`M${x(0)} 136C${x(0.12)} 126 ${x(0.22)} 108 ${x(0.33)} 98`, c.mark, 0, 0.35)}
          {t > 0.35 ? <Path d={`M${x(0.37)} 98C${x(0.45)} 104 ${x(0.55)} 112 ${x(0.63)} 114`} stroke={c.mark} strokeWidth={5} strokeLinecap="round" fill="none" strokeDasharray={[1, 11]} /> : null}
          {seg(`M${x(0.67)} 114C${x(0.75)} 92 ${x(0.86)} 54 ${x(1)} 40`, c.mark, 0.62, 1)}
        </Svg>
      ) : <View style={s.breakGap} />}
      <View style={s.legend}><Key color={c.mark} text="Took 10 weeks off" /><Key color={c.markQuiet} text="Never stopped" /></View>
      <Txt role="heading" style={s.result}>{caption}</Txt>
      <Txt role="small" tone="soft">A sketch of the finding, not measured values.</Txt>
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
    case 'field': return <View accessible accessibilityLabel={`${chart.count} ${chart.noun}`}><Field count={chart.count} height={chart.count > 200 ? SIZE.artSmall : SIZE.chart} run={run} /><View style={s.count}><Txt role="figureSmall">{chart.count}</Txt><Txt role="body" tone="soft" style={s.countText}>{`${chart.noun}, one mark each`}</Txt></View></View>;
    case 'range': return <View><Txt role="figure">{`${chart.from}–${chart.to}${chart.unit}`}</Txt><Txt role="body" tone="soft" style={s.rangeCaption}>{chart.caption}</Txt><RangeBand from={chart.from} to={chart.to} max={chart.max} unit={chart.unit} ticks={chart.ticks} about={chart.about} run={run} /></View>;
    case 'share': return <View><ShareBars items={chart.items} run={run} /><Txt role="small" tone="soft" style={s.of}>{`Shown as a share of ${chart.of}.`}</Txt></View>;
    case 'level': return <Level a={chart.a} b={chart.b} result={chart.result} weeks={chart.weeks} />;
    case 'week': return <WeekMarks days={chart.days} caption={chart.caption} />;
    case 'break': return <BreakLine caption={chart.caption} />;
    case 'reps': return <Reps total={chart.total} spare={chart.spare} caption={chart.caption} />;
    case 'panel': return <View style={s.panel}>{chart.items.map((item) => <View key={item.name} style={s.check}><PageMark color={c.mark} size={S.s28} /><View style={s.flex}><Txt role="strong">{item.name}</Txt><Txt role="meta" tone="soft">{item.says}</Txt></View></View>)}</View>;
    case 'checks': return <View style={s.panel}>{chart.items.map((item) => <View key={item} style={s.check}><View style={[s.checkDot, { backgroundColor: c.mark }]}><Icon name="check" size="inline" color={c.page} /></View><Txt role="strong" style={s.flex}>{item}</Txt></View>)}<Txt role="heading" style={s.result}>{chart.result}</Txt></View>;
  }
}

const s = StyleSheet.create({
  flex: { flex: 1 }, tick: { position: 'absolute', width: S.s56, marginLeft: -S.s28 }, you: { marginTop: S.s4 },
  bars: { gap: S.s20 }, bar: { gap: S.s6 }, track: { height: SIZE.bar, borderRadius: R.full, overflow: 'hidden' }, fillBar: { height: '100%', borderRadius: R.full }, of: { marginTop: S.s12 },
  levelGap: { height: SIZE.level }, breakGap: { height: SIZE.pause }, legend: { flexDirection: 'row', flexWrap: 'wrap', gap: S.s16, rowGap: S.s4 }, key: { flexDirection: 'row', alignItems: 'center', gap: S.s8 }, keyDot: { width: SIZE.mark, height: SIZE.mark, borderRadius: R.full },
  result: { marginTop: S.s14, marginBottom: S.s4 }, count: { flexDirection: 'row', alignItems: 'baseline', gap: S.s10, marginTop: S.s12, flexWrap: 'wrap' }, countText: { flexShrink: 1 }, rangeCaption: { marginBottom: S.s8 },
  reps: { flexDirection: 'row', justifyContent: 'space-between' }, rep: { width: S.s24, height: S.s24, borderRadius: R.full, borderWidth: SIZE.stroke },
  week: { flexDirection: 'row', gap: S.s8 }, weekDay: { flex: 1, alignItems: 'center', gap: S.s6 }, weekBar: { alignSelf: 'stretch', height: SIZE.chartShort, borderRadius: S.s12, overflow: 'hidden', justifyContent: 'flex-end' }, weekFill: { borderRadius: S.s12 },
  panel: { gap: S.s16 }, check: { flexDirection: 'row', alignItems: 'center', gap: S.s14 }, checkDot: { width: S.s32, height: S.s32, borderRadius: R.full, alignItems: 'center', justifyContent: 'center' },
});
