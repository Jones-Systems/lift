// The pieces themselves, as the real app shows them. Every version, preview and past arrangement draws from here.
import { useState, type ReactNode } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { Icon } from '../../shared/icons';
import { pieces, type Chart, type PieceId } from './data';
import { Slide, st, T, useKit } from './kit';
import { rows, type Arrangement, type Placed, type ScreenId, type Size } from './model';
import type { Skin } from './skin';
import { fades, gaps, radii, sizes, strokes } from './tokens';

const person = require('./assets/back-squat.webp');
export const pieceKey = (screen: ScreenId, id: PieceId) => `cbk-${screen}-${id}`;

/** One hue. The first and last points carry the words, and the piece's own number says the rest. */
function Plot({ chart, width, height, labels }: { chart: Chart; width: number; height: number; labels?: boolean }) {
  const { skin, scale } = useKit(), v = chart.values, lo = chart.kind === 'bars' ? 0 : Math.min(...v) - (Math.max(...v) - Math.min(...v)) * 0.25, hi = Math.max(...v), y = (n: number) => 6 + (height - 12) * (1 - (n - lo) / (hi - lo || 1)), stepX = (width - 12) / (v.length - 1), x = (i: number) => 6 + i * stepX;
  const bar = Math.min(18, (width / v.length) * 0.62), slot = width / v.length;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={`${chart.from} to ${chart.to}: ${v.join(', ')}`}>
      <Svg width={width} height={height}>
        {chart.kind === 'line' ? <><Path d={v.map((n, i) => `${i ? 'L' : 'M'}${x(i)} ${y(n)}`).join('')} fill="none" stroke={skin.accent} strokeWidth={2.25} strokeLinejoin="round" strokeLinecap="round" /><Circle cx={x(v.length - 1)} cy={y(v[v.length - 1])} r={5.5} fill={skin.accent} stroke={skin.bg} strokeWidth={2} /></>
          : v.map((n, i) => <Rect key={i} x={i * slot + (slot - bar) / 2} y={y(n)} width={bar} height={Math.max(3, height - y(n))} rx={Math.min(5, bar / 2)} fill={skin.accent} opacity={i === v.length - 1 ? 1 : 0.38} />)}
      </Svg>
      {labels ? <View style={[s.ends, { width }]}><T s={16} c="soft" most={scale > 1.3 ? 1.2 : 9}>{chart.from}</T><T s={16} c="soft" most={scale > 1.3 ? 1.2 : 9}>{chart.to}</T></View> : null}
    </View>
  );
}

const DAYS = [['Mon', 28], ['Tue', 29], ['Wed', 30], ['Thu', 31], ['Fri', 1], ['Sat', 2], ['Sun', 3]] as const;
function Week({ width }: { width: number }) {
  const { skin, empty, roomy, style } = useKit(), size = Math.min(roomy ? 46 : style === 'clinical' ? 34 : 38, (width - 12) / 7);
  return (
    <View style={s.week} accessible accessibilityLabel={empty ? 'This week: nothing planned yet' : 'This week: Monday done, today planned, Friday planned'}>
      {DAYS.map(([day, date], i) => { const done = !empty && i === 0, today = i === 1, plan = !empty && i === 4; return (
        <View key={day} style={s.day}>
          <T k={today ? 'strong' : 'text'} s={16} c={today ? 'ink' : 'soft'} most={1.25}>{roomy ? day.slice(0, 1) : day}</T>
          <View style={[s.date, { width: size, height: size, borderRadius: size / 2, backgroundColor: done ? skin.accent : today ? skin.mark : plan ? skin.tint : 'transparent', borderWidth: today ? 2 : 0, borderColor: skin.accent }]}>
            {done ? <Icon name="check" size={18} color={skin.onAccent} /> : <T k={today || plan ? 'strong' : 'text'} s={16} c={today || plan ? 'ink' : 'soft'} most={1.25}>{String(date)}</T>}
          </View>
        </View>
      ); })}
    </View>
  );
}
function More({ rows }: { rows: readonly (readonly [string, string])[] }) {
  return <View style={s.more}>{rows.map(([a, b]) => <View key={a} style={s.moreRow}><T k="strong" s={16} style={st.fill}>{a}</T><T s={16} c="soft" style={st.shrink}>{b}</T></View>)}</View>;
}

/* ---------------- today's workout ---------------- */

