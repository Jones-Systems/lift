// Further down the sheet, for anyone who wants more: the full sentences for this rep, the set as one line of reps on a true
// time scale, and a plain account of what a side view can and cannot tell. Each opens on a tap.
import { useMemo, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Line, Path } from 'react-native-svg';
import { Icon, type IconName } from '../../shared/icons';
import { haptic } from '../../shared/motion';
import { useFlowEnv } from '../kit';
import { threadPath, type Pt } from './thread';
import { review } from './review.tokens';
import {
  CM_PER_UNIT, DEPTH_WORDS, partStart, repMoment, repReadout, repSeconds, reviewFrame, steadiestRep, type RepReview,
} from './reviewModel';
import { tone } from './tone.tokens';
import { W } from './ui';

const S = review.set, C = tone.color, G = tone.space;
const oneDecimal = (value: number) => value.toFixed(1);

/** A line that opens to show more. The words under it arrive whole; nothing below is held back while it opens. */
export function Opens({ title, start = false, testID, children }: { title: string; start?: boolean; testID: string; children: ReactNode }) {
  const [open, setOpen] = useState(start);
  return (
    <View style={s.opens}>
      <Pressable testID={testID} accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityLabel={title}
        onPress={() => { haptic('selection'); setOpen((value) => !value); }} style={({ pressed }) => [s.head, pressed && s.pressed]}>
        <W kind="strong" ink="ink" style={s.grow}>{title}</W>
        <Icon name={open ? 'chevron-up' : 'chevron-down'} size={G.s24} color={C.pine} />
      </Pressable>
      {open ? <View style={s.inside}>{children}</View> : null}
    </View>
  );
}

/** A line of the same kind that does one thing. */
export function Row({ title, icon, onPress, testID }: { title: string; icon: IconName; onPress: () => void; testID: string }) {
  return (
    <View style={s.opens}>
      <Pressable testID={testID} accessibilityRole="button" onPress={() => { haptic('selection'); onPress(); }} style={({ pressed }) => [s.head, pressed && s.pressed]}>
        <W kind="strong" ink="ink" style={s.grow}>{title}</W>
        <Icon name={icon} size={G.s24} color={C.pine} />
      </Pressable>
    </View>
  );
}

function driftWords(cm: number, side: 'ahead' | 'behind'): string {
  if (cm < 2) return `The bar stayed within ${Math.max(1, Math.ceil(cm))} cm of your mid-foot line.`;
  return `The bar moved about ${Math.round(cm)} cm ${side === 'ahead' ? 'ahead of' : 'behind'} your mid-foot line.`;
}

export function RepDetail({ rep }: { rep: RepReview }) {
  const readout = useMemo(() => repReadout(rep), [rep]);
  return (
    <View style={s.lines} testID="review-detail">
      <W ink="inkSoft">{rep.detail}</W>
      <W ink="inkSoft">{driftWords(readout.driftCm, readout.driftSide)}</W>
      <W ink="inkSoft">{DEPTH_WORDS[readout.depth]}</W>
      <W ink="inkSoft">{`${oneDecimal(rep.seconds.down)} s down, ${oneDecimal(rep.seconds.pause)} s pause, ${oneDecimal(rep.seconds.up)} s up.`}</W>
    </View>
  );
}

const bottomOf = (rep: RepReview) => reviewFrame(rep, partStart(rep, 'pause') + 0.0001);

/** What stands out across the set, from the numbers alone. */
export function setWords(reps: readonly RepReview[]): string {
  const base = steadiestRep(reps);
  if (!base || reps.length < 2) return 'Your hip, against the height of your knee.';
  // How far the hip is below the knee at the bottom, in stage units: the same reading the depth lens gives.
  const hip = (rep: RepReview) => { const bottom = bottomOf(rep); return bottom.hip[1] - bottom.knee[1]; };
  const parts: string[] = [];
  const quick = reps.find((rep) => rep.seconds.down < base.seconds.down * 0.75);
  if (quick) parts.push(`Rep ${quick.id} went down in ${oneDecimal(quick.seconds.down)} s; rep ${base.id} took ${oneDecimal(base.seconds.down)} s.`);
  const high = reps.find((rep) => (hip(base) - hip(rep)) * CM_PER_UNIT > 3);
  if (high) parts.push(`Rep ${high.id} stopped ${Math.round((hip(base) - hip(high)) * CM_PER_UNIT)} cm higher.`);
  return parts.length ? parts.join(' ') : `${reps.length === 2 ? 'Both reps' : 'Every rep'} went down at much the same pace, to the same depth.`;
}

