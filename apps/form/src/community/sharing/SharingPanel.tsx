// What one group sees about you. Each field states its audience with a scope badge that flips between "Only you" and
// the group as it is toggled; a live audience line names exactly what the whole group will see before anything is
// saved. The SharingConsumer retains the change: an unconfirmed save locks the toggles and offers Retry of that same
// change, never a new one.
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Switch, View } from 'react-native';
import { communityShareFields, type CommunityShareFlags } from '../../api/community';
import { Txt } from '../../variants/a/primitives';
import { BusyIndicator, Highlight, InlineStatus, PrimaryAction } from '../../features/shared/ui';
import { Entrance } from '../../features/shared/motionPrimitives';
import { actionText, L, t, variantTheme } from '../../features/shared/tokens';
import { CC, communityErrorCopy, isUncertain, shareFieldCopy } from '../ui/copy';
import { observe, useLastValue, useSnapshot } from '../ui/hooks';
import { LaneCard, ScopeBadge } from '../ui/kit';
import type { SharingConsumer } from './index';

type Field = keyof CommunityShareFlags;

/** Turning a field off also turns off the fields that depend on it (minutes and count need workouts; streak needs plan). */
export function toggleShareField(flags: CommunityShareFlags, field: Field, on: boolean): CommunityShareFlags {
  const next: Record<Field, boolean> = { ...flags, [field]: on };
  if (!on) for (const dependent of communityShareFields) if (shareFieldCopy[dependent].requires === field) next[dependent] = false;
  return next;
}

export function sharedFields(flags: CommunityShareFlags): Field[] {
  return communityShareFields.filter((field) => flags[field]);
}

const same = (a: CommunityShareFlags, b: CommunityShareFlags) => communityShareFields.every((field) => a[field] === b[field]);

export function SharingPanel({ consumer, groupId, groupName, newKey, index = 0, testID = 'community-sharing' }: {
  consumer: SharingConsumer;
  groupId: string;
  groupName: string;
  newKey: () => string;
  index?: number;
  testID?: string;
}) {
  const snap = useSnapshot(consumer);
  const slot = snap.groups[groupId]?.sharing;
  const status = slot?.status ?? 'idle';
  const data = useLastValue(slot?.status === 'ready' ? slot.data : null);
  const command = snap.command.groupId === groupId && snap.command.kind === 'sharing' ? snap.command : null;
  const pending = command?.status === 'pending';
  const uncertain = command?.status === 'error' && (command.intent?.state === 'unknown' || isUncertain(command.error));
  const locked = pending || uncertain;
  const [draft, setDraft] = useState<CommunityShareFlags | null>(null);

  useEffect(() => {
    if (snap.disposed || pending) return;
    if (status === 'idle' || status === 'stale') observe(() => consumer.loadSharing(groupId));
  }, [consumer, groupId, status, pending, snap.disposed]);

  // A fresh read is the new truth unless a change is still unresolved.
  useEffect(() => { if (data && !locked) setDraft(data.flags); }, [data, locked]);

  const flags = draft ?? data?.flags ?? null;
  const dirty = !!data && !!flags && !same(flags, data.flags);
  const visible = useMemo(() => {
    if (!flags) return [] as Field[];
    try {
      return [...(consumer.audiencePreview(groupId, flags)?.fields ?? sharedFields(flags))];
    } catch {
      // A combination the consumer refuses is never offered by these toggles; fall back to the plain list.
      return sharedFields(flags);
    }
  }, [consumer, groupId, flags]);
  const audience = visible.length
    ? CC.sharingAudience(groupName, visible.map((field) => shareFieldCopy[field].label).join(', '))
    : CC.sharingNone;

  const save = () => {
    if (!data || !flags || locked) return;
    observe(consumer.updateSharing(groupId, { flags, expectedRevision: data.revision }, newKey()));
  };
  const retry = () => {
    const key = command?.key;
    if (!key) return undefined;
    return consumer.retry(key);
  };

  return (
    <LaneCard testID={testID} index={index}>
      {!flags ? (
        status === 'error'
          ? <InlineStatus tone="error" message={CC.sharingError} testID={`${testID}-read-error`} onRetry={() => consumer.loadSharing(groupId)} />
          : <BusyIndicator label="Loading what this group sees" testID={`${testID}-loading`} />
      ) : (
        <>
          <Highlight trigger={visible.join(',')} tone="action" style={s.audience}>
            <ScopeBadge scope={visible.length ? 'group' : 'only_you'} label={visible.length ? groupName : undefined} testID={`${testID}-audience-scope`} />
            <Txt role="body" testID={`${testID}-audience`} accessibilityLiveRegion="polite">{audience}</Txt>
          </Highlight>
          <View accessibilityRole="list">
            {communityShareFields.map((field, row) => {
              const copy = shareFieldCopy[field];
              const parent = copy.requires;
              const blocked = !!parent && !flags[parent];
              return (
                <ShareRow key={field} testID={`${testID}-${field}`} label={copy.label}
                  detail={blocked && parent ? CC.sharingRequires(shareFieldCopy[parent].label) : copy.detail}
                  on={flags[field]} disabled={locked || blocked || status === 'loading'} last={row === communityShareFields.length - 1}
                  groupName={groupName} onChange={(on) => setDraft(toggleShareField(flags, field, on))} />
              );
            })}
          </View>
          {pending ? <InlineStatus tone="busy" message="Saving what this group sees" testID={`${testID}-pending`} /> : null}
          {uncertain ? (
            <InlineStatus tone="warning" message={CC.unknownChange} testID={`${testID}-unknown`} onRetry={retry} />
          ) : command?.status === 'error' ? (
            <InlineStatus tone="error" message={communityErrorCopy(command.error)} testID={`${testID}-error`} />
          ) : null}
          {command?.status === 'confirmed' && !dirty ? (
            <Highlight trigger={command.key} tone="success" style={s.saved}>
              <Txt role="meta" tone="success" testID={`${testID}-saved`}>{CC.sharingSaved}</Txt>
            </Highlight>
          ) : null}
          {dirty && !uncertain ? (
            <PrimaryAction label={CC.sharingSave} captureId={`${testID}-save`} loading={pending} onPress={save} />
          ) : null}
        </>
      )}
    </LaneCard>
  );
}

