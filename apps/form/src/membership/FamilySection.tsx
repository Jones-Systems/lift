// Family sharing: seats, members, sent and received invitations, with confirm sheets for removals and a receipt
// once Form confirms a change. Every command goes through the consumer, which binds it to the original account
// session; an unconfirmed command is reconciled with Check again and is never resubmitted from here.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Icon } from '../features/shared/icons';
import { haptic } from '../features/shared/motion';
import { AnimatedNumber, Entrance, ProgressBar } from '../features/shared/motionPrimitives';
import { L, t } from '../features/shared/tokens';
import { Notice, OutlineAction, PlainAction, PrimaryAction, Section, Sheet, TextAnswer, Txt } from '../features/shared/ui';
import { FAMILY_RECEIPTS, familyView, type FamilyCommandKind } from './familyPresentation';
import type { FamilyConsumerState } from './familyConsumer';
import { ActionReason, GuardedAction, StateCard, TONE } from './MembershipParts';
import type { MembershipConsumer } from './membershipConsumer';
import type { MembershipTone } from './presentation';
import type { ColorRole } from '../variants/a/theme';

type Confirm = { kind: 'revoke' | 'remove' | 'leave'; id: string; label: string };

/** Access text sits on the page; neutral tones use secondary text, the rest their own tone colour. */
const ACCESS_TEXT: Readonly<Record<MembershipTone, ColorRole>> = {
  info: 'secondary', busy: 'secondary', success: 'success', warning: 'warning', error: 'error',
};

const CONFIRM_COPY: Readonly<Record<Confirm['kind'], { title: string; body: string; action: string }>> = {
  revoke: { title: 'Cancel this invitation?', body: 'They won’t be able to join with it. You can invite them again later.', action: 'Cancel invitation' },
  remove: { title: 'Remove this member?', body: 'They lose family access once Form confirms. Their own account and history stay theirs.', action: 'Remove member' },
  leave: { title: 'Leave this family?', body: 'You lose family access once Form confirms. The owner can invite you again.', action: 'Leave family' },
};

