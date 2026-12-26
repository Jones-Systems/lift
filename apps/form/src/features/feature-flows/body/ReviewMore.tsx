// Below the first screen, for anyone who wants more: the whole set drawn as one scene, the full sentences for the rep on
// the stage, and a plain account of what a side view can and cannot tell. Detail opens on a tap and nothing is a card.
import { useId, useMemo, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, ClipPath, Defs, G, Line, Path, Rect } from 'react-native-svg';
import { Icon } from '../../shared/icons';
import { haptic } from '../../shared/motion';
import { typeStyles } from '../../../variants/a/theme';
import { T, useFlowEnv, useGlyph } from '../kit';
import { Land, Thread, threadLength, threadPath, usePen, type Pt } from './motion';
import { review } from './review.tokens';
import {
  CM_PER_UNIT, DEPTH_WORDS, frameAt, openingProgress, partStart, repReadout, repSeconds, steadiestRep, type Lens, type RepReview,
} from './reviewModel';

const W = review.waves;
const M = review.more;
const oneDecimal = (value: number) => value.toFixed(1);
const hidden = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const };

/** A line that opens to show more. The words under it arrive whole; nothing below is held back while it opens. */
export function Opens({ title, open, onToggle, testID, children }: { title: string; open: boolean; onToggle: () => void; testID: string; children: ReactNode }) {
  const glyph = useGlyph('inline');
  return (
    <View>
      <Pressable testID={testID} accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityLabel={title}
        onPress={() => { haptic('selection'); onToggle(); }} style={({ pressed }) => [s.head, pressed && s.headPressed]}>
        <T role="bodyStrong" style={s.flex}>{title}</T>
        <Land playKey={open ? 'open' : 'closed'} style={s.chevron}><Icon name={open ? 'chevron-up' : 'chevron-down'} size={glyph} color={review.color.thread} /></Land>
      </Pressable>
      {open ? children : null}
    </View>
  );
}

/* ---------------- this rep, in full ---------------- */

function driftWords(cm: number, side: 'ahead' | 'behind'): string {
  if (cm < 2) return `The bar stayed within ${oneDecimal(Math.max(cm, 0.5))} cm of your mid-foot line.`;
  return `The bar moved ${oneDecimal(cm)} cm ${side === 'ahead' ? 'ahead of' : 'behind'} your mid-foot line.`;
}

export function RepDetail({ rep }: { rep: RepReview }) {
  const readout = useMemo(() => repReadout(rep), [rep]);
  const lines: [Lens, string][] = [
    ['path', driftWords(readout.driftCm, readout.driftSide)],
    ['depth', DEPTH_WORDS[readout.depth]],
    ['pace', `${oneDecimal(rep.seconds.down)} s down, ${oneDecimal(rep.seconds.pause)} s pause, ${oneDecimal(rep.seconds.up)} s up.`],
  ];
  return (
    <View style={s.detail} testID="review-detail">
      <T tone="secondary">{rep.detail}</T>
      {lines.map(([lens, text], index) => (
        <View key={lens} style={s.detailRow}>
          <LensGlyph lens={lens} order={index} />
          <T style={s.flex}>{text}</T>
        </View>
      ))}
    </View>
  );
}

/** A tiny drawing of what a lens looks at, drawn by the same pen as the stage. */
export function LensGlyph({ lens, order, size = M.glyph }: { lens: Lens; order: number; size?: number }) {
  const drawn = usePen({ playKey: lens, durationMs: review.time.foldMs, delayMs: order * W.gapMs });
  const line: Pt[] = lens === 'path' ? [[20, 7], [17, 14], [17, 22], [20, 29]] : lens === 'depth' ? [[8, 12], [12, 21], [18, 24], [24, 21], [28, 12]] : [[8, 10], [28, 26]];
  return (
    <View style={[s.glyph, { width: size, height: size }]} {...hidden}>
      <Svg width={size} height={size} viewBox="0 0 36 36">
        <Circle cx={18} cy={18} r={18} fill={review.color.leaf} />
        {lens === 'path' ? <Line x1={18} x2={18} y1={6} y2={30} stroke={review.color.quiet} strokeWidth={1.4} strokeDasharray="2 3" strokeLinecap="round" /> : null}
        {lens === 'depth' ? <Line x1={6} x2={30} y1={21} y2={21} stroke={review.color.quiet} strokeWidth={1.4} strokeDasharray="2 3" strokeLinecap="round" /> : null}
        {lens === 'pace'
          ? [[9, 9], [11.4, 11.4], [15.4, 15.4], [20.6, 20.6], [24.6, 24.6], [27, 27]].map(([x, y]) => <Circle key={x} cx={x} cy={y} r={M.glyphDot * 0.7} fill={review.color.thread} />)
          : <Thread d={threadPath(line)} length={threadLength(line)} drawn={drawn} stroke={review.color.thread} strokeWidth={M.glyphStroke} />}
      </Svg>
    </View>
  );
}