function ShareRow({ label, detail, on, disabled, onChange, groupName, last, testID }: {
  label: string; detail: string; on: boolean; disabled: boolean; onChange: (on: boolean) => void; groupName: string; last: boolean; testID: string;
}) {
  return (
    <View testID={testID} style={[s.row, last && s.rowLast]}>
      <View style={s.rowText}>
        <Txt role="bodyStrong">{label}</Txt>
        <Txt role="meta" tone="secondary">{detail}</Txt>
        {/* The badge re-enters on every flip: a short fade (opacity only under Reduce Motion). */}
        <Entrance key={on ? 'on' : 'off'} from="fade" style={s.badge}>
          <ScopeBadge scope={on ? 'group' : 'only_you'} label={on ? groupName : undefined} testID={`${testID}-scope`} />
        </Entrance>
      </View>
      <Switch testID={`${testID}-switch`} accessibilityLabel={`Share ${label} with ${groupName}`} value={on} disabled={disabled}
        onValueChange={onChange} trackColor={{ true: actionText, false: variantTheme?.color.controlBorder ?? t.color.line }} />
    </View>
  );
}

const s = StyleSheet.create({
  audience: { gap: t.space.s8, borderRadius: t.radius.notice, paddingVertical: t.space.s4 },
  row: {
    flexDirection: 'row', alignItems: 'center', gap: t.space.s12, minHeight: L.choice.minHeight, paddingVertical: t.space.s12,
    borderBottomWidth: t.stroke.divider, borderBottomColor: t.color.line,
  },
  rowLast: { borderBottomWidth: t.space.s0 },
  rowText: { flex: 1, minWidth: t.space.s0, gap: t.space.s2 },
  badge: { marginTop: t.space.s4 },
  saved: { borderRadius: t.radius.small, paddingVertical: t.space.s4 },
});