/** The reps one after another on one time scale and one knee line: how fast each went down, and how far. */
export function SetWaves({ reps, selected, width, onPick }: { reps: readonly RepReview[]; selected: number; width: number; onPick: (index: number) => void }) {
  const { large } = useFlowEnv();
  const scene = useMemo(() => {
    const total = reps.reduce((sum, rep) => sum + repSeconds(rep), 0) + S.pause * (reps.length - 1), perSecond = width / Math.max(total, S.least);
    const stand = reviewFrame(reps[0], 0).hip[1], bottoms = reps.map(bottomOf), low = Math.max(...bottoms.map((frame) => frame.hip[1])), knee = bottoms.reduce((sum, frame) => sum + frame.knee[1], 0) / reps.length;
    const y = (value: number) => S.padTop + ((value - stand) / (low - stand)) * (S.height - S.padTop - S.padBottom);
    let left = 0;
    return {
      knee: y(knee), waves: reps.map((rep, index) => {
        const from = left, wide = repSeconds(rep) * perSecond; left += wide + S.pause * perSecond;
        const points = Array.from({ length: S.samples + 1 }, (_, step): Pt => [from + (wide * step) / S.samples, y(stand + (bottoms[index].hip[1] - stand) * repMoment(rep, step / S.samples).depth)]);
        return { rep, from, wide, d: threadPath(points) };
      }),
    };
  }, [reps, width]);
  return (
    <View testID="review-waves" style={{ width }}>
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Svg width={width} height={S.height}>
          <Line x1={0} x2={width} y1={scene.knee} y2={scene.knee} stroke={C.inkSoft} strokeWidth={1} strokeDasharray="6 6" />
          {scene.waves.map((wave, index) => <Path key={wave.rep.id} d={wave.d} fill="none" stroke={index === selected ? C.pine : C.inkLine} strokeWidth={index === selected ? S.strokeOn : S.stroke} strokeLinecap="round" strokeLinejoin="round" />)}
        </Svg>
      </View>
      <View style={s.names}>
        {scene.waves.map((wave, index) => (
          <Pressable key={wave.rep.id} testID={`review-wave-${wave.rep.id}`} accessibilityRole="button" accessibilityState={{ selected: index === selected }}
            accessibilityLabel={`Rep ${wave.rep.id}: ${oneDecimal(repSeconds(wave.rep))} seconds, ${oneDecimal(wave.rep.seconds.down)} down. ${DEPTH_WORDS[repReadout(wave.rep).depth]} Show it on the body.`}
            onPress={() => { haptic('selection'); onPick(index); }} style={({ pressed }) => [s.wave, { left: wave.from, width: wave.wide }, pressed && s.pressed]}>
            <W kind="label" cap={1.2} ink={index === selected ? 'pine' : 'inkSoft'}>{large ? String(wave.rep.id) : `Rep ${wave.rep.id}`}</W>
          </Pressable>
        ))}
      </View>
      <W kind="small" ink="inkSoft">How deep each rep went, second by second. The dashed line is your knee height.</W>
    </View>
  );
}

const CANNOT = [
  'It can’t show your knees or feet from the front.',
  'It can’t be turned. One camera sees one side, so that is the only side there is.',
  'It can’t tell how a rep felt. You know that best.',
  'Centimetres and degrees are estimates from the video.',
  'Your video stays on your phone and is never shown to anyone.',
];

export function ScopeNote() {
  return (
    <Opens title="What this view can tell you" testID="review-scope-toggle">
      <View style={s.lines} testID="review-scope">
        <W ink="inkSoft">This is a replay of the set you recorded, for you to look at. It isn’t a score, and it doesn’t change your plan.</W>
        <W ink="inkSoft">It shows the bar’s path, how deep you sat and how long each part took, as seen from the side.</W>
        {CANNOT.map((line) => <W key={line} ink="inkSoft">{line}</W>)}
      </View>
    </Opens>
  );
}

const s = StyleSheet.create({
  opens: { borderTopWidth: tone.hair, borderTopColor: C.sheetLow }, head: { minHeight: tone.button, flexDirection: 'row', alignItems: 'center', gap: G.s12 }, pressed: { opacity: tone.opacityPressed }, grow: { flex: 1, minWidth: 0 },
  inside: { paddingBottom: G.s16 }, lines: { gap: G.s8 }, names: { height: S.label }, wave: { position: 'absolute', top: 0, height: S.label, alignItems: 'center', paddingTop: G.s6 },
});
