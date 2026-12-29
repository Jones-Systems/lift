// The person's own reports and where each one is. Anything that hasn't gone yet comes first, with what can be done about it. Only stages
// the reports service can confirm are used, and none of them promises a fix. The earlier reports are invented samples.
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, semanticIcon } from '../../shared/icons';
import { haptic } from '../../shared/motion';
import { echoesUndo, notePress, useTakesOver, type useFreshPress } from '../calm/access';
import { Dock, MainButton, QuietAction, RoundButton, TextAction, Undo, W } from '../calm/controls';
import { TEAM_NAME } from '../calm/names';
import { Arrive, Settle, useTone } from '../calm/Room';
import { calm } from '../calm/tokens';
import { useFlowEnv, useGlyph } from '../kit';
import type { HeadingRef, OwnNote, Removed } from './MarginNote';
import { noteTitle } from './noteModel';
import { report } from './report-tokens';

const STAGES = [
  { name: 'Received', text: `It arrived. Next, it goes to ${TEAM_NAME}.` },
  { name: 'With the team', text: `It’s with ${TEAM_NAME}. That doesn’t mean a fix yet.` },
  { name: 'Fix ready', text: 'There’s a fix, and it passed its checks. It reaches you with an update of form.' },
] as const;
type Stage = 0 | 1 | 2;
const KEPT = { draft: 'Not finished', offline: 'Not sent yet', failed: 'Not sure it arrived' } as const;

type Row = Readonly<{ id: string; when: string; title: string; words: string; stage: Stage; kept?: OwnNote }>;
const EARLIER: readonly Row[] = [
  { id: 'yesterday', when: 'Yesterday', title: 'Exercise demo is hard to see', words: 'The person is very dark when I train by the window.', stage: 0 },
  { id: 'last-week', when: 'Last week', title: 'Sets are hard to tap', words: 'The set buttons sit close together, so I sometimes tap the wrong one.', stage: 1 },
  { id: 'last-month', when: 'Last month', title: 'Weight and reps didn’t save', words: 'I changed the last set to 10 reps, went back, and it said 8 again.', stage: 2 },
];

export function Reports({ own, removed, heading, fresh, onBack, onNew, onOwn, onRemoved, onEdit, onSend, onOpen }: {
  own: readonly OwnNote[]; removed: Removed | null; onRemoved: (removed: Removed | null) => void; heading: HeadingRef; fresh: ReturnType<typeof useFreshPress>;
  onBack: () => void; onNew: () => void; onOwn: (own: readonly OwnNote[]) => void; onEdit: (one: OwnNote) => void; onSend: (one: OwnNote) => void;
  /** The page that explains why it hasn't gone. */
  onOpen: (one: OwnNote) => void;
}) {
  const { gutter, compact, large } = useFlowEnv();
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState<string | null>(null);
  const toRow = (one: OwnNote): Row => ({ id: one.id, when: 'Today', title: noteTitle(one.note), words: one.note.words.trim(), stage: 0, kept: one.at === 'sent' ? undefined : one });
  const waiting = own.filter((one) => one.at !== 'sent').map(toRow);
  const sent = [...own.filter((one) => one.at === 'sent').map(toRow), ...EARLIER];
  const remove = (one: OwnNote) => { onRemoved({ one }); setOpen(null); onOwn(own.filter((each) => each.id !== one.id)); };
  const row = (item: Row, index: number) => (
    <Settle key={item.id}><Arrive order={index + 1}>
      <ReportRow row={item} open={open === item.id} onToggle={() => { haptic('selection'); setOpen(open === item.id ? null : item.id); }}
        onSend={fresh(onSend)} onEdit={fresh(onEdit)} onRemove={remove} onOpen={fresh(onOpen)} />
    </Arrive></Settle>
  );
  return (
    <>
      <ScrollView style={s.fill} testID="margin-notes-list" contentContainerStyle={[s.content, { paddingHorizontal: gutter, paddingTop: insets.top + calm.page.top }]}>
        <View style={s.header}>
          <RoundButton icon="chevron-left" label="Back" testID="margin-notes-back" onPress={fresh(onBack)} />
          <View ref={heading} style={s.grow}><W role={compact || large ? 'sectionTitle' : 'exerciseTitle'} accessibilityRole="header" aria-level={1}>Your reports</W></View>
        </View>
        {waiting.length || removed ? (
          <View style={s.group}>
            {removed ? <Undo testID="margin-removed" text={`“${noteTitle(removed.one.note)}” was removed from this phone.`} onUndo={() => { onOwn([removed.one, ...own]); onRemoved(null); }} /> : null}
            {waiting.map(row)}
          </View>
        ) : null}
        <Settle>
          <View style={s.group}>
            <W role="bodyStrong" shade="soft" accessibilityRole="header" aria-level={2}>Sent</W>
            {sent.map((item, index) => row(item, index + waiting.length))}
          </View>
        </Settle>
      </ScrollView>
      <Dock testID="margin-dock"><QuietAction label="Report something else" testID="margin-notes-new" onPress={fresh(onNew)} /></Dock>
    </>
  );
}