/** How far the calm tone reaches up behind the top of the phone when the workout leads the page. */
function Workout({ size, first, width }: { size: Size; first: boolean; width: number }) {
  const kit = useKit(), { skin, style, gutter, short, empty, roomy } = kit, p = pieces.workout, title = empty ? 'Your first workout' : p.words ?? '', line = empty ? '4 movements, about 20 minutes' : p.line;
  if (size === 's') return <View style={s.pad}><T k="strong" s={19}>{title}</T><T s={16} c="soft">{line}</T></View>;
  if (size === 'm') return (
    <View style={[s.workoutM, { backgroundColor: skin.calm, borderRadius: kit.radius }]}>
      <View style={[st.fill, s.pad]}><T k="title" s={22}>{title}</T><T s={16} c="soft" style={s.top4}>{line}</T></View>
      {roomy ? null : <View style={[s.crop, { width: sizes.s124, height: sizes.s96 }]}><Image source={person} style={{ position: 'absolute', width: sizes.s190, height: sizes.s151, left: -sizes.s36, top: -sizes.s50 }} accessible={false} /></View>}
    </View>
  );
  const bleed = { marginHorizontal: -gutter, paddingHorizontal: gutter, backgroundColor: skin.calm } as const, edge = first ? { borderBottomLeftRadius: radii.s34, borderBottomRightRadius: radii.s34 } : { borderRadius: radii.s34 };
  if (style === 'clinical') return (
    <View style={[bleed, edge, s.heroC]}>
      <View style={st.fill}>
        <T k="title" s={23}>{title}</T>
        <View style={s.stats}>{([[empty ? '20' : '40', 'minutes'], [empty ? '4' : '6', 'movements']] as const).map(([n, u]) => <View key={u}><T k="num" s={32}>{n}</T><T s={16} c="soft">{u}</T></View>)}</View>
      </View>
      {roomy ? null : <View style={[s.crop, { width: sizes.s158, height: sizes.s128 }]}><Image source={person} style={{ position: 'absolute', width: sizes.s244, height: sizes.s194, left: -sizes.s44, top: -sizes.s66 }} accessibilityLabel="Back squat, the first movement" /></View>}
    </View>
  );
  if (style === 'refined') return (
    <View style={[bleed, edge, s.heroR, !first && s.heroRlow]}>
      <T k="title" s={34}>{title}</T>
      <View style={s.heroRow}><T s={18} c="soft" style={[st.fill, s.heroLine]}>{empty ? '4 movements, about 20 minutes.' : 'Six movements, about 40 minutes.'}</T>{roomy ? null : <View style={[s.crop, { width: sizes.s176, height: short ? 104 : 124 }]}><Image source={person} style={{ position: 'absolute', width: sizes.s236, height: sizes.s188, left: -sizes.s36, top: short ? -70 : -60 }} accessibilityLabel="Back squat, the first movement" /></View>}</View>
    </View>
  );
  const w = Math.min(width + gutter * 2, 420) * (short ? 0.68 : 0.82), h = w * 0.796;
  return (
    <View>
      <View style={[bleed, edge, s.heroS, { height: short ? 118 : 172 }]}><Image source={person} style={{ width: w, height: h, marginBottom: -h * 0.03 }} accessibilityLabel="Back squat, the first movement" /></View>
      <View style={s.heroWords}><T k="title" s={26}>{title}</T><T s={16} c="soft">{line}</T></View>
    </View>
  );
}

/* ---------------- every other piece ---------------- */

const fillOf = (id: PieceId, style: string): keyof Skin | null => {
  if (style === 'refined') return id === 'coach' || id === 'goal' || id === 'notes' ? 'sand' : null;
  if (style === 'clinical') return id === 'week' || id === 'history' || id === 'squat' ? null : id === 'coach' || id === 'goal' || id === 'notes' ? 'sand' : id === 'walking' || id === 'last' || id === 'balance' ? 'panel' : 'tint';
  return id === 'shoulder' || id === 'count' || id === 'goal' ? 'tint' : id === 'coach' || id === 'balance' || id === 'notes' || id === 'next' ? 'sand' : null;
};

