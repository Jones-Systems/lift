// Where reporting starts and ends: the workout, exactly as the person left it. Its rest runs, its Done button works, and the
// ways on from here are under it.
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Dock, MainButton, QuietAction, TextAction, Undo, W } from '../calm/controls';
import { FigureCredit } from '../calm/figure/Squat';
import { Arrive } from '../calm/Room';
import { calm } from '../calm/tokens';
import { useFlowEnv } from '../kit';
import type { HeadingRef, OwnNote } from './MarginNote';
import { SAMPLE_SCREEN } from './noteModel';
import { growth, planScreen, report } from './report-tokens';
import { WorkoutCopy } from './WorkoutCopy';

/** Whole seconds until a rest ends. */
export const restLeft = (ends: number) => Math.min(SAMPLE_SCREEN.restWhole, Math.max(0, Math.ceil((ends - Date.now()) / 1000)));

export function Closed({ received, ends, onEnds, finished, onFinished, waiting, heading, onContinue, onReport, onReports, onMembership }: {
  received: boolean;
  /** When the running rest ends; null until the workout is first seen again. */
  ends: number | null; onEnds: (ends: number) => void;
  /** Sets finished here, and the way to finish one or take it back. */
  finished: number; onFinished: (finished: number) => void;
  /** A report that was put away half-way, or changed and not sent. */
  waiting: OwnNote | null; onContinue: () => void;
  heading: HeadingRef; onReport: () => void; onReports: () => void; onMembership?: () => void }) {
  const env = useFlowEnv();
  const insets = useSafeAreaInsets();
  const [frame, setFrame] = useState(env.height - report.closedDock);
  const [top, setTop] = useState<number>(report.header.closedHeight);
  /** A set was finished on this page just now; `ends` is the rest that ran before it. */
  const [just, setJust] = useState<{ ends: number } | null>(null);
  /** The line under the title keeps the most room it has needed, so the workout under it never moves. */
  const [line, setLine] = useState(0);
  const [, tick] = useState(0);
  useEffect(() => {
    if (ends === null) onEnds(Date.now() + SAMPLE_SCREEN.restLeft * 1000);
    const every = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(every);
  }, [ends, onEnds]);
  const last = SAMPLE_SCREEN.sets.indexOf('now') + finished;
  const done = () => { const was = ends ?? Date.now(); setJust({ ends: was }); onFinished(finished + 1); onEnds(Date.now() + SAMPLE_SCREEN.restWhole * 1000); };
  const undo = () => { if (just) onEnds(just.ends); setJust(null); onFinished(finished - 1); };
  const width = Math.min(env.width - env.gutter * 2, report.screen.maxWidth);
  const plan = planScreen(width, frame - insets.top - calm.page.top - top - report.header.gap - calm.dock.fade - calm.space.near - report.screen.credit, growth(env.fontScale));
  return (
    <>
      <View style={s.fill} onLayout={(event) => setFrame(event.nativeEvent.layout.height)}>
        <ScrollView testID="margin-closed" showsVerticalScrollIndicator={false} contentContainerStyle={[s.content, { paddingHorizontal: env.gutter, paddingTop: insets.top + calm.page.top }]}>
          <View style={s.head} onLayout={(event) => setTop(event.nativeEvent.layout.height)}>
            <View ref={heading}><W role="sectionTitle" accessibilityRole="header" aria-level={1}>Back in your workout</W></View>
            <View style={{ minHeight: line }} onLayout={(event) => { const { height } = event.nativeEvent.layout; setLine((was) => Math.max(was, height)); }}>
            {just ? <View style={env.large ? null : s.just}><Undo testID="margin-set-done" text={last < SAMPLE_SCREEN.sets.length ? `Set ${last} is done.` : `${env.compact ? '' : `${SAMPLE_SCREEN.exercise} is done. `}Next: ${SAMPLE_SCREEN.next.toLowerCase()}.`} onUndo={undo} /></View>
              : <W shade="soft">{received ? 'Your report was received.' : waiting ? (waiting.at === 'draft' ? 'Your report isn’t finished. It’s saved on this phone.' : 'Your report is saved on this phone.') : 'Everything is as you left it.'}</W>}
            </View>
          </View>
          <Arrive style={s.copy}><WorkoutCopy plan={plan} part={null} lone={false} focusHeight={0} resting left={ends === null ? SAMPLE_SCREEN.restLeft : restLeft(ends)} finished={finished} onPick={nothing} onDone={done} /><FigureCredit /></Arrive>
        </ScrollView>
      </View>
      <Dock testID="margin-dock">
        {waiting ? <MainButton label="Continue your report" testID="margin-continue" onPress={onContinue} /> : <QuietAction label="Report a problem" testID="margin-reopen" onPress={onReport} />}
        <View style={s.links}>
          <TextAction label="Your reports" testID="margin-closed-notes" onPress={onReports} />
          {onMembership ? <TextAction label="Membership" testID="margin-closed-membership" onPress={onMembership} /> : null}
        </View>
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
  /** Undo's touch area is taller than its line, and reaches over the space around it. */
  just: { marginVertical: -calm.space.near },
  links: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-evenly', columnGap: calm.space.wide },
});