function ReportRow({ row, open, onToggle, onSend, onEdit, onRemove, onOpen }: {
  row: Row; open: boolean; onToggle: () => void; onSend: (one: OwnNote) => void; onEdit: (one: OwnNote) => void; onRemove: (one: OwnNote) => void; onOpen: (one: OwnNote) => void;
}) {
  const tone = useTone();
  const { large } = useFlowEnv();
  const chevron = useGlyph('inline');
  const { kept } = row;
  const back = useTakesOver(kept ? 'undo' : false);
  const stage = kept?.changed ? 'Changed, not sent again' : kept ? KEPT[kept.at === 'sent' ? 'failed' : kept.at] : STAGES[row.stage].name;
  return (
    <View testID={`margin-notes-item-${row.id}`} style={[s.row, kept || open ? [s.raised, { backgroundColor: tone.lift }] : null]}>
      <Pressable ref={back} testID={`margin-notes-open-${row.id}`} accessibilityRole="button" accessibilityState={{ expanded: open }} aria-expanded={open} accessibilityLabel={`${row.title}. ${row.when}. ${stage}`}
        onPress={(event) => { notePress(event); if (!echoesUndo()) onToggle(); }} style={({ pressed }) => [s.rowHead, pressed && s.dim]}>
        <View style={s.rowTitle}>
          <W role="bodyStrong" style={s.grow}>{row.title}</W>
          <Icon name={open ? 'chevron-up' : 'chevron-down'} size={chevron} color={tone.soft} />
        </View>
        <View style={s.rowState}>
          {kept ? <Icon name={kept.at === 'draft' ? 'pencil' : kept.at === 'offline' ? semanticIcon.offline : semanticIcon.syncFailed} size="inline" color={calm.color.amber} /> : <StageBar stage={row.stage} />}
          <W role="meta" style={[s.shrink, kept ? s.amber : null]}>{stage}</W>
          <W role="meta" shade="soft">{row.when}</W>
        </View>
      </Pressable>
      {open ? (
        <Arrive follows testID={`margin-notes-body-${row.id}`} style={s.rowBody}>
          <W>{row.words || 'No extra words, just the short version above.'}</W>
          {kept ? null : <W role="meta" shade="soft">{STAGES[row.stage].text}</W>}
          {kept && kept.at !== 'draft' ? <TextAction label="Edit" icon="pencil" testID={`margin-notes-edit-${row.id}`} onPress={() => onEdit(kept)} style={s.start} /> : null}
          {kept && kept.at !== 'draft' ? <TextAction label={kept.at === 'offline' ? 'Why it wasn’t sent' : 'What this means'} icon="info" testID={`margin-notes-why-${row.id}`} onPress={() => onOpen(kept)} style={s.start} /> : null}
        </Arrive>
      ) : null}
      {kept ? (
        <View style={[s.actions, large && s.stacked]}>
          <MainButton label={kept.at === 'draft' ? 'Continue' : kept.at === 'offline' ? 'Send now' : 'Send again'} testID={`margin-notes-send-${row.id}`} onPress={() => (kept.at === 'draft' ? onEdit(kept) : onSend(kept))} style={large ? null : s.grow} />
          <TextAction label="Remove" shade="soft" testID={`margin-notes-remove-${row.id}`} onPress={() => onRemove(kept)} style={s.remove} />
        </View>
      ) : null}
    </View>
  );
}

/** How far it has come: one length for each step the service has confirmed. */
function StageBar({ stage }: { stage: Stage }) {
  const tone = useTone();
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={s.stages}>
      {STAGES.map((item, index) => <View key={item.name} style={[s.stage, { backgroundColor: index <= stage ? tone.action : tone.edge, opacity: index <= stage ? calm.opacity.on : report.opacity.ahead }]} />)}
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  grow: { flex: 1, minWidth: 0 },
  shrink: { flexShrink: 1 },
  start: { alignSelf: 'flex-start' },
  dim: { opacity: calm.opacity.pressed },
  amber: { color: calm.color.amber },
  content: { flexGrow: 1, gap: calm.space.wide, paddingBottom: calm.dock.fade + calm.space.near },
  header: { flexDirection: 'row', alignItems: 'center', gap: calm.space.near },
  group: { gap: calm.space.near },
  row: { paddingVertical: calm.space.small },
  raised: { borderRadius: calm.radius.sheet, borderCurve: 'continuous', paddingHorizontal: calm.space.wide, paddingVertical: calm.space.base },
  rowHead: { minHeight: calm.target, gap: calm.space.tight, justifyContent: 'center' },
  rowTitle: { flexDirection: 'row', alignItems: 'center', gap: calm.space.near },
  rowState: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: calm.space.small },
  rowBody: { gap: calm.space.small, paddingTop: calm.space.near },
  actions: { flexDirection: 'row', alignItems: 'center', gap: calm.space.base, paddingTop: calm.space.near },
  stacked: { flexDirection: 'column', alignItems: 'stretch' },
  remove: { alignSelf: 'center', paddingHorizontal: calm.space.small },
  stages: { flexDirection: 'row', gap: report.stage.gap },
  stage: { width: report.stage.width, height: report.stage.height, borderRadius: report.stage.height },
});
