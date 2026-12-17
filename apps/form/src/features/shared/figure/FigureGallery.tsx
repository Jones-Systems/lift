// Gallery page for the paper figure (web: ?gallery=1&page=figure). Shows every authored exercise looping,
// its still pose, the standing fallback for a movement with no clip, and the one celebratory moment.
import { useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PlainAction, Txt } from '../../../variants/a/primitives';
import { FoundationProvider } from '../foundation';
import { PaperFigure, type FigureState } from '../illustration';
import { MotionProvider, useReduceMotion } from '../motionProvider';
import { t } from '../tokens';
import { exerciseClips } from './exercises';

type MotionChoice = 'system' | 'reduced' | 'full';
const MOTION_CHOICES: readonly MotionChoice[] = ['system', 'reduced', 'full'];
/** Figure width on this page, in points. */
const FIGURE_SIZE = 240;
const SMALL_SIZE = 120;

export function FigureGallery() {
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
  const [celebrate, setCelebrate] = useState(0);
  const [nods, setNods] = useState(0);
  const [demo, setDemo] = useState(true);
  const state: FigureState = demo ? 'demo' : 'still';
  return (
    <ScrollView style={s.fill} contentContainerStyle={[s.content, { paddingTop: insets.top + t.space.s24, paddingBottom: insets.bottom + t.space.s48 }]}>
      <Txt role="pageTitle" accessibilityRole="header">Paper figure</Txt>
      <Txt tone="secondary">
        One paper rig, hinge-only, driven by authored key poses. Reduce Motion is {reduce ? 'on: every figure holds its key pose' : 'off'}.
      </Txt>
      <View style={s.row}>
        {MOTION_CHOICES.map((choice) => (
          <PlainAction key={choice} label={choice === 'system' ? 'System motion' : choice === 'reduced' ? 'Reduced' : 'Full'}
            captureId={`figure-motion-${choice}`} chevron={null} tone={motion === choice ? 'ink' : 'action'} onPress={() => onMotion(choice)} />
        ))}
      </View>
      <PlainAction label={demo ? 'Hold still poses' : 'Play demonstrations'} captureId="figure-toggle-demo" chevron={null}
        onPress={() => setDemo((value) => !value)} />
      {Object.values(exerciseClips).map((clip) => (
        <Card key={clip.id} testID={`figure-card-${clip.id}`}>
          <Txt role="sectionTitle" accessibilityRole="header">{clip.label}</Txt>
          <PaperFigure movement={clip.movement} state={state} size={FIGURE_SIZE} testID={`figure-${clip.id}`} />
          <Txt role="meta" tone="secondary">
            {clip.keys.length} key poses · {(clip.cycleMs / 1000).toFixed(2)} s per rep
          </Txt>
        </Card>
      ))}
      <Card testID="figure-card-key-poses">
        <Txt role="sectionTitle" accessibilityRole="header">Reduce Motion key poses</Txt>
        <Txt tone="secondary">Under Reduce Motion each figure holds the one frame that says what the exercise is.</Txt>
        <MotionProvider reduceMotion>
          <View style={s.row}>
            {Object.values(exerciseClips).map((clip) => (
              <PaperFigure key={clip.id} movement={clip.movement} size={SMALL_SIZE} testID={`figure-key-${clip.id}`} label={`${clip.label}, key pose`} />
            ))}
          </View>
        </MotionProvider>
      </Card>
      <Card testID="figure-card-nod">
        <Txt role="sectionTitle" accessibilityRole="header">Nod</Txt>
        <Txt tone="secondary">A small acknowledgment when an answer lands. Never under Reduce Motion.</Txt>
        <PaperFigure movement="stand" size={FIGURE_SIZE} reaction={{ kind: 'nod', key: nods }} testID="figure-nod" />
        <PlainAction label="Nod" captureId="figure-nod-play" onPress={() => setNods((count) => count + 1)} />
      </Card>
      <Card testID="figure-card-fallback">
        <Txt role="sectionTitle" accessibilityRole="header">No clip yet</Txt>
        <Txt tone="secondary">A movement without an authored clip stands still instead of leaving a hole.</Txt>
        <View style={s.row}>
          <PaperFigure movement="side" state={state} size={SMALL_SIZE} testID="figure-fallback-side" />
          <PaperFigure movement="squat" size={SMALL_SIZE} testID="figure-still-squat" />
        </View>
      </Card>
      <Card testID="figure-card-celebrate">
        <Txt role="sectionTitle" accessibilityRole="header">Finish moment</Txt>
        <Txt tone="secondary">The one bold moment per screen: arms rise with a short settle. Still under Reduce Motion.</Txt>
        <PaperFigure key={celebrate} movement="stand" state={celebrate ? 'celebrate' : 'still'} size={FIGURE_SIZE}
          label={celebrate ? 'Figure celebrating a finished workout' : 'Figure standing'} testID="figure-celebrate" />
        <PlainAction label="Celebrate" captureId="figure-celebrate-play" onPress={() => setCelebrate((count) => count + 1)} />
      </Card>
    </ScrollView>
  );
}

/** Plain paper card: flat surface and a hairline, like the figure itself (no gradient, glow or shadow). */
function Card({ children, testID }: { children: ReactNode; testID?: string }) {
  return <View testID={testID} style={s.card}>{children}</View>;
}

const s = StyleSheet.create({
  fill: { flex: 1, backgroundColor: t.color.canvas },
  content: { paddingHorizontal: t.space.s20, gap: t.space.s20 },
  card: {
    gap: t.space.s12, alignItems: 'flex-start', padding: t.space.s16, borderRadius: t.radius.chip,
    backgroundColor: t.color.surface, borderWidth: t.stroke.divider, borderColor: t.color.line,
  },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.space.s12 },
});