/* ---------------- the set as one scene ---------------- */

/** What stands out across the set, from the numbers alone. */
export function setWords(reps: readonly RepReview[]): string {
  const base = steadiestRep(reps);
  if (!base || reps.length < 2) return 'Your hip, against the height of your knee.';
  // How far the hip is below the knee at the bottom, in stage units: the same reading the depth lens gives.
  const hip = (rep: RepReview) => { const bottom = frameAt(rep, partStart(rep, 'pause') + 0.0001); return bottom.hip[1] - bottom.knee[1]; };
  const parts: string[] = [];
  const quick = reps.find((rep) => rep.seconds.down < base.seconds.down * 0.75);
  if (quick) parts.push(`Rep ${quick.id} went down in ${oneDecimal(quick.seconds.down)} s; rep ${base.id} took ${oneDecimal(base.seconds.down)} s.`);
  const high = reps.find((rep) => (hip(base) - hip(rep)) * CM_PER_UNIT > 3);
  if (high) parts.push(`Rep ${high.id} stopped ${Math.round((hip(base) - hip(high)) * CM_PER_UNIT)} cm higher.`);
  return parts.length ? parts.join(' ') : `${reps.length === 2 ? 'Both reps' : 'Every rep'} went down at much the same pace, to the same depth.`;
}

/** The reps side by side on one time scale and one knee line: how fast each went down, and how far. */
export function SetWaves({ reps, selected, seen, onPick }: { reps: readonly RepReview[]; selected: number; seen: boolean; onPick: (index: number) => void }) {
  const { width, gutter, large, fontScale } = useFlowEnv();
  // The marks under the reps can only grow as far as the narrowest rep is wide; each one is also a labelled button.
  const k = Math.min(fontScale, W.labelMaxScale);
  const label = { fontSize: (typeStyles.caption.fontSize ?? 0) * k, lineHeight: (typeStyles.caption.lineHeight ?? 0) * k };
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const scene = useMemo(() => {
    const total = reps.reduce((sum, rep) => sum + repSeconds(rep), 0) + W.pause * (reps.length - 1);
    const perSecond = (width - gutter * 2) / Math.max(total, W.leastSeconds);
    const frames = reps.map((rep) => Array.from({ length: W.samples + 1 }, (_, index) => frameAt(rep, index / W.samples)));
    const top = frames[0][0].hip[1];
    const low = Math.max(...frames.flat().map((frame) => frame.hip[1]));
    const knee = reps.reduce((sum, rep) => sum + frameAt(rep, partStart(rep, 'pause') + 0.0001).knee[1], 0) / reps.length;
    const y = (value: number) => W.padTop + ((value - top) / (low - top)) * (W.height - W.padTop - W.padBottom);
    let left = gutter;
    const waves = reps.map((rep, index) => {
      const wide = repSeconds(rep) * perSecond;
      const from = left;
      left += wide + W.pause * perSecond;
      const points: Pt[] = frames[index].map((frame, step) => [from + (wide * step) / W.samples, y(frame.hip[1])]);
      const at = openingProgress(rep);
      return { rep, from, wide, points, spot: [from + wide * at, y(frameAt(rep, at).hip[1])] as Pt };
    });
    return { waves, knee: y(knee) };
  }, [reps, width, gutter]);

  return (
    <View testID="review-waves" style={{ width, height: W.height + W.labelHeight * k }}>
      <View {...hidden}>
        <Svg width={width} height={W.height}>
          <Defs><ClipPath id={`${id}-under`}><Rect x={0} y={scene.knee} width={width} height={W.height - scene.knee} /></ClipPath></Defs>
          <Path d={`M 0 ${scene.knee} H ${width}`} stroke={review.color.quiet} strokeWidth={W.guide} strokeDasharray={W.guideDash} strokeLinecap="round" />
          {scene.waves.map((wave, index) => (
            <Wave key={wave.rep.id} points={wave.points} spot={wave.spot} look={wave.rep.verdict === 'look'} on={index === selected} seen={seen} order={index} clip={`${id}-under`} />
          ))}
        </Svg>
      </View>
      {scene.waves.map((wave, index) => (
        <Pressable key={wave.rep.id} testID={`review-wave-${wave.rep.id}`} accessibilityRole="button" accessibilityState={{ selected: index === selected }}
          accessibilityLabel={`Rep ${wave.rep.id}: ${oneDecimal(repSeconds(wave.rep))} seconds, ${oneDecimal(wave.rep.seconds.down)} down. ${DEPTH_WORDS[repReadout(wave.rep).depth]} Show it on the figure.`}
          onPress={() => { haptic('selection'); onPick(index); }} style={({ pressed }) => [s.wavePress, { left: wave.from, width: wave.wide }, pressed && s.headPressed]}>
          <T role="caption" tone={index === selected ? 'action' : 'ink'} fixed style={label}>{large ? String(wave.rep.id) : `Rep ${wave.rep.id}`}</T>
          <T role="caption" tone="secondary" fixed style={[s.tabular, label]}>{`${oneDecimal(repSeconds(wave.rep))} s`}</T>
        </Pressable>
      ))}
    </View>
  );
}

