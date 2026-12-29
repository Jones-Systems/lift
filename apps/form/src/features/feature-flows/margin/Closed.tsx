// Where reporting starts and ends: the workout, exactly as the person left it. In this preview it is a picture of that screen, with the
// way back into reporting under it.
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Dock, MainButton, QuietAction, TextAction, W } from '../calm/controls';
import { FigureCredit } from '../calm/figure/Squat';
import { Arrive } from '../calm/Room';
import { calm } from '../calm/tokens';
import { useFlowEnv } from '../kit';
import type { HeadingRef, OwnNote } from './MarginNote';
import { planScreen, report } from './report-tokens';
import { WorkoutCopy } from './WorkoutCopy';

export function Closed({ received, waiting, heading, onContinue, onReport, onReports }: {
  received: boolean;
  /** A report that was put away half-way, or changed and not sent. */
  waiting: OwnNote | null; onContinue: () => void;
  heading: HeadingRef; onReport: () => void; onReports: () => void }) {
  const env = useFlowEnv();
  const insets = useSafeAreaInsets();
  const [frame, setFrame] = useState(env.height * 0.8);
  const [top, setTop] = useState(0);
  const width = Math.min(env.width - env.gutter * 2, report.screen.maxWidth);
  const plan = planScreen(width, frame - insets.top - calm.page.top - top - report.header.gap - calm.dock.fade - calm.space.near - report.screen.credit);
  return (
    <>
      <View style={s.fill} onLayout={(event) => setFrame(event.nativeEvent.layout.height)}>
        <ScrollView testID="margin-closed" showsVerticalScrollIndicator={false} contentContainerStyle={[s.content, { paddingHorizontal: env.gutter, paddingTop: insets.top + calm.page.top }]}>
          <View style={s.head} onLayout={(event) => setTop(event.nativeEvent.layout.height)}>
            <View ref={heading}><W role="sectionTitle" accessibilityRole="header" aria-level={1}>Back in your workout</W></View>
            <W shade="soft">{received ? 'Your report was received.' : waiting ? (waiting.at === 'draft' ? 'Your report isn’t finished. It’s saved on this phone.' : 'Your report is saved on this phone.') : 'Everything is as you left it.'}</W>
          </View>
          <Arrive style={s.copy}><WorkoutCopy plan={plan} part={null} lone={false} focusHeight={0} resting still onPick={nothing} /><FigureCredit /></Arrive>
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
