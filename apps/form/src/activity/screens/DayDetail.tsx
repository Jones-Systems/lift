// The selected day: its Adherence status in words, the copy.md note for that state and the entries saved for it.
// Content arrives from the side of the new day (DirectionalSwap). Entries that failed to load show Try again and
// never read as "nothing logged". Log activity stays in place on a future day, disabled with its reason.
import { StyleSheet, View } from 'react-native';
import { Icon } from '../../features/shared/icons';
import { BusyIndicator, InlineStatus } from '../../features/shared/inline';
import { LightSurface } from '../../features/shared/light';
import { Stagger, PressFeedback } from '../../features/shared/motionPrimitives';
import { L, t } from '../../features/shared/tokens';
import { Txt } from '../../features/shared/ui';
import { ActivityAction, DirectionalSwap } from './controls';
import { DayGlyph } from './DayStrip';
import { ACTIVITY_COPY } from './model';
import { ACTIVITY_UI_COPY, type DayDetailPresentation, type EntrySummary } from './presentation';

export type EntriesLoad = 'loading' | 'ready' | 'unavailable';

export function DayDetail({ detail, direction, entriesLoad, onRetryEntries, onOpenEntry, onLog, testID = 'activity-day' }: {
  detail: DayDetailPresentation; direction: -1 | 0 | 1; entriesLoad: EntriesLoad;
  onRetryEntries?: () => void | Promise<unknown>; onOpenEntry?: (id: string) => void; onLog?: (date: string) => void; testID?: string;
}) {
  return (
    <DirectionalSwap key={detail.date} direction={direction} testID={testID}>
      <LightSurface level="e1" style={s.card}>
        <Txt role="sectionTitle" accessibilityRole="header" testID={`${testID}-title`}>{detail.title}</Txt>
        <View style={s.status} accessible accessibilityLabel={detail.statusWords}>
          <DayGlyph glyph={detail.status?.glyph ?? null} size={L.icon.inline} />
          <Txt role="body" style={s.shrink} testID={`${testID}-status`}>{detail.statusWords}</Txt>
        </View>
        {detail.note ? <Txt role="meta" tone="secondary" testID={`${testID}-note`}>{detail.note}</Txt> : null}
        {entriesLoad === 'loading' ? <BusyIndicator label="Loading activity" size="inline" testID={`${testID}-loading`} /> : null}
        {entriesLoad === 'unavailable' ? (
          <InlineStatus tone="error" message={ACTIVITY_COPY.listError} onRetry={onRetryEntries} testID={`${testID}-error`} />
        ) : null}
        {entriesLoad === 'ready' && detail.entries.length ? (
          <Stagger style={s.entries}>
            {detail.entries.map(entry => <EntryRow key={entry.id} entry={entry} onOpen={onOpenEntry} testID={`${testID}-entry-${entry.id}`} />)}
          </Stagger>
        ) : null}
        {entriesLoad === 'ready' && detail.emptyText ? <Txt role="meta" tone="secondary" testID={`${testID}-empty`}>{detail.emptyText}</Txt> : null}
        {onLog ? (
          <ActivityAction label="Log activity" icon="plus" kind="plain" haptic="light" testID={`${testID}-log`}
            reason={detail.isFuture ? ACTIVITY_COPY.futureDate : null} onPress={() => onLog(detail.date)} />
        ) : null}
      </LightSurface>
    </DirectionalSwap>
  );
}

/** One saved entry as entered: kind, items with their values, how it was logged; a removed entry says so. */
export function EntryRow({ entry, onOpen, testID }: { entry: EntrySummary; onOpen?: (id: string) => void; testID?: string }) {
  const body = (
    <>
      <View style={s.entryHead}>
        <Txt role="bodyStrong" tone={entry.voided ? 'secondary' : 'ink'}>{entry.kindWord}</Txt>
        {entry.voided ? <Tag text={ACTIVITY_UI_COPY.removedEntry} /> : null}
        <Txt role="caption" tone="secondary" style={s.trailing}>{entry.sourceWord}</Txt>
      </View>
      {entry.items.map(item => (
        <View key={item.id} style={s.item}>
          <View style={s.itemHead}>
            <Txt role="body" tone={entry.voided ? 'secondary' : 'ink'} style={s.shrink}>{item.name}</Txt>
            {item.unassessed ? <Tag text={ACTIVITY_UI_COPY.unassessedTag} /> : null}
          </View>
          {item.details.length ? <Txt role="meta" tone="secondary">{item.details.join(' · ')}</Txt> : null}
        </View>
      ))}
    </>
  );
  if (!onOpen) return <View testID={testID} accessible accessibilityLabel={entry.accessibilityLabel} style={s.entry}>{body}</View>;
  return (
    <PressFeedback testID={testID} kind="row" haptic="selection" accessibilityLabel={entry.accessibilityLabel}
      onPress={() => onOpen(entry.id)} style={[s.entry, s.entryPressable]}>
      {body}
      <View style={s.chevron}><Icon name="chevron-right" size="inline" color={t.color.secondary} /></View>
    </PressFeedback>
  );
}

function Tag({ text }: { text: string }) {
  return <View style={s.tag}><Txt role="caption">{text}</Txt></View>;
}

const s = StyleSheet.create({
  card: { gap: t.space.s12 },
  status: { flexDirection: 'row', alignItems: 'center', gap: t.space.s8 },
  shrink: { flexShrink: 1 },
  entries: { gap: t.space.s8 },
  entry: {
    gap: t.space.s8, paddingVertical: L.movementRow.paddingY, paddingHorizontal: t.space.s16,
    borderRadius: t.radius.small, borderCurve: 'continuous', backgroundColor: t.color.surface,
    borderWidth: t.stroke.divider, borderColor: t.color.line,
  },
  entryPressable: { paddingRight: L.frame.minimumTarget },
  entryHead: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: t.space.s8 },
  trailing: { marginLeft: 'auto' },
  item: { gap: t.space.s2 },
  itemHead: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: t.space.s8 },
  chevron: { position: 'absolute', right: t.space.s12, top: 0, bottom: 0, justifyContent: 'center' },
  tag: {
    paddingHorizontal: t.space.s8, paddingVertical: t.space.s2, borderRadius: t.radius.capsule,
    backgroundColor: t.color.selection,
  },
});