function Wave({ points, spot, look, on, seen, order, clip }: { points: readonly Pt[]; spot: Pt; look: boolean; on: boolean; seen: boolean; order: number; clip: string }) {
  const drawn = usePen({ play: seen, durationMs: W.penMs, delayMs: order * W.gapMs });
  const d = threadPath(points);
  return (
    <G>
      <Path d={`${d} Z`} fill={look ? review.color.leaf : review.color.sunGlow} fillOpacity={W.valleyOpacity} />
      <Path d={`${d} Z`} fill={review.color.sun} clipPath={`url(#${clip})`} />
      <Thread d={d} length={threadLength(points)} drawn={drawn} stroke={on ? review.color.thread : review.color.quiet} strokeWidth={on ? W.lineOn : W.line} />
      {look ? <Circle cx={spot[0]} cy={spot[1]} r={W.dot} fill={review.color.clay} stroke={review.color.paper} strokeWidth={W.dotRing} /> : null}
    </G>
  );
}

/* ---------------- what the view can and cannot tell ---------------- */

const CAN = 'It shows the bar’s path, how deep you sat and how long each part took, as seen from the side.';
const CANNOT = [
  'It can’t show your knees or feet from the front.',
  'It can’t tell how a rep felt. You know that best.',
  'The figure is flat, so it folds but doesn’t turn.',
  'Centimetres and degrees are estimates from the video.',
  'Your video stays on your phone and is never shown to anyone.',
];

export function ScopeNote() {
  const [open, setOpen] = useState(false);
  return (
    <View testID="review-scope">
      <T tone="secondary">This is a replay of the set you recorded, for you to look at. It isn’t a score, and it doesn’t change your plan.</T>
      <Opens title="What this view can and can’t tell you" open={open} onToggle={() => setOpen((value) => !value)} testID="review-scope-toggle">
        <View style={s.detail}>
          <T>{CAN}</T>
          {CANNOT.map((line) => (
            <View key={line} style={s.scopeRow}>
              <View style={s.scopeDot} />
              <T style={s.flex}>{line}</T>
            </View>
          ))}
        </View>
      </Opens>
    </View>
  );
}

const s = StyleSheet.create({
  tabular: { fontVariant: ['tabular-nums'] },
  flex: { flex: 1, minWidth: 0 },
  head: { minHeight: M.head, flexDirection: 'row', alignItems: 'center', gap: M.gap, borderRadius: M.head / 2 },
  headPressed: { backgroundColor: review.color.leaf },
  chevron: { width: M.glyph, height: M.glyph, borderRadius: M.glyph, alignItems: 'center', justifyContent: 'center', backgroundColor: review.color.leaf },
  detail: { gap: M.gap, paddingBottom: M.gap },
  detailRow: { flexDirection: 'row', alignItems: 'center', gap: M.rowGap },
  glyph: { flexShrink: 0 },
  wavePress: { position: 'absolute', top: 0, bottom: 0, alignItems: 'center', justifyContent: 'flex-end', borderRadius: M.glyph / 2 },
  scopeRow: { flexDirection: 'row', alignItems: 'flex-start', gap: M.rowGap },
  scopeDot: { width: M.bullet, height: M.bullet, borderRadius: M.bullet, marginTop: M.bulletTop, backgroundColor: review.color.sun },
});