function Body({ id, size, width, open, lone }: { id: PieceId; size: Size; width: number; open: boolean; /** Small, with the row to itself. */ lone: boolean }) {
  const { style, empty, roomy, scale } = useKit(), p = pieces[id], large = size === 'l' || open;
  if (id === 'week') return <View style={s.gap10}><T k={style === 'refined' ? 'num' : 'strong'} s={style === 'refined' ? 22 : 17}>{empty ? 'This week' : style === 'refined' ? p.sentence : `This week: ${p.value} done`}</T>{size === 's' ? null : <Week width={width} />}{large && p.more && !empty ? <More rows={p.more} /> : null}</View>;
  if (empty) return <View style={s.gap4}><T k="strong" s={17}>{p.name}</T><T s={16} c="soft">{p.empty}</T></View>;
  if (style === 'refined') return (
    <View style={s.gap6}>
      {size === 's' ? <T k="num" s={20}>{p.sentence}</T> : <>{p.words ? <T s={16} c="soft">{p.name}</T> : null}<T k="num" s={large ? 28 : 24}>{p.words ?? p.sentence}</T></>}
      {size !== 's' && p.chart && large ? <Plot chart={p.chart} width={width} height={92} labels /> : null}
      {large ? <>{p.more ? <More rows={p.more} /> : null}<T s={17} c="soft">{p.line}</T></> : null}
    </View>
  );
  const number = p.value ? <View><T k="num" s={large ? 38 : size === 's' ? 27 : 30}>{p.value}</T><T s={16} c="soft">{p.unit}</T></View> : null;
  if (p.words && id !== 'history') return <View style={s.gap4}><T s={16} c="soft">{p.name}</T><T k="strong" s={size === 's' ? 17 : 19}>{p.words}</T>{large ? <T s={16} c="soft" style={s.top4}>{p.line}</T> : null}</View>;
  if (id === 'history') return size === 's' ? <View style={s.gap4}><T k="strong" s={16}>{p.name}</T>{number}</View> : <View style={s.gap4}><T k="strong" s={17}>{p.name}</T><More rows={size === 'm' && !open ? (p.more ?? []).slice(0, 2) : p.more ?? []} /></View>;
  if (size === 's' && lone && !open && p.value) return <View style={s.gap4}><T k="strong" s={16}>{p.name}</T><View style={[st.row, st.wrap, s.lone]}><T k="num" s={27}>{p.value}</T><T s={16} c="soft">{p.unit}</T></View></View>;
  if (size === 's') return <View style={s.gap4}><T k="strong" s={16}>{p.name}</T>{number}{open ? <T s={16} c="soft">{p.line}</T> : null}</View>;
  const side = Math.min(style === 'clinical' ? 168 : 136, width * 0.42);
  return (
    <View style={s.gap6}>
      <T k="strong" s={17}>{p.name}</T>
      <View style={[st.row, s.between, roomy && st.stack, roomy && s.start]}>
        <View style={st.shrink}>{number}</View>
        {p.chart && !large ? <Plot chart={p.chart} width={roomy ? Math.min(width, 220) : side} height={54} /> : null}
      </View>
      {p.chart && large ? <Plot chart={p.chart} width={width} height={style === 'clinical' ? 118 : 104} labels /> : null}
      {large ? <>{p.more ? <More rows={p.more} /> : null}<T s={16} c="soft">{p.line}</T></> : scale < 1.3 && !p.chart ? <T s={16} c="soft">{p.line}</T> : null}
    </View>
  );
}

/** One piece in its own quiet ground. */
export function PieceView({ screen, placed, first, width, open = false, lone = false }: { screen: ScreenId; placed: Placed; first: boolean; width: number; open?: boolean; lone?: boolean }) {
  const { style, skin, radius } = useKit(), { id, size } = placed;
  if (id === 'workout') return <Workout size={size} first={first} width={width} />;
  const fill = fillOf(id, style), inset = fill ? (style === 'refined' ? 20 : 16) : 0;
  return <View style={[{ backgroundColor: fill ? skin[fill] : 'transparent', borderRadius: radius, paddingHorizontal: inset, paddingVertical: fill ? 14 : 6 }, screen === 'progress' && first && s.lead]}><Body id={id} size={size} width={width - inset * 2} open={open} lone={lone} /></View>;
}

