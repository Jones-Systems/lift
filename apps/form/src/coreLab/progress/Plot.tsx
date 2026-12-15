import { tokens as v3 } from '../../features/shared/editions.tokens';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';
import { Icon } from '../../features/shared/icons';
import type { Theme } from '../contract';
import { Type } from '../kit';
import { useStudioFontScale } from '../typeScale';
import { count, partial, shortDate, time, type Point } from './model';

const baseline = 150;
const extent = 96;
type Mark = { x: number; y: number; selected: boolean };
type ArtProps = { theme: Theme; width: number; marks: Mark[] };

function Sunlight({ theme, width, marks }: ArtProps) {
  const line = marks.map(({ x, y }, i) => `${i === 0 ? 'M' : 'L'}${x} ${y}`).join(' ');
  const first = marks[0], last = marks[marks.length - 1];
  return (
    <G>
      <Path d={`${line} L${last.x} ${baseline} H${first.x}Z`} fill="#D3EEEA" />
      <Path d={`M0 132 Q${width * 0.22} 88 ${width * 0.52} 122 T${width} 109 V150 H0Z`} fill="#FFDFAC" />
      <Path d={`M0 139 Q${width * 0.22} 110 ${width * 0.48} 138 Q${width * 0.62} 151 ${width} 125 V150 H0Z`} fill="#F7BE91" />
      <Path d={line} fill="none" stroke={theme.ink} strokeWidth={3.5} strokeLinejoin="round" />
      {marks.map(({ x, y, selected }) => (
        <G key={x}>
          <Path d={`M${x} ${y}V150`} stroke={theme.ink} strokeWidth={selected ? 2 : 1}
            strokeDasharray={selected ? undefined : '3 5'} opacity={selected ? 1 : 0.5} />
          {selected && <G transform={`translate(${x} ${y})`}>
            {Array.from({ length: 8 }, (_, i) => (
              <Path key={i} d="M0 -16V-20" transform={`rotate(${45 * i})`} stroke={theme.ink} strokeWidth={2.5} strokeLinecap="round" />
            ))}
          </G>}
          <Circle cx={x} cy={y} r={selected ? 12 : 6} fill={selected ? '#FFD266' : theme.card}
            stroke={theme.ink} strokeWidth={3} />
        </G>
      ))}
    </G>
  );
}

function Lanes({ theme, marks, width }: ArtProps) {
  const bar = Math.min(46, width / marks.length * 0.67);
  return (
    <G>
      {[0, 0.5, 1].map(value => (
        <Path key={value} d={`M0 ${baseline - extent * value}H${width}`} stroke={theme.line} strokeWidth={1.5} />
      ))}
      {marks.map(({ x, y, selected }) => (
        <G key={x} transform={`translate(${x - bar / 2} ${y})`}>
          <Rect width={bar} height={baseline - y} fill={selected ? theme.action : theme.ink} rx={3} />
          {baseline - y > 18 && <Path
            d={`M0 0 H${bar} V6 L0 17Z`} fill={selected ? '#FFCE56' : '#B5E4EB'} />}
          {selected && <Path d="M-7 -12H7L0 -4Z" fill={theme.action} transform={`translate(${bar / 2} 0)`} />}
        </G>
      ))}
    </G>
  );
}

function Garden({ theme, marks, width }: ArtProps) {
  return (
    <G>
      <Path d={`M0 144 Q${width * 0.18} 116 ${width * 0.38} 138 T${width} 131 V150H0Z`} fill="#D6E3C4" />
      {marks.map(({ x, y, selected }) => (
        <G key={x} transform={`translate(${x} ${y})`}>
          <Path d={`M0 0V${baseline - y}`} stroke={theme.ink} strokeWidth={selected ? 4 : 2.5} />
          {baseline - y > 37 && <Path d="M0 36Q-19 36 -21 17Q-3 16 0 36Z" fill={theme.action} />}
          {baseline - y > 62 && <Path d="M0 61Q2 36 22 40Q20 59 0 61Z" fill="#78A079" />}
          {selected && Array.from({ length: 7 }, (_, i) => (
            <Path key={i} d="M-4 0C-18 -17 11 -26 5 -2Z" transform={`rotate(${i * 360 / 7})`} fill="#EA8D55" />
          ))}
          <Circle r={selected ? 9 : 6} fill={selected ? '#FFDE73' : theme.card} stroke={theme.ink} strokeWidth={2.5} />
        </G>
      ))}
    </G>
  );
}

