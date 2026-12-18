// Gallery page for the pose set (web: ?gallery=1&page=figure-poses). Every pose file is shown still, looping
// on the clock, or driven by one slider (a stand-in for hold progress or a finished stage), with Reduce
// Motion forced on or off. Each still pose should read as its movement on its own.
import { useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View, type GestureResponderEvent, type LayoutChangeEvent } from 'react-native';
import { useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PlainAction, Txt } from '../../../variants/a/primitives';
import { FoundationProvider } from '../foundation';
import { PaperFigure, type FigureKey, type FigureState } from '../illustration';
import { useReduceMotion } from '../motionProvider';
import { L, t } from '../tokens';
import { POSE_KEYS, clipForFigure, poseFiles } from './poses';
import { LOWERING_PHASES, phaseMs } from './poses/validate';
import type { ExerciseClipData } from './clip';

type MotionChoice = 'system' | 'reduced' | 'full';
const MOTION_CHOICES: readonly MotionChoice[] = ['system', 'reduced', 'full'];
type PlayMode = 'still' | 'loop' | 'driven';
const PLAY_MODES: readonly PlayMode[] = ['still', 'loop', 'driven'];
const PLAY_LABEL: Record<PlayMode, string> = { still: 'Still poses', loop: 'Looping', driven: 'Slider' };
/** Figure width on this page, in points. */
const FIGURE_SIZE = 200;
/** A name with no pose file, standing in for any unknown catalog movement. */
const UNKNOWN_MOVEMENT = 'handstand' as string as FigureKey;
/** Slider steps for keyboard and screen-reader adjustment. */
const SLIDER_STEP = 0.05;

export function FigurePosesGallery() {
  const [motion, setMotion] = useState<MotionChoice>('system');
  return (
    <FoundationProvider reduceMotion={motion === 'system' ? undefined : motion === 'reduced'}>
      <Page motion={motion} onMotion={setMotion} />
    </FoundationProvider>
  );
}

function Page({ motion, onMotion }: { motion: MotionChoice; onMotion: (next: MotionChoice) => void }) {
  const insets = useSafeAreaInsets();
  const reduce = useReduceMotion();
  const [mode, setMode] = useState<PlayMode>('still');
  const [position, setPosition] = useState(0);
  const progress = useSharedValue(0);
  const state: FigureState = mode === 'still' ? 'still' : 'demo';
  const seek = (next: number) => {
    const value = Math.min(1, Math.max(0, next));
    progress.value = value;
    setPosition(value);
  };
  return (
    <ScrollView style={s.fill} contentContainerStyle={[s.content, { paddingTop: insets.top + t.space.s24, paddingBottom: insets.bottom + t.space.s48 }]}>
      <Txt role="pageTitle" accessibilityRole="header">Figure poses</Txt>
      <Txt tone="secondary">
        Twelve hand-authored pose files on the paper rig. Reduce Motion is {reduce ? 'on: every figure holds its still pose' : 'off'}.
      </Txt>
      <View style={s.row}>
        {MOTION_CHOICES.map((choice) => (
          <PlainAction key={choice} label={choice === 'system' ? 'System motion' : choice === 'reduced' ? 'Reduced' : 'Full'}
            captureId={`figure-poses-motion-${choice}`} chevron={null} tone={motion === choice ? 'ink' : 'action'} onPress={() => onMotion(choice)} />
        ))}
      </View>
      <View style={s.row}>
        {PLAY_MODES.map((choice) => (
          <PlainAction key={choice} label={PLAY_LABEL[choice]} captureId={`figure-poses-mode-${choice}`} chevron={null}
            tone={mode === choice ? 'ink' : 'action'} onPress={() => setMode(choice)} />
        ))}
      </View>
      {mode === 'driven' ? <ProgressSlider value={position} onChange={seek} /> : null}
      <View style={s.list}>
        {POSE_KEYS.map((key) => {
          const file = poseFiles[key] as ExerciseClipData;
          const clip = clipForFigure(key);
          const lowering = LOWERING_PHASES[key];
          return (
            <Card key={key} testID={`figure-poses-card-${key}`}>
              <Txt role="sectionTitle" accessibilityRole="header">{file.label}</Txt>
              <PaperFigure movement={key} state={state} size={FIGURE_SIZE} progress={mode === 'driven' ? progress : undefined}
                label={`${file.label}, ${mode === 'still' || reduce ? `still pose ${file.stillKey}` : 'moving'}`} testID={`figure-poses-${key}`} />
              <Txt role="meta" tone="secondary">
                {clip.keys.length} key poses · still “{file.stillKey}” · {(clip.cycleMs / 1000).toFixed(2)} s loop
                {lowering ? ` · lowers in ${phaseMs(file.keys, lowering.high, lowering.low)} ms, rises in ${phaseMs(file.keys, lowering.low, lowering.high)} ms` : ''}
              </Txt>
            </Card>
          );
        })}
        <Card testID="figure-poses-card-fallback">
          <Txt role="sectionTitle" accessibilityRole="header">No pose file</Txt>
          <Txt tone="secondary">A movement without a file draws the standing figure, never a wrong movement.</Txt>
          <PaperFigure movement={UNKNOWN_MOVEMENT} state={state} size={FIGURE_SIZE} progress={mode === 'driven' ? progress : undefined}
            label="Standing figure" testID="figure-poses-fallback" />
        </Card>
      </View>
    </ScrollView>
  );
}