/** The arranged pieces of one screen. `under` puts words below a piece, `inserts` puts lines between them. */
export function Pieces({ screen, arr, onPiece, under, still, marked, ring, inserts = [], below }: {
  screen: ScreenId; arr: Arrangement; /** Without it, a tap opens the piece's detail in place. */ onPiece?: (id: PieceId) => void;
  under?: (placed: Placed, index: number) => ReactNode; /** A preview that can't be pressed. */ still?: boolean; /** Can still be scrolled to, although it can't be pressed. */ marked?: boolean;
  /** Ringed, so the eye finds it. */ ring?: readonly PieceId[]; /** Full-width rows, each before the piece at its `at`. */ inserts?: readonly { at: number; key: string; node: ReactNode }[]; /** Something stands above the page, so the workout's tone is rounded all round. */ below?: boolean;
}) {
  const { width, gutter, gap, roomy, style, skin, radius } = useKit(), [open, setOpen] = useState<PieceId | null>(null), full = Math.floor(width - gutter * 2), half = Math.floor((full - gap) / 2);
  const whole = (x: Placed) => x.size !== 's' || roomy || style === 'refined' || x.id === 'workout' || x.id === 'week', groups = rows(arr[screen], whole), list = arr[screen];
  const line = (x: { key: string; node: ReactNode }) => <View key={`line-${x.key}`} nativeID={still && !marked ? undefined : `cbk-line-${x.key}`} style={{ width: full }}>{x.node}</View>;
  const piece = (placed: Placed, i: number, pair: boolean) => {
    const { id } = placed, view = <PieceView screen={screen} placed={placed} first={i === 0 && !below} width={pair ? half : full} open={!onPiece && open === id} lone={!pair} />, ringed = ring?.includes(id);
    const body = still ? view : <Pressable accessibilityRole="button" accessibilityLabel={`${pieces[id].name}. ${pieces[id].sentence}`} onPress={() => (onPiece ? onPiece(id) : setOpen(open === id ? null : id))} style={({ pressed }) => [s.press, pressed && s.pressed, pressed && { backgroundColor: skin.tint, borderRadius: radius }]}>{view}</Pressable>;
    return <Slide key={id} id={still && !marked ? undefined : pieceKey(screen, id)} style={{ width: pair ? half : full }}><View style={ringed ? [s.ring, !pair && s.wide, { borderColor: skin.accent, borderRadius: radius + 6 }] : null}>{body}</View>{pair ? null : under?.(placed, i)}</Slide>;
  };
  return (
    <View style={[s.pieces, { paddingHorizontal: gutter, columnGap: gap, rowGap: gap }]}>
      {/* One flat list, so a piece keeps its place on screen to slide from when its neighbours change. */}
      {groups.flatMap((group) => { const i = list.indexOf(group[0]), pair = group.length === 2; return [
        ...inserts.filter((x) => x.at === i || (pair && x.at === i + 1)).map(line), ...group.map((x, j) => piece(x, i + j, pair)),
        // Words about one of a pair take the whole row below both, so they never squeeze into half of it.
        ...(pair && under ? group.map((x, j) => { const node = under(x, i + j); return node ? <View key={`${x.id}-under`} style={{ width: full, marginTop: -gap }}>{node}</View> : null; }) : []),
      ]; })}
      {inserts.filter((x) => x.at >= list.length).map(line)}
    </View>
  );
}

const s = StyleSheet.create({
  pieces: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start' }, pad: { paddingVertical: gaps.s8 }, lead: { paddingTop: gaps.s8 },
  ends: { flexDirection: 'row', justifyContent: 'space-between', marginTop: gaps.s4 }, week: { flexDirection: 'row', justifyContent: 'space-between' }, day: { alignItems: 'center', gap: gaps.s5, flex: 1 }, date: { alignItems: 'center', justifyContent: 'center' },
  more: { gap: gaps.s9, marginTop: gaps.s6 }, moreRow: { flexDirection: 'row', flexWrap: 'wrap', columnGap: gaps.s12 }, gap4: { gap: gaps.s4 }, gap6: { gap: gaps.s6 }, gap10: { gap: gaps.s10 }, top4: { marginTop: gaps.s4 }, top8: { marginTop: gaps.s8 }, between: { justifyContent: 'space-between', gap: gaps.s12 }, start: { alignItems: 'flex-start' },
  workoutM: { flexDirection: 'row', alignItems: 'center', gap: gaps.s8, paddingLeft: gaps.s18, paddingVertical: gaps.s8, overflow: 'hidden' }, crop: { overflow: 'hidden' },
  heroS: { alignItems: 'center', justifyContent: 'flex-end', overflow: 'hidden' }, heroWords: { paddingTop: gaps.s14, gap: gaps.s4 }, heroR: { paddingTop: gaps.s10, paddingBottom: gaps.s6 }, heroRlow: { paddingTop: gaps.s22 }, heroRow: { flexDirection: 'row', alignItems: 'flex-end', gap: gaps.s8 }, heroLine: { paddingBottom: gaps.s20, paddingTop: gaps.s8 }, heroC: { flexDirection: 'row', alignItems: 'flex-end', gap: gaps.s6, paddingTop: gaps.s6, paddingBottom: gaps.s16 }, stats: { flexDirection: 'row', gap: gaps.s22, marginTop: gaps.s12 },
  ring: { borderWidth: strokes.line, margin: -gaps.s7, padding: gaps.s5 }, wide: { marginHorizontal: -gaps.s12, paddingHorizontal: gaps.s10 }, press: { minHeight: sizes.s46, justifyContent: 'center' }, pressed: { opacity: fades.p75 }, lone: { alignItems: 'baseline', columnGap: gaps.s8 }, mark: { width: sizes.s30, height: sizes.s30, borderRadius: radii.s15, alignItems: 'center', justifyContent: 'center' },
});