export function FamilySection({ consumer, state, viewerAccountId }: {
  consumer: MembershipConsumer | null; state: FamilyConsumerState; viewerAccountId: string;
}) {
  const [draft, setDraft] = useState('');
  const [confirm, setConfirm] = useState<Confirm | null>(null);
  const [receipt, setReceipt] = useState<{ kind: FamilyCommandKind | 'check'; text: string } | null>(null);
  const view = familyView(state, viewerAccountId, draft);
  if (!view.visible) return null;

  /** Shows a receipt only when the consumer actually submitted and Form confirmed; a refused guard shows nothing. */
  const run = async (kind: FamilyCommandKind, operation: (target: MembershipConsumer) => Promise<void>) => {
    if (!consumer) return;
    setReceipt(null);
    let submitted = false;
    let threw = false;
    const off = consumer.subscribe(() => { if (consumer.getState().family.family.status === 'submitting') submitted = true; });
    try { await operation(consumer); } catch { threw = true; } finally { off(); }
    const after = consumer.getState().family.family.status;
    if (!submitted) return;
    if (after === 'ready' && !threw) {
      setReceipt({ kind, text: FAMILY_RECEIPTS[kind] });
      if (kind === 'invite') setDraft('');
      haptic('success');
    } else haptic(after === 'failed' ? 'error' : 'warning');
  };
  /** Reconciles the retained command by its original receipt; a confirmed result gets a neutral receipt. */
  const checkAgain = async () => {
    if (!consumer) return;
    setReceipt(null);
    let threw = false;
    try { await consumer.checkFamilyAgain(); } catch { threw = true; }
    if (!threw && consumer.getState().family.family.status === 'ready') {
      setReceipt({ kind: 'check', text: 'Confirmed. Your family is up to date.' });
      haptic('success');
    }
  };
  const confirmed = () => {
    const target = confirm;
    setConfirm(null);
    if (!target) return;
    if (target.kind === 'revoke') void run('revoke', c => c.revokeFamilyInvitation(target.id));
    else if (target.kind === 'remove') void run('remove', c => c.removeFamilyMember(target.id));
    else void run('leave', c => c.leaveFamily());
  };
  const rowReason = [...view.members.map(row => row.remove), ...view.pending.map(row => row.revoke)]
    .find(item => item.visible && !item.available)?.reason ?? null;
  const copy = confirm ? CONFIRM_COPY[confirm.kind] : null;

  return (
    <Section>
      <Txt role="sectionTitle" accessibilityRole="header" testID="family-title">Family sharing</Txt>
      {view.notice ? (
        <StateCard testID="family-status" stateKey={`${state.family.status}:${state.family.reason ?? ''}`} tone={view.notice.tone}
          title={view.notice.title} detail={view.notice.detail} reference={view.notice.reference}>
          <GuardedAction kind="primary" label="Check again" icon="refresh-cw" view={view.checkAgain} testID="family-check-again"
            onPress={() => { void checkAgain(); }} />
          <GuardedAction label="Try again" icon="rotate-cw" view={view.retry} testID="family-retry"
            onPress={() => { void consumer?.loadFamily(); }} />
        </StateCard>
      ) : null}
      {receipt ? <Notice kind="success" text={receipt.text} captureId="family-receipt" announce /> : null}

      {view.seats ? (
        <Entrance from="fade">
          <View testID="family-seats" style={s.seats} accessible accessibilityLabel={`${view.seats.used} of ${view.seats.total} seats in use${view.seats.pending ? `, ${view.seats.pending} invited` : ''}`}>
            <View style={s.seatsHead}>
              <AnimatedNumber value={view.seats.used} role="sectionTitle" testID="family-seats-used" />
              <Txt role="meta" tone="secondary" style={s.flex}>{`of ${view.seats.total} seats in use · seats include you`}</Txt>
            </View>
            <ProgressBar progress={view.seats.used / view.seats.total} height={t.space.s8} accessibilityLabel="Family seats" />
            {view.seats.pending ? <Txt role="meta" tone="secondary">{`${view.seats.pending} invitation${view.seats.pending === 1 ? '' : 's'} waiting`}</Txt> : null}
          </View>
        </Entrance>
      ) : null}
      {view.access ? (
        <View style={s.line} testID="family-access">
          <Icon name={TONE[view.access.tone].icon} size={L.icon.inline} color={TONE[view.access.tone].iconColor} />
          <Txt role="meta" tone={ACCESS_TEXT[view.access.tone]} style={s.flex}>{view.access.label}</Txt>
        </View>
      ) : null}

      {view.members.map((row, index) => (
        <Entrance key={row.accountId} index={index}>
          <View testID={`family-member-${row.accountId}`} style={s.row}>
            <Icon name="user-round" size={L.icon.standard} color={t.color.ink} />
            <View style={s.flex}>
              <Txt role="bodyStrong">{row.label}</Txt>
              <Txt role="meta" tone="secondary">{row.detail}</Txt>
            </View>
            {row.remove.visible ? (
              <PlainAction label="Remove" captureId={`family-remove-${row.accountId}`} lead="minus" chevron={null} tone="ink"
                disabled={!row.remove.available} accessibilityLabel={`Remove ${row.label}`}
                onPress={() => { if (row.remove.available) setConfirm({ kind: 'remove', id: row.accountId, label: row.label }); }} />
            ) : null}
          </View>
        </Entrance>
      ))}
      {view.pending.map(row => (
        <View key={row.invitationId} testID={`family-invite-${row.invitationId}`} style={s.row}>
          <Icon name="mail" size={L.icon.standard} color={t.color.secondary} />
          <View style={s.flex}>
            <Txt role="bodyStrong">{row.label}</Txt>
            <Txt role="meta" tone="secondary">Invited · waiting to accept</Txt>
          </View>
          {row.revoke.visible ? (
            <PlainAction label="Cancel" captureId={`family-revoke-${row.invitationId}`} lead="x" chevron={null} tone="ink"
              disabled={!row.revoke.available} accessibilityLabel={`Cancel invitation for ${row.label}`}
              onPress={() => { if (row.revoke.available) setConfirm({ kind: 'revoke', id: row.invitationId, label: row.label }); }} />
          ) : null}
        </View>
      ))}
      {rowReason ? <ActionReason text={rowReason} testID="family-rows-reason" /> : null}

      {view.invite.visible ? (
        <View style={s.form}>
          <TextAnswer label="Their Form account ID" value={draft} onChangeText={setDraft} placeholder="Account ID"
            autoCapitalize="none" maxLength={512} testID="family-invite-input" />
          <Txt role="meta" tone="secondary">They’ll see the invitation in their Form app and can accept or ignore it.</Txt>
          <GuardedAction label="Send invitation" icon="mail" view={view.invite} testID="family-invite-send"
            onPress={() => { const invitee = draft.trim(); void run('invite', c => c.inviteFamilyAccount(invitee)); }} />
        </View>
      ) : null}

      {view.create.visible ? (
        <View testID="family-create" style={s.form}>
          <Txt role="body">Create a family, then invite people with their Form account ID. Seats include you.</Txt>
          <GuardedAction label="Create family" icon="users-round" view={view.create} testID="family-create-action"
            onPress={() => { void run('create', c => c.createFamily()); }} />
        </View>
      ) : null}

      {view.inbound.map((row, index) => (
        <Entrance key={row.invitationId} index={index} from="scale">
          <View testID={`family-inbound-${row.invitationId}`} style={[s.inbound, { backgroundColor: TONE.info.surface }]}>
            <View style={s.line}>
              <Icon name="mail-check" size={L.icon.standard} color={t.color.ink} />
              <Txt role="bodyStrong" style={s.flex}>{row.label}</Txt>
            </View>
            <GuardedAction kind="primary" label="Join family" view={row.accept} testID={`family-accept-${row.invitationId}`}
              onPress={() => { void run('accept', c => c.acceptFamilyInvitation(row.invitationId)); }} />
          </View>
        </Entrance>
      ))}
      {view.inboundNotice ? <ActionReason text={view.inboundNotice} testID="family-inbound-notice" /> : null}

      {view.leave.visible ? (
        <GuardedAction label="Leave family" icon="log-out" view={view.leave} testID="family-leave"
          onPress={() => setConfirm({ kind: 'leave', id: viewerAccountId, label: 'You' })} />
      ) : null}

      <Sheet visible={!!confirm} title={copy?.title ?? ''} onClose={() => setConfirm(null)} closeTestID="family-confirm-close" testID="family-confirm"
        actions={copy ? (
          <>
            <PrimaryAction label={copy.action} captureId="family-confirm-action" onPress={confirmed} />
            <OutlineAction label="Keep as is" testID="family-confirm-keep" onPress={() => setConfirm(null)} />
          </>
        ) : null}>
        {copy && confirm ? <Txt role="body">{confirm.kind === 'leave' ? copy.body : `${confirm.label}. ${copy.body}`}</Txt> : null}
      </Sheet>
    </Section>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  seats: { gap: t.space.s8 },
  seatsHead: { flexDirection: 'row', alignItems: 'baseline', gap: t.space.s8 },
  line: { flexDirection: 'row', alignItems: 'center', gap: t.space.s8 },
  row: {
    flexDirection: 'row', alignItems: 'center', gap: t.space.s12, minHeight: L.choice.minHeight,
    paddingVertical: t.space.s8, borderBottomWidth: t.stroke.divider, borderBottomColor: t.color.line,
  },
  form: { gap: t.space.s8 },
  inbound: { borderRadius: t.radius.notice, borderCurve: 'continuous', padding: L.notice.padding, gap: t.space.s12 },
});