/**
 * Development slider: drag or tap the track, or adjust it with assistive technology. It writes the figures'
 * shared progress directly, so dragging never re-renders a figure.
 */
function ProgressSlider({ value, onChange }: { value: number; onChange: (next: number) => void }) {
  const [width, setWidth] = useState(0);
  const fromEvent = (event: GestureResponderEvent) => {
    if (width > 0) onChange(event.nativeEvent.locationX / width);
  };
  return (
    <View style={s.sliderBlock}>
      <Txt role="meta" tone="secondary">Progress through one loop: {Math.round(value * 100)}%</Txt>
      <View testID="figure-poses-slider" accessible accessibilityRole="adjustable" accessibilityLabel="Figure progress"
        accessibilityValue={{ min: 0, max: 100, now: Math.round(value * 100), text: `${Math.round(value * 100)} percent` }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(event) => onChange(value + (event.nativeEvent.actionName === 'increment' ? SLIDER_STEP : -SLIDER_STEP))}
        onLayout={(event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width)}
        onStartShouldSetResponder={() => true} onMoveShouldSetResponder={() => true}
        onResponderGrant={fromEvent} onResponderMove={fromEvent} style={s.sliderTrack}>
        <View pointerEvents="none" style={[s.sliderFill, { width: `${value * 100}%` }]} />
        <View pointerEvents="none" style={[s.sliderThumb, { left: Math.max(0, value * width - t.space.s12) }]} />
      </View>
      <View style={s.row}>
        <PlainAction label="Back" captureId="figure-poses-slider-back" chevron={null} onPress={() => onChange(value - SLIDER_STEP)} />
        <PlainAction label="Forward" captureId="figure-poses-slider-forward" chevron={null} onPress={() => onChange(value + SLIDER_STEP)} />
      </View>
    </View>
  );
}

/** Plain paper card: flat surface and a hairline, like the figure itself (no gradient, glow or shadow). */
function Card({ children, testID }: { children: ReactNode; testID?: string }) {
  return <View testID={testID} style={s.card}>{children}</View>;
}

const s = StyleSheet.create({
  fill: { flex: 1, backgroundColor: t.color.canvas },
  content: { paddingHorizontal: t.space.s20, gap: t.space.s20 },
  list: { gap: t.space.s16 },
  card: {
    alignSelf: 'stretch', gap: t.space.s12, alignItems: 'flex-start', padding: t.space.s16, borderRadius: t.radius.chip,
    backgroundColor: t.color.surface, borderWidth: t.stroke.divider, borderColor: t.color.line,
  },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.space.s12 },
  sliderBlock: { gap: t.space.s8 },
  sliderTrack: {
    justifyContent: 'center', height: L.frame.minimumTarget, borderRadius: t.radius.capsule,
    backgroundColor: t.color.selection, borderWidth: t.stroke.control, borderColor: t.color.controlBorder,
  },
  sliderFill: { position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: t.radius.capsule, backgroundColor: t.color.line },
  sliderThumb: {
    position: 'absolute', width: t.space.s24, height: t.space.s24, borderRadius: t.radius.capsule, backgroundColor: t.color.action,
  },
});