type PlotProps = {
  theme: Theme;
  points: Point[];
  selected: number;
  choose(index: number): void;
};

function pointLabel({ session, reps }: Point) {
  return `${shortDate(session.savedAt, true)}, ${time(session.savedAt)}, ${count(reps, 'rep')}${partial(session) ? ', partial workout' : ''}`;
}

function Values({ theme, points, selected, choose, start }: PlotProps & { start: number }) {
  const large = useStudioFontScale() > 1.3;
  return (
    <View>
      {points.map((point, i) => {
        const active = i === selected;
        const first = start + i === 0;
        return (
          <Pressable key={point.session.id} accessibilityRole="button" accessibilityState={{ selected: active }}
            {...(Platform.OS === 'web' && { 'aria-pressed': active })}
            accessibilityLabel={`${pointLabel(point)}${first ? ', first in this period' : ''}`} onPress={() => choose(i)}
            style={({ pressed }) => [s.valueRow, { borderColor: theme.line, backgroundColor: pressed || active ? theme.soft : undefined }]}>
            <View style={[s.valueColumns, large && s.fullRow]}>
              <Type theme={theme}>{shortDate(point.session.savedAt, true)}</Type>
              <Type theme={theme} color={theme.muted} role="caption">
                {time(point.session.savedAt)}{first ? ' · First in period' : ''}{partial(point.session) ? ' · Partial' : ''}
              </Type>
            </View>
            <Type theme={theme} role="strong">{count(point.reps, 'rep')}</Type>
            <View style={s.check}>{active && <Icon name="check" size={20} color={theme.action} />}</View>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Plot(props: PlotProps) {
  const { theme, points, selected, choose } = props;
  const fontScale = useStudioFontScale();
  const [width, setWidth] = useState(280);
  const [table, setTable] = useState(false);
  const large = fontScale > 1.3;
  const scale = Math.max(1, fontScale);
  const columnWidth = 44 * scale;
  const chartFits = scale <= 2 && width >= 2 * columnWidth;
  const labelOffset = 23 + 22 * scale;
  const headroom = Math.max(0, labelOffset - (baseline - extent));
  const capacity = Math.max(2, Math.min(8, Math.floor(width / columnWidth)));
  const limit = Math.ceil(points.length / Math.ceil(points.length / capacity));
  // Page from the most recent workout. A single scale applies across every page.
  const page = Math.floor((points.length - 1 - selected) / limit);
  const end = points.length - page * limit;
  const start = Math.max(0, end - limit);
  const visible = points.slice(start, end);
  const max = points.reduce((value, point) => Math.max(value, point.reps), 1);
  const marks = visible.map((point, i) => ({
    x: width * (i + 0.5) / visible.length,
    y: baseline - extent * point.reps / max,
    selected: selected === start + i,
  }));
  const Art = theme.id === 'dawn' ? Sunlight : theme.id === 'pace' ? Lanes : Garden;
  return (
    <View onLayout={e => setWidth(e.nativeEvent.layout.width || 280)}>
      <View style={[s.tools, large && s.stackedTools]}>
        <Type theme={theme} color={theme.muted} role="caption" style={s.flex}>Most reps in one set</Type>
        {chartFits && (
          <Pressable accessibilityRole="button" accessibilityLabel={table ? 'Show chart' : 'Show values'}
            onPress={() => setTable(!table)}
            style={({ pressed }) => [s.link, pressed && s.pressed]}>
            <Icon name={table ? 'chart-no-axes-combined' : 'list'} size={19} color={theme.action} />
            <Type theme={theme} color={theme.action} role="caption" style={{ fontFamily: theme.bold }}>{table ? 'Chart' : 'Values'}</Type>
          </Pressable>
        )}
      </View>
      {!chartFits || table ? (
        <Values theme={theme} start={start} points={visible} selected={selected - start} choose={i => choose(start + i)} />
      ) : (
        <View style={s.chart}>
          <View style={[StyleSheet.absoluteFill, { top: headroom }]} pointerEvents="none"
            accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <Svg width="100%" height={baseline + 22} viewBox={`0 0 ${width} ${baseline + 22}`} preserveAspectRatio="none">
              <Art width={width} marks={marks} theme={theme} />
            </Svg>
          </View>
          {visible.map((point, i) => {
            const mark = marks[i];
            return (
              <Pressable key={point.session.id} accessibilityRole="button" accessibilityLabel={pointLabel(point)}
                {...(Platform.OS === 'web' && { 'aria-pressed': mark.selected })}
                accessibilityState={{ selected: mark.selected }} onPress={() => choose(start + i)}
                style={({ pressed }) => [s.column, { paddingTop: headroom + baseline + 20 }, pressed && s.pressed]}>
                <Text style={[s.value, { top: headroom + mark.y - labelOffset, fontFamily: theme.bold, color: theme.ink }]}>
                  {point.reps}
                </Text>
                <Text style={[s.date, { fontFamily: theme.bold, color: mark.selected ? theme.action : theme.muted,
                  textDecorationLine: mark.selected ? 'underline' : 'none' }]}>
                  {shortDate(point.session.savedAt).replace(' ', '\n')}
                </Text>
              </Pressable>
            );
          })}
        </View>
      )}
      {points.length > limit && (
        <View style={s.tools}>
          <View style={s.slot}>
            {start > 0 && <Pressable accessibilityRole="button" accessibilityLabel="Older workouts"
              style={({ pressed }) => [s.pager, pressed && s.pressed]} onPress={() => choose(start - 1)}>
              <Icon name="chevron-left" color={theme.action} />
            </Pressable>}
          </View>
          <Type theme={theme} role="caption" color={theme.muted} style={s.pageLabel}>
            {start + 1}–{end} of {count(points.length, 'workout')}
          </Type>
          <View style={s.slot}>
            {end < points.length && <Pressable accessibilityRole="button" accessibilityLabel="Newer workouts"
              style={({ pressed }) => [s.pager, pressed && s.pressed]} onPress={() => choose(end)}>
              <Icon name="chevron-right" color={theme.action} />
            </Pressable>}
          </View>
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  tools: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: v3.space.s8, minHeight: v3.size.touchMinimum },
  stackedTools: { flexDirection: 'column', alignItems: 'flex-start', gap: v3.space.s4 },
  link: { minHeight: v3.size.touchMinimum, flexDirection: 'row', alignItems: 'center', gap: v3.space.s6 },
  flex: { flexShrink: 1 },
  pressed: { opacity: v3.alpha.a62 },
  chart: { flexDirection: 'row' },
  column: { flex: 1, alignItems: 'center' },
  value: { position: 'absolute', left: 0, right: 0, textAlign: 'center', fontSize: v3.typeSize.pt17, lineHeight: v3.leading.pt22, fontVariant: ['tabular-nums'] },
  date: { textAlign: 'center', fontSize: v3.typeSize.pt14, lineHeight: v3.leading.pt18, fontVariant: ['tabular-nums'] },
  slot: { width: v3.size.pt48 },
  pageLabel: { flexShrink: 1, textAlign: 'center' },
  pager: { width: v3.size.pt48, height: v3.size.pt48, alignItems: 'center', justifyContent: 'center' },
  valueRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', borderBottomWidth: v3.stroke.line, gap: v3.space.s8, minHeight: v3.size.pt60, padding: v3.space.s8 },
  valueColumns: { flexGrow: 1, flexShrink: 1, minWidth: `${v3.percent.p46}%` as const },
  fullRow: { width: '100%' },
  check: { width: v3.size.pt20 },
});
