import { tokens as v3 } from '../../features/shared/editions.tokens';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { Theme } from '../contract';
import { Action, Type } from '../pace/shared';
import { PoseArt, type Pose } from './Artwork';
import { Comparison, Exercise } from './Comparison';
import { Check, Finish, Page, type Navigation } from './Page';

// Illustrative fixtures only. No estimators or capture adapters are involved.
const samples = {
  center: [{ label: 'Upper arm', from: 30, to: 36 }, { label: 'Forearm', from: 24, to: 28 }],
  lower: [{ label: 'Upper arm', from: 33, to: 39 }, { label: 'Forearm', from: 21, to: 25 }],
};
const mismatch = [
  { label: 'Front view', from: 30, to: 36 },
  { label: 'Right side', from: 40, to: 46 },
];

type Step = 'frame' | 'cropped' | 'landmarks' | 'disagree' | 'results' | 'edit' | 'exercise';
type PhotoProps = Navigation & { switchToManual(): void };
type Position = keyof typeof samples;

function EditDot({ theme, done, back, position, update }: Navigation & {
  position: Position; update(next: Position): void;
}) {
  const [lower, setLower] = useState(position === 'lower');
  return (
    <Page theme={theme} back={back} done={done} context="Photo demo" id="edit-dot"
      title="Edit the elbow dot"
      detail="Move the dot to see how placement can change the example. Each position has its own made-up ranges."
      art={<PoseArt theme={theme} pose="right" marks lowerElbow={lower} />}
      actions={
        <>
          <Action theme={theme} label="Update sample" onPress={() => update(lower ? 'lower' : 'center')} testID="body-update-sample" />
          <Action theme={theme} label="Cancel edit" kind="quiet" onPress={back} />
        </>
      }>
      <Check id="lower-dot" theme={theme} label="Place the dot a little lower"
        checked={lower} toggle={() => setLower(value => !value)} />
    </Page>
  );
}

function ManualAlternative({ theme, choose }: { theme: Theme; choose(): void }) {
  return <Action theme={theme} label="Enter measurements instead" kind="quiet" onPress={choose} testID="body-use-manual" />;
}

export function Photo({ theme, back, done, switchToManual }: PhotoProps) {
  const [step, show] = useState<Step>('frame');
  const [pose, setPose] = useState<Pose>('front');
  const [position, setPosition] = useState<Position>('center');
  const [undo, setUndo] = useState<Position>();
  const front = pose === 'front';
  const view = front ? 'front' : 'right side';
  const page = { theme, done, context: 'Photo demo' };
  const picture = theme.id === 'pace' ? 'picture' : 'drawing';

  function frame(next: Pose) {
    // Replacing a view invalidates its marker edits and any combined result.
    setPosition('center');
    setUndo(undefined);
    setPose(next);
    show('frame');
  }

  switch (step) {
    case 'frame':
      return (
        <Page {...page} id={`frame-${pose}`} title={front ? 'Front view' : 'Right side view'}
          back={front ? back : () => { setPose('front'); show('landmarks'); }}
          detail={front
            ? 'The figure faces forward, arms relaxed, with room above the head and below the feet.'
            : 'The same figure now shows the right side. The whole arm is in view, from shoulder to fingertips.'}
          art={<PoseArt theme={theme} pose={pose} />}
          actions={
            <>
              <Action theme={theme} label={front ? 'Use sample front view' : 'Use sample right side'}
                onPress={() => show('landmarks')} testID={`body-use-${pose}`} />
              <Action theme={theme} label="Try a cropped sample" kind="quiet"
                onPress={() => show('cropped')} testID="body-try-crop" />
            </>
          }>
          <Type theme={theme} role="caption" color={theme.muted} style={s.center}>
            Illustration {front ? '1' : '2'} of 2 · No camera or photos
          </Type>
        </Page>
      );
    case 'cropped':
      return (
        <Page {...page} id={`cropped-${pose}`} back={() => frame(pose)} title="The feet are cut off"
          detail="This sample stops at the dashed line. Retake the view with the whole figure in the frame."
          art={<PoseArt theme={theme} pose={pose} cropped />}
          actions={
            <>
              <Action theme={theme} label={`Retake ${view} view`} onPress={() => frame(pose)} testID="body-retake-crop" />
              <ManualAlternative theme={theme} choose={switchToManual} />
            </>
          }>
          <Type theme={theme} color={theme.muted}>
            We’ll leave this {picture} out. {front ? 'No lengths were estimated.' : 'Your front view is still ready.'}
          </Type>
        </Page>
      );
    case 'landmarks':
      return (
        <Page {...page} id={`landmarks-${pose}`} back={() => frame(pose)}
          title={front ? 'Check the front view' : 'Check the right side'}
          detail={front
            ? 'Look for dots on the right shoulder, elbow and wrist. The figure’s right arm is on your left.'
            : `Look for the same three dots on the right shoulder, elbow and wrist in this ${picture}.`}
          art={<PoseArt theme={theme} pose={pose} marks lowerElbow={!front && position === 'lower'} />}
          actions={
            <>
              <Action theme={theme} label="Confirm all three dots"
                onPress={() => front ? frame('right') : show('results')} testID={`body-confirm-${pose}`} />
              <Action theme={theme} label={`Retake ${view} view`} kind="outline"
                onPress={() => frame(pose)} testID={`body-retake-${pose}`} />
            </>
          } />
      );
    case 'disagree':
      return (
        <Page {...page} id="disagreement" back={() => show('results')} title="The views disagree"
          detail="In this example, the two ranges for the upper arm don’t overlap. A different angle or a shifted dot can do that."
          actions={
            <>
              <Action theme={theme} label="Retake right side view" onPress={() => frame('right')} testID="body-retry-right" />
              <Action theme={theme} label="Retake front view" kind="outline" onPress={() => frame('front')} testID="body-retry-front" />
              <ManualAlternative theme={theme} choose={switchToManual} />
            </>
          }>
          <Comparison theme={theme} readings={mismatch} />
          <Type theme={theme}>There’s no combined result for this example. Retake a view or use manual entry.</Type>
        </Page>
      );
    case 'results':
      return (
        <Page {...page} id="photo-results" back={() => show('landmarks')} exitLabel="Done"
          title={position === 'lower' ? 'Edited sample ranges' : 'Sample ranges'}
          detail="These are made-up lengths. A dot can sit in a few different places, so the band shows a range."
          actions={<Finish theme={theme} done={done} showExercise={() => show('exercise')} />}>
          <Comparison theme={theme} readings={samples[position]} />
          <Type theme={theme} color={theme.muted}>The upper arm has a wider band. That means more uncertainty in this example.</Type>
          <View style={s.links}>
            <Action theme={theme} label="Edit elbow dot" kind="outline" onPress={() => show('edit')} testID="body-edit-dot" />
            {undo && <Action theme={theme} label="Undo edit" kind="quiet" testID="body-undo"
              onPress={() => { setPosition(undo); setUndo(undefined); }} />}
            <Action theme={theme} label="Try views that disagree" kind="quiet" onPress={() => show('disagree')}
              testID="body-try-disagreement" />
          </View>
        </Page>
      );
    case 'edit':
      return <EditDot theme={theme} position={position} back={() => show('results')} done={done}
        update={next => {
          if (next !== position) {
            setUndo(position);
            setPosition(next);
          }
          show('results');
        }} />;
    case 'exercise':
      return <Exercise theme={theme} done={done} back={() => show('results')} />;
  }
}

const s = StyleSheet.create({
  center: { textAlign: 'center' },
  links: { gap: v3.space.s6 },
});
