// The lines and points on someone's own body. The center line stands through the middle of the foot, once for each rep, and is never judged.
// While the film holds at a moment, each part takes the color of its answer and the numbers sit beside the joint they are about.
import type { ReactNode } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';
import { Txt } from '../../kit';
import { makeStyles, space, useLook } from '../../look';
import { bodyAt, centerAt, type Look, type Moment, type Reading, type Sees, type Spot } from './judge';
import { Mark } from './Mark';
import { clip, looks, onFilm, sizes } from './tokens';

/** How a film that was not fully in view is shown: closer, so the feet are out of the picture. */
export const zoomOf: Record<Sees, number> = { all: 1, some: 1.24, none: 1.9 };
/** The picture and everything drawn on it, in the clip's own shape. */
export function FilmBox({ width, sees, children }: { width: number; sees: Sees; children: ReactNode }) {
  const styles = useStyles(), zoom = zoomOf[sees];
  return <View style={[styles.box, { width, height: width / sizes.ratio }]}><View style={{ width: width * zoom, height: (width * zoom) / sizes.ratio, marginLeft: (width * (1 - zoom)) / 2 }}>{children}</View></View>;
}
export function Lines({ frame, held, sees, width }: { frame: number; /** The moment being shown, with its answers. */ held: Moment | null; sees: Sees; /** Of the picture. */ width: number }) {
  const styles = useStyles(), { scale } = useLook(), b = bodyAt(frame), zoom = zoomOf[sees], by = (width * zoom) / clip.width, legs = sees === 'all', of = (id: Reading['id']) => held?.readings.find((r) => r.id === id);
  const center = centerAt(frame), off = (r?: Reading) => (r && (r.look === 'bit' || r.look === 'far') ? r : undefined), color = (r?: Reading) => (r?.look === 'good' ? looks.good.fill : off(r) ? looks[r!.look].fill : onFilm.line), depth = of('depth'), lean = of('lean'), down = of('down'), knee = of('knee'), hip = of('hip'), hips = of('hips');
  const bones: [Spot, Spot, string][] = [[b.shoulder, b.hip, color(lean ?? hips)], [b.hip, b.knee, color(depth)], ...(legs ? [[b.knee, b.ankle, onFilm.line] as [Spot, Spot, string]] : [])], joints = [b.shoulder, b.hip, b.knee, ...(legs ? [b.ankle] : [])];
  // What is off sits beside the part it is about. The two plain angles sit beside their joints.
  const mid: Spot = [(b.hip[0] + b.knee[0]) / 2, (b.hip[1] + b.knee[1]) / 2], tags: [Spot, Reading, number, number][] = scale > 1.6 ? [] : ([knee && legs && [b.knee, knee, -sizes.side - space.s8, -space.s12], hip && [b.hip, hip, space.s12, -space.s12], off(depth) && [mid, depth, -sizes.chip / 2, space.s12], off(lean) && [b.shoulder, lean, -sizes.side - space.s12, -space.s32], off(down) && [b.hip, down, space.s12, -space.s12]] as (false | undefined | [Spot, Reading, number, number])[]).filter((x): x is [Spot, Reading, number, number] => !!x);
  return <View pointerEvents="none" aria-hidden style={styles.fill}>
    <Svg width="100%" height="100%" viewBox={`0 0 ${clip.width} ${clip.height}`}>
      {legs ? <Line x1={center} x2={center} y1={clip.height * 0.06} y2={clip.height * 0.985} stroke={onFilm.edge} strokeWidth={clip.center * 2} strokeDasharray={clip.dash} strokeLinecap="round" /> : null}
      {legs ? <Line x1={center} x2={center} y1={clip.height * 0.06} y2={clip.height * 0.985} stroke={onFilm.center} strokeWidth={clip.center} strokeDasharray={clip.dash} strokeLinecap="round" /> : null}
      {depth ? <Line x1={b.knee[0] - 50} x2={b.hip[0] + 110} y1={b.knee[1]} y2={b.knee[1]} stroke={onFilm.line} strokeWidth={clip.center} strokeDasharray={clip.level} /> : null}
      {bones.map(([p, q], i) => <Line key={`e${i}`} x1={p[0]} y1={p[1]} x2={q[0]} y2={q[1]} stroke={onFilm.edge} strokeWidth={clip.edge} strokeLinecap="round" />)}
      {bones.map(([p, q, c], i) => <Line key={i} x1={p[0]} y1={p[1]} x2={q[0]} y2={q[1]} stroke={c} strokeWidth={clip.line} strokeLinecap="round" />)}
      {joints.map((p, i) => <Circle key={i} cx={p[0]} cy={p[1]} r={clip.joint} fill={looks.good.fill} stroke={onFilm.line} strokeWidth={clip.ring} />)}
      {depth?.way === 'up' ? <Arrow x={Math.min(clip.width - 48, b.hip[0] + 76)} y={b.hip[1] + 44} /> : null}
    </Svg>
    {tags.map(([at, r, dx, dy]) => <View key={r.id} style={[styles.tag, { left: Math.max(space.s4, Math.min(width - sizes.chip - space.s4, at[0] * by + dx)), top: at[1] * by + dy, backgroundColor: looks[r.look as Look].fill }]}><Txt role="caption" digits numberOfLines={1} maxFontSizeMultiplier={1.2} style={{ color: looks[r.look].on }}>{r.value}</Txt></View>)}
  </View>;
}
/** Which way to go from here. */
const Arrow = ({ x, y }: { x: number; y: number }) => { const d = `M${x} ${y} v70 m-22 -24 l22 24 l22 -24`; return <><Path d={d} stroke={onFilm.edge} strokeWidth={clip.edge} fill="none" strokeLinecap="round" strokeLinejoin="round" /><Path d={d} stroke={onFilm.line} strokeWidth={clip.arrow} fill="none" strokeLinecap="round" strokeLinejoin="round" /></>; };
/** One answer: what was measured, the number, and whether it is good and which way it is off. */
export function Answer({ r, wide }: { r: Reading; /** On one line, when it has the whole width. */ wide?: boolean }) {
  const styles = useStyles(), tone = looks[r.look];
  return <View accessible accessibilityLabel={`${r.name}, ${r.spoken}. ${r.words}`} testID={`reading-${r.id}`} style={[styles.answer, wide && styles.answerWide, { backgroundColor: tone.soft }]}>
    <View style={wide ? styles.half : undefined}><View style={styles.name}><Txt role="caption" style={styles.grow}>{r.name}</Txt>{wide ? null : <Mark small look={r.look} way={r.way} />}</View><Txt role={wide || r.look === 'close' ? 'button' : 'sectionTitle'} digits>{r.value}</Txt></View>
    <View style={styles.verdict}>{wide ? <Mark small look={r.look} way={r.way} /> : null}<Txt role="meta" style={[styles.shrink, { color: tone.ink }]}>{r.words}</Txt></View></View>;
}
/** Numbers that are shown and never judged, side by side and without a color. */
export function PlainAnswers({ list }: { list: readonly Reading[] }) {
  const styles = useStyles(); if (!list.length) return null;
  return <View style={styles.plain}>{list.map((r) => <View key={r.id} accessible accessibilityLabel={`${r.name}, ${r.spoken}`} testID={`reading-${r.id}`} style={styles.plainOne}><Txt role="caption" tone="soft">{r.name}</Txt><Txt role="button" digits>{r.value}</Txt></View>)}</View>;
}
const useStyles = makeStyles(({ short }) => ({
  box: { borderRadius: sizes.filmRadius, overflow: 'hidden' }, fill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }, grow: { flex: 1, minWidth: 0 }, shrink: { flexShrink: 1 },
  tag: { position: 'absolute', ...sizes.tag, paddingHorizontal: space.s8, justifyContent: 'center' },
  answer: { borderRadius: sizes.filmRadius - space.s4, paddingHorizontal: space.s12, paddingVertical: short ? space.s4 : space.s8, gap: short ? 0 : space.s2 }, answerWide: { flexDirection: 'row', flexWrap: 'wrap' as const, alignItems: 'center', columnGap: space.s12 }, half: { flexGrow: 1, flexShrink: 1, minWidth: '45%' as const }, name: { flexDirection: 'row', alignItems: 'center', gap: space.s4 }, plain: { flexDirection: 'row', flexWrap: 'wrap' as const, columnGap: space.s8, rowGap: space.s4 }, plainOne: { flexGrow: 1 }, verdict: { flexDirection: 'row', alignItems: 'center', gap: space.s8 },
}));
