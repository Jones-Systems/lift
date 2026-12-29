// Where reporting starts and ends: the workout, exactly as the person left it. In this preview only its Done button works,
// and the way back into reporting is under it.
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Dock, MainButton, QuietAction, TextAction, Undo, W } from '../calm/controls';
import { FigureCredit } from '../calm/figure/Squat';
import { Arrive } from '../calm/Room';
import { calm } from '../calm/tokens';
import { useFlowEnv } from '../kit';
import type { HeadingRef, OwnNote } from './MarginNote';
import { SAMPLE_SCREEN } from './noteModel';
import { planScreen, report } from './report-tokens';
import { WorkoutCopy } from './WorkoutCopy';

export function Closed({ received, finished, onFinished, waiting, heading, onContinue, onReport, onReports }: {
  received: boolean;
  /** Sets finished here, and the way to finish one or take it back. */
  finished: number; onFinished: (finished: number) => void;
  /** A report that was put away half-way, or changed and not sent. */
  waiting: OwnNote | null; onContinue: () => void;
  heading: HeadingRef; onReport: () => void; onReports: () => void }) {
  const env = useFlowEnv();
  const insets = useSafeAreaInsets();
  const [frame, setFrame] = useState(env.height - report.closedDock);
  const [top, setTop] = useState<number>(report.header.closedHeight);
  /** A set was finished on this page just now. */
  const [just, setJust] = useState(false);
  const width = Math.min(env.width - env.gutter * 2, report.screen.maxWidth);
  const plan = planScreen(width, frame - insets.top - calm.page.top - top - report.header.gap - calm.dock.fade - calm.space.near - report.screen.credit);
  return (
    <>
      <View style={s.fill} onLayout={(event) => setFrame(event.nativeEvent.layout.height)}>
        <ScrollView testID="margin-closed" showsVerticalScrollIndicator={false} contentContainerStyle={[s.content, { paddingHorizontal: env.gutter, paddingTop: insets.top + calm.page.top }]}>
          <View style={s.head} onLayout={(event) => setTop(event.nativeEvent.layout.height)}>
            <View ref={heading}><W role="sectionTitle" accessibilityRole="header" aria-level={1}>Back in your workout</W></View>
            {just ? <Undo testID="margin-set-done" text={`Set ${SAMPLE_SCREEN.sets.indexOf('now') + finished} is done.`} onUndo={() => { setJust(false); onFinished(finished - 1); }} />
              : <W shade="soft">{received ? 'Your report was received.' : waiting ? (waiting.at === 'draft' ? 'Your report isn’t finished. It’s saved on this phone.' : 'Your report is saved on this phone.') : 'Everything is as you left it.'}</W>}
          </View>
          <Arrive style={s.copy}><WorkoutCopy plan={plan} part={null} lone={false} focusHeight={0} resting finished={finished} onPick={nothing} onDone={() => { setJust(true); onFinished(finished + 1); }} /><FigureCredit /></Arrive>
        </ScrollView>
      </View>
      <Dock testID="margin-dock">
        {waiting ? <MainButton label="Continue your report" testID="margin-continue" onPress={onContinue} /> : <QuietAction label="Report a problem" testID="margin-reopen" onPress={onReport} />}
        <TextAction label="Your reports" testID="margin-closed-notes" onPress={onReports} style={s.centre} />
      </Dock>
    </>
  );
}
const nothing = () => undefined;

const s = StyleSheet.create({
  fill: { flex: 1 },
  content: { flexGrow: 1, gap: report.header.gap, paddingBottom: calm.dock.fade + calm.space.near, alignItems: 'center' },
  copy: { gap: calm.space.small, alignItems: 'center' },
  head: { alignSelf: 'stretch', gap: calm.space.hair },
  centre: { alignSelf: 'center' },
});
