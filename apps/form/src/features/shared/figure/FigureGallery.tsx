// Gallery page for the paper figure (web: ?gallery=1&page=figure). Shows every authored exercise looping, its still
// pose, the standing fallback for a movement with no clip, and the one celebratory moment. Comparison controls switch
// motion (system, reduced, full), playback (play, hold still, freeze on the current frame), speed (1×, 0.5×) and the
// still pose (rest or the Reduce Motion key pose), and can lay out every key pose of every clip side by side.
import { useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PlainAction, Txt } from '../../../variants/a/primitives';
import { FoundationProvider } from '../foundation';
import { FIGURE_TEMPOS, PaperFigure, type FigureState, type FigureTempo } from '../illustration';
import { MotionProvider, useReduceMotion } from '../motionProvider';
import { t } from '../tokens';
import { exerciseClips } from './exercises';
import { NOD_MIN_GAP_MS } from './PaperRigSvg';

type MotionChoice = 'system' | 'reduced' | 'full';
const MOTION_CHOICES: readonly MotionChoice[] = ['system', 'reduced', 'full'];
type StillChoice = 'rest' | 'key';
const STILL_CHOICES: readonly StillChoice[] = ['rest', 'key'];
/** Figure width on this page, in points. */
const FIGURE_SIZE = 240;
const SMALL_SIZE = 120;
/** Key-pose strips use the smallest size a screen draws a figure at, so they double as a legibility check. */
const STRIP_SIZE = 96;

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
  const [frozen, setFrozen] = useState(false);
  const [tempo, setTempo] = useState<FigureTempo>(1);
  const [still, setStill] = useState<StillChoice>('rest');
  const [strips, setStrips] = useState(false);
  const state: FigureState = demo ? 'demo' : 'still';
  return (
    <ScrollView style={s.fill} contentContainerStyle={[s.content, { paddingTop: insets.top + t.space.s24, paddingBottom: insets.bottom + t.space.s48 }]}>
      <Txt role="pageTitle" accessibilityRole="header">Paper figure</Txt>
      <Txt tone="secondary">
        One paper rig, hinge-only, driven by authored key poses. Reduce Motion is {reduce ? 'on: every figure holds its key pose' : 'off'}.
      </Txt>
      <Card testID="figure-card-controls">
        <Txt role="sectionTitle" accessibilityRole="header">Compare</Txt>
        <Choice label="Motion">
          {MOTION_CHOICES.map((choice) => (
            <PlainAction key={choice} label={choice === 'system' ? 'System motion' : choice === 'reduced' ? 'Reduced' : 'Full'}
              captureId={`figure-motion-${choice}`} chevron={null} tone={motion === choice ? 'ink' : 'action'} onPress={() => onMotion(choice)} />
          ))}
        </Choice>
        <Choice label="Playback">
          <PlainAction label={demo ? 'Hold still poses' : 'Play demonstrations'} captureId="figure-toggle-demo" chevron={null}
            onPress={() => { setDemo((value) => !value); setFrozen(false); }} />
          <PlainAction label={frozen ? 'Resume' : 'Freeze frame'} captureId="figure-toggle-frozen" chevron={null}
            disabled={!demo || reduce} onPress={() => setFrozen((value) => !value)} />
        </Choice>
        <Choice label="Speed">
          {FIGURE_TEMPOS.map((choice) => (
            <PlainAction key={choice} label={`${choice}×`} captureId={`figure-tempo-${choice === 1 ? 'normal' : 'half'}`} chevron={null}
              tone={tempo === choice ? 'ink' : 'action'} disabled={reduce} onPress={() => setTempo(choice)} />
          ))}
        </Choice>
        <Choice label="Still pose">
          {STILL_CHOICES.map((choice) => (
            <PlainAction key={choice} label={choice === 'rest' ? 'Rest pose' : 'Key pose'} captureId={`figure-still-${choice}`} chevron={null}
              tone={still === choice ? 'ink' : 'action'} disabled={demo && !reduce} onPress={() => setStill(choice)} />
          ))}
        </Choice>
        <PlainAction label={strips ? 'Hide key poses' : 'Show every key pose'} captureId="figure-toggle-strips" chevron={null}
          onPress={() => setStrips((value) => !value)} />
        <Txt role="meta" tone="secondary" captureId="figure-controls-caption">
          {[motion === 'system' ? 'System motion' : motion === 'reduced' ? 'Reduced' : 'Full', demo ? (frozen ? 'Frozen' : 'Playing') : 'Still',
            `${tempo}×`, still === 'rest' ? 'Rest pose' : 'Key pose'].join(' · ')}
        </Txt>
      </Card>
      {Object.values(exerciseClips).map((clip) => (
        <Card key={clip.id} testID={`figure-card-${clip.id}`}>
          <Txt role="sectionTitle" accessibilityRole="header">{clip.label}</Txt>
          <PaperFigure movement={clip.movement} state={state} size={FIGURE_SIZE} tempo={tempo} frozen={frozen}
            pose={!demo && still === 'key' && !reduce ? clip.keyPoseIndex : undefined} testID={`figure-${clip.id}`} />
          <Txt role="meta" tone="secondary">
            {clip.keys.length} key poses · {(clip.cycleMs / 1000).toFixed(2)} s per rep{tempo === 1 ? '' : ` · ${(clip.cycleMs / tempo / 1000).toFixed(2)} s at ${tempo}×`}
          </Txt>
          {strips ? (
            <View style={s.row} testID={`figure-strip-${clip.id}`}>
              {clip.keys.map((_, index) => (
                <View key={index} style={s.frame}>
                  <PaperFigure movement={clip.movement} size={STRIP_SIZE} pose={index} testID={`figure-strip-${clip.id}-${index}`} />
                  <Txt role="meta" tone={index === clip.keyPoseIndex ? 'ink' : 'secondary'}>
                    {index + 1}{index === clip.keyPoseIndex ? ' · key' : ''}{index === clip.stillIndex ? ' · rest' : ''}
                  </Txt>
                </View>
              ))}
            </View>
          ) : null}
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
        <Txt tone="secondary">
          A small acknowledgment when an answer lands. Never under Reduce Motion. Taps inside {(NOD_MIN_GAP_MS / 1000).toFixed(1)} s of the last
          nod are dropped, so rapid taps never stack.
        </Txt>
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

/** A labelled row of comparison choices. */
function Choice({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={s.choice}>
      <Txt role="meta" tone="secondary">{label}</Txt>
      <View style={s.row}>{children}</View>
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
  card: {
    gap: t.space.s12, alignItems: 'flex-start', padding: t.space.s16, borderRadius: t.radius.chip,
    backgroundColor: t.color.surface, borderWidth: t.stroke.divider, borderColor: t.color.line,
  },
  choice: { gap: t.space.s4 },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.space.s12 },
  frame: { alignItems: 'center', gap: t.space.s4 },
});
