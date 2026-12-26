// Step 1, “Where did it go wrong?”: a miniature of the screen the person came from. They tap the part, the ladybug flies there, and a
// name tag says which part it is. Someone who cannot point goes straight on with “It’s somewhere else” or Next.
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Reanimated, { cancelAnimation, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { typeStyles } from '../../../variants/a/theme';
import { useReduceMotion } from '../../shared/motionProvider';
import type { BugPlace } from '../friendly/BugFlight';
import { friendly } from '../friendly/tokens';
import { LinkAction, T, useEffectiveScale, useFlowEnv } from '../kit';
import { fitMini, MiniScreen, onTilt, Settle, useTag, type Rect } from './MiniScreen';
import { partOf, type NoteDraft, type PartId } from './noteModel';
import { report } from './report-tokens';

const m = report.mini;
const hidden = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const, pointerEvents: 'none' as const };

/** Where the ladybug should sit, and the picture it sits on, both in the step's own coordinates. Null: it waits on the hill. */
export type ReportSpot = (spot: BugPlace | null, picture: Rect | null) => void;

export type StepProps = Readonly<{
  draft: NoteDraft;
  onChange: (draft: NoteDraft) => void;
  /** The room between the top of the screen and the hill, a little of it behind the crest. */
  width: number; height: number;
  onSpot: ReportSpot;
  /** Goes up each time the ladybug lands. */
  landed: number;
}>;

export function PointStep({ draft, onChange, width, height, onSpot, landed, onNotes }: StepProps & { onNotes: () => void }) {
  const { gutter, stacked, large } = useFlowEnv();
  const tag = useTag();
  const scale = useEffectiveScale('sectionTitle');
  const role = stacked ? 'sectionTitle' : 'exerciseTitle';
  const [measured, setMeasured] = useState<number | null>(null);
  // A close guess until the heading has been measured: two lines of title and one of help.
  const headHeight = measured ?? (typeStyles[role].lineHeight ?? 0) * scale * 2 + (large ? 0 : (typeStyles.meta.lineHeight ?? 0) + report.hair);
  const top = stacked ? report.topTight : report.top;
  const headEnd = top + headHeight + report.gapTight;

  const layout = useMemo(() => fitMini(width - 2 * (stacked ? m.sideTight : m.side), height - headEnd), [headEnd, height, stacked, width]);
  // It stands on the hill, so any room left over goes above it. When it is taller than the room, the page scrolls.
  const miniTop = Math.max(headEnd, height - report.hill.stand - layout.height);
  const miniLeft = (width - layout.width) / 2;
  const fits = miniTop + layout.height <= height + 1;

  const part = draft.part;
  const perch = useMemo(() => {
    if (!part) return null;
    const box = layout.parts[part];
    const spot = report.perch[part];
    // A perch is measured from its part's own box, so it follows when the figure's panel grows.
    const at = onTilt(layout, box.x + (spot.x - m[part].x) * layout.k, box.y + (spot.y - m[part].y) * layout.k);
    return { x: miniLeft + at.x, y: miniTop + at.y };
  }, [layout, miniLeft, miniTop, part]);
  useEffect(() => {
    onSpot(perch && { x: perch.x, y: perch.y, size: report.tag.bug, facing: 'left' }, null);
  }, [onSpot, perch]);

  const choose = (id: PartId) => onChange({ ...draft, part: id, phrase: id === draft.part ? draft.phrase : null });
  const name = partOf(part)?.name;

  return (
    <View style={[s.step, { minHeight: height, paddingBottom: fits ? 0 : report.hill.clear, height: fits ? height : miniTop + layout.height + report.hill.clear }]}>
      <View style={[s.head, { top, left: gutter, right: gutter }]} onLayout={(event: LayoutChangeEvent) => setMeasured(event.nativeEvent.layout.height)}>
        <Settle style={[s.headRow, large && s.headStacked]}>
          <T role={role} accessibilityRole="header" style={s.title}>Where did it go wrong?</T>
          <LinkAction label="Your notes" icon="list" tone="ink" testID={tag('margin-open-notes')} onPress={onNotes} style={[s.notes, large && s.notesLarge]} />
        </Settle>
        {large ? null : (
          <Settle index={1}>
            <T role="meta" tone="secondary" style={name ? s.quiet : null} accessibilityElementsHidden={!!name}>Tap the part. The ladybug will mark it.</T>
          </Settle>
        )}
      </View>
      <View style={[s.mini, { top: miniTop, left: miniLeft }]}>
        <Settle index={2}><MiniScreen layout={layout} selected={part} onSelect={choose} landed={landed} /></Settle>
      </View>
      {perch && name ? <NameTag key={part} name={name} x={perch.x - report.tag.bug / 2 - report.tag.gap} y={perch.y} width={width} /> : null}
    </View>
  );
}

/** The chosen part's name on a paper tag beside the ladybug. It opens out from the ladybug's side. */
function NameTag({ name, x, y, width }: { name: string; x: number; y: number; width: number }) {
  const reduce = useReduceMotion();
  const open = useSharedValue(reduce ? 1 : 0);
  useEffect(() => {
    open.value = reduce ? 1 : withSpring(1, report.motion.pop);
    return () => cancelAnimation(open);
  }, [open, reduce]);
  const grow = useAnimatedStyle(() => {
    const from = report.tag.from;
    return { transform: [{ scale: from + (1 - from) * open.value }, { rotate: `${(1 - open.value) * 8}deg` }] };
  });
  return (
    // No height of its own: the tag stands on the part's edge and grows upwards however large its words are.
    <View {...hidden} style={[s.tagRow, { top: y + report.tag.sink, left: report.tag.margin, width: x - report.tag.margin, maxWidth: width }]}>
      <Reanimated.View style={[s.tag, grow]}>
        <T role="bodyStrong" testID="margin-part-name">{name}</T>
        <View style={s.tail} />
      </Reanimated.View>
    </View>
  );
}

const s = StyleSheet.create({
  step: { alignSelf: 'stretch' },
  head: { position: 'absolute' },
  headRow: { flexDirection: 'row', alignItems: 'flex-start', gap: report.gap },
  headStacked: { flexDirection: 'column-reverse', gap: 0 },
  title: { flexShrink: 1, flexGrow: 1 },
  notes: { minHeight: friendly.target, flexShrink: 0, marginTop: -report.hair },
  notesLarge: { alignSelf: 'flex-end' },
  quiet: { opacity: 0 },
  mini: { position: 'absolute' },
  tagRow: { position: 'absolute', height: 0, alignItems: 'flex-end', justifyContent: 'flex-end' },
  tag: {
    backgroundColor: friendly.color.white, borderRadius: report.tag.radius, borderCurve: 'continuous', borderWidth: m.chosenWidth - 1,
    borderColor: friendly.color.coral, paddingHorizontal: report.tag.paddingX, paddingVertical: report.tag.paddingY, transformOrigin: 'right',
    boxShadow: friendly.shadow.paper, maxWidth: '100%',
  },
  tail: {
    position: 'absolute', right: -report.tag.tail / 2, bottom: report.tag.tailBottom, width: report.tag.tail, height: report.tag.tail, backgroundColor: friendly.color.white,
    borderTopWidth: m.chosenWidth - 1, borderRightWidth: m.chosenWidth - 1, borderColor: friendly.color.coral, transform: [{ rotate: '45deg' }],
  },
});
