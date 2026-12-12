// Account data: export, and deletion as two calm steps inside a marked danger zone, with the four facts that stay
// true (access, erasure, backups, billing) and the deletion receipt laid out as a record. Every gate is the
// controller's; this screen only presents its state and passes the person's input through unchanged.
import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { createAccountLifecycleController, type LifecycleContext } from './controller';
import {
  deletionStep, lifecycleFacts, lifecycleStatusTone, receiptPhaseLabel, receiptSteps,
  type LifecycleFact, type LifecycleGlyph, type LifecycleTone,
} from './presentation';
import { Icon, type IconName } from '../features/shared/icons';
import { surfaceStyle } from '../features/shared/light';
import { L, t } from '../features/shared/tokens';
import { Gutter, Nav, Notice, OutlineAction, PrimaryAction, Screen, Section, StatusLine, Subtitle, TextAnswer, Title, Txt } from '../features/shared/ui';
import { useTextScale } from '../variants/a/theme';

export type AccountLifecycleScreenProps = { context: LifecycleContext; onBack(): void };
export function AccountLifecycleScreen({ context, onBack }: AccountLifecycleScreenProps) {
  return <LifecycleSession key={`${context.api.baseURL}:${context.accountId}:${context.sessionKey}`} context={context} onBack={onBack} />;
}

const DELETE_WORD = 'DELETE';

function LifecycleSession({ context, onBack }: AccountLifecycleScreenProps) {
  const [controller, setController] = useState<ReturnType<typeof createAccountLifecycleController> | null>(null);
  const [, render] = useState(0);
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  useEffect(() => {
    const next = createAccountLifecycleController(context);
    const unsubscribe = next.subscribe(() => render(value => value + 1));
    setController(next);
    void next.initialize();
    return () => { unsubscribe(); next.dispose(); };
  }, [context.accountId, context.sessionKey, context.api.baseURL]);
  const state = controller?.snapshot();
  const pending = !state || state.phase === 'pending' || state.phase === 'loading';
  const blocked = pending || state?.phase === 'unknown' || state?.phase === 'disabled' || state?.phase === 'disposed';
  const awaiting = state?.receipt?.phase === 'awaiting_reauthentication';
  const step = deletionStep(state);
  const consumePassword = (action: (value: string) => Promise<void>) => {
    const value = password; setPassword(''); setConfirmation(''); void action(value);
  };
  // One password field at a time: in the deletion confirmation while it waits for one, otherwise with export.
  const passwordField = (
    <TextAnswer label="Account password" value={password} onChangeText={setPassword} secure maxLength={128}
      autoCapitalize="none" autoComplete="current-password" testID="lifecycle-password" />
  );
  const receipt = state?.receipt ?? null;

  return <Screen testID="account-lifecycle" nav={<Nav back="Account" onBack={onBack} />}>
    <Gutter>
      <Title text="Your account data" />
      <Subtitle text="Export available records or request account deletion. Some retained data and external copies remain outside these actions." />
      <Notice kind={lifecycleStatusTone(state)} text={state?.message || 'Loading account data options…'} captureId="lifecycle-status" announce
        style={s.status} />
    </Gutter>

    <Section>
      <Txt role="meta" tone="secondary" accessibilityRole="header">Where things stand</Txt>
      <View testID="lifecycle-facts" style={[s.card, surfaceStyle('card'), s.facts]}>
        {lifecycleFacts(state).map((fact, index, all) => <FactRow key={fact.key} fact={fact} last={index === all.length - 1} />)}
      </View>
    </Section>

    <Section>
      <Card testID="lifecycle-export-card">
        <CardHeader glyph="save" title="Export your data" />
        <Txt role="body" tone="secondary">Exports include a manifest of missing or retained data. A complete copy of all data is not available.</Txt>
        {!state?.exportAvailable ? <StatusLine text="Export delivery is unavailable on this connection or device." last /> : null}
        {!blocked && state?.exportAvailable && !awaiting ? passwordField : null}
        {state?.exportStatus === 'delivered' ? <Badge tone="success" glyph="circle-check" text="Partial export delivered" testID="lifecycle-export-receipt" /> : null}
        {state?.exportStatus === 'cancelled' ? <Badge tone="neutral" glyph="circle-dashed" text="Export cancelled. No saved file is confirmed." testID="lifecycle-export-receipt" /> : null}
        <PrimaryAction label="Export available data" captureId="lifecycle-export" disabled={blocked || !state?.exportAvailable || !!state?.canCheckStatus || !password}
          onPress={() => controller && consumePassword(value => controller.exportAccount(value))} />
      </Card>
    </Section>

    <Section>
      <View testID="lifecycle-danger" style={[s.card, surfaceStyle('card'), s.danger]}>
        <View style={s.dangerHead}>
          <Icon name="shield-alert" size={L.icon.standard} color={t.color.error} />
          <Txt role="sectionTitle" tone="error" accessibilityRole="header" style={s.flex}>Delete account</Txt>
        </View>
        <View style={s.cardBody}>
          <Txt role="body">Confirming disables account access. Full erasure is incomplete, backup expiry is unknown, and subscriptions are not cancelled by this action.</Txt>
          {!state?.deletionAvailable && !state?.canCheckStatus ? <StatusLine text="Account deletion is unavailable. Secure recovery receipt storage and a configured service are required." last /> : null}

          {step === 'review' ? (
            <StepCard index={1} title="Review what deletion does" testID="lifecycle-step">
              <Consequence glyph="ban" text="Account access is disabled once you confirm with your password." />
              <Consequence glyph="trash-2" text="Erasure is requested. Some data is retained and erasure is not complete." />
              <Consequence glyph="hourglass" text="Backup expiry is unknown." />
              <Consequence glyph="circle-alert" text="Subscriptions and billing are not cancelled." />
              <OutlineAction label="Review account deletion" testID="lifecycle-request"
                disabled={blocked || !state?.deletionAvailable} onPress={() => { void controller?.requestDeletion(); }} />
            </StepCard>
          ) : null}

          {step === 'confirm' && !blocked ? (
            <StepCard index={2} title="Confirm with your password" testID="lifecycle-step">
              <Txt role="body" tone="secondary">Nothing is disabled until you confirm. Type {DELETE_WORD} and your password to continue.</Txt>
              {passwordField}
              <TextAnswer label={`Type ${DELETE_WORD} to confirm`} value={confirmation} onChangeText={setConfirmation} maxLength={6}
                autoCapitalize="characters" testID="lifecycle-confirmation" />
              <View style={s.checks} accessible accessibilityRole="text"
                accessibilityLabel={`${password ? 'Password entered' : 'Password needed'}. ${confirmation === DELETE_WORD ? `${DELETE_WORD} typed` : `Type ${DELETE_WORD}`}.`}>
                <Check met={!!password} text="Password entered" />
                <Check met={confirmation === DELETE_WORD} text={`${DELETE_WORD} typed`} />
              </View>
              <PrimaryAction label="Disable account and request erasure" captureId="lifecycle-confirm"
                disabled={!password || confirmation !== DELETE_WORD} onPress={() => controller && consumePassword(value => controller.confirmDeletion(value, confirmation))} />
            </StepCard>
          ) : null}

          {state?.canCheckStatus ? (
            <OutlineAction label="Check deletion status" testID="lifecycle-status-check" disabled={pending}
              onPress={() => { void controller?.checkStatus(); }} />
          ) : null}
        </View>
      </View>
    </Section>

    {receipt ? (
      <Section>
        <View testID="lifecycle-receipt" style={[s.card, surfaceStyle('card'), s.receipt]}>
          <CardHeader glyph="clipboard-list" title="Deletion receipt" />
          <Txt role="meta" tone="secondary">Keep this request ID if you contact support.</Txt>
          <Txt role="bodyStrong" selectable testID="lifecycle-receipt-id" accessibilityLabel={`Request ID ${receipt.requestId}`}>{receipt.requestId}</Txt>
          <View style={s.ledger}>
            <LedgerRow label="Status" value={receiptPhaseLabel(receipt.phase)} />
            <LedgerRow label="Requested" value={formatWhen(Date.parse(receipt.requestedAt))} />
            <LedgerRow label="Local data" value={receipt.localPurged ? 'Purge reported. Full erasure remains incomplete.' : 'Purge is not confirmed.'} />
            <LedgerRow label="Backup expiry" value="Unknown" />
            <LedgerRow label="Billing cancellation" value="Not performed" last />
          </View>
          <Txt role="meta" tone="secondary" accessibilityRole="header">By category</Txt>
          <View style={s.ledger}>
            {receiptSteps(receipt, formatWhen).map((item, index, all) => (
              <View key={item.category} testID={`lifecycle-receipt-step-${item.category}`} accessible accessibilityRole="text"
                accessibilityLabel={`${item.label}: ${item.status}`} style={[s.ledgerRow, index === all.length - 1 && s.ledgerRowLast]}>
                <Icon name={item.glyph} size={L.icon.inline} color={toneColor(item.tone)} />
                <Txt role="body" style={s.flex}>{item.label}</Txt>
                <Txt role="meta" tone={item.tone === 'success' ? 'success' : item.tone === 'warning' ? 'warning' : 'secondary'}>{item.status}</Txt>
              </View>
            ))}
          </View>
        </View>
      </Section>
    ) : null}
  </Screen>;
}

function formatWhen(ms: number): string {
  if (!Number.isFinite(ms)) return 'Unknown';
  return new Date(ms).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

function toneColor(tone: LifecycleTone): string {
  if (tone === 'success') return t.color.success;
  if (tone === 'warning') return t.color.warning;
  if (tone === 'error') return t.color.error;
  if (tone === 'info') return t.color.ink;
  return t.color.secondary;
}

function Card({ children, testID }: { children: ReactNode; testID: string }) {
  return <View testID={testID} style={[s.card, surfaceStyle('card'), s.cardBody]}>{children}</View>;
}

function CardHeader({ glyph, title }: { glyph: IconName; title: string }) {
  return (
    <View style={s.cardHead}>
      <Icon name={glyph} size={L.icon.standard} color={t.color.ink} />
      <Txt role="sectionTitle" accessibilityRole="header" style={s.flex}>{title}</Txt>
    </View>
  );
}

function FactRow({ fact, last }: { fact: LifecycleFact; last: boolean }) {
  return (
    <View testID={`lifecycle-fact-${fact.key}`} accessible accessibilityRole="text" accessibilityLabel={`${fact.label}: ${fact.value}`}
      style={[s.fact, !last && s.factDivider]}>
      <View style={[s.factGlyph, { backgroundColor: toneSurface(fact.tone) }]}>
        <Icon name={fact.glyph} size={L.icon.inline} color={toneColor(fact.tone)} />
      </View>
      <View style={s.flex}>
        <Txt role="meta" tone="secondary">{fact.label}</Txt>
        <Txt role="bodyStrong">{fact.value}</Txt>
      </View>
    </View>
  );
}

function toneSurface(tone: LifecycleTone): string {
  if (tone === 'success') return t.color.successSurface;
  if (tone === 'warning') return t.color.warningSurface;
  if (tone === 'error') return t.color.errorSurface;
  if (tone === 'info') return t.color.selection;
  return t.color.disabledSurface;
}

function StepCard({ index, title, testID, children }: { index: 1 | 2; title: string; testID: string; children: ReactNode }) {
  return (
    <View testID={testID} style={s.step}>
      <Txt role="meta" tone="secondary">{`Step ${index} of 2`}</Txt>
      <Txt role="bodyStrong" accessibilityRole="header">{title}</Txt>
      {children}
    </View>
  );
}

function Consequence({ glyph, text }: { glyph: LifecycleGlyph; text: string }) {
  return (
    <View style={s.consequence}>
      <Icon name={glyph} size={L.icon.inline} color={t.color.secondary} />
      <Txt role="body" style={s.flex}>{text}</Txt>
    </View>
  );
}

function Check({ met, text }: { met: boolean; text: string }) {
  return (
    <View style={s.consequence} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Icon name={met ? 'circle-check' : 'circle-dashed'} size={L.icon.inline} color={met ? t.color.success : t.color.secondary} />
      <Txt role="meta" tone={met ? 'success' : 'secondary'}>{text}</Txt>
    </View>
  );
}

function Badge({ tone, glyph, text, testID }: { tone: LifecycleTone; glyph: LifecycleGlyph; text: string; testID: string }) {
  return (
    <View testID={testID} accessible accessibilityRole="text" accessibilityLabel={text} style={[s.badge, { backgroundColor: toneSurface(tone) }]}>
      <Icon name={glyph} size={L.icon.inline} color={toneColor(tone)} />
      <Txt role="meta" tone={tone === 'success' ? 'success' : 'ink'} style={s.flex}>{text}</Txt>
    </View>
  );
}

/** A label and its value side by side; at large text the value moves under its label. */
function LedgerRow({ label, value, last }: { label: string; value: string; last?: boolean }) {
  const { large } = useTextScale();
  return (
    <View accessible accessibilityRole="text" accessibilityLabel={`${label}: ${value}`}
      style={[s.ledgerRow, large && s.ledgerRowStacked, last && s.ledgerRowLast]}>
      <Txt role="meta" tone="secondary" style={large ? null : s.ledgerLabel}>{label}</Txt>
      <Txt role="body" style={large ? null : s.ledgerValue}>{value}</Txt>
    </View>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  status: { marginTop: t.space.s16 },
  card: {
    backgroundColor: t.color.surface, borderRadius: t.radius.notice, borderCurve: 'continuous',
    borderWidth: t.stroke.control, borderColor: t.color.line,
  },
  cardBody: { padding: t.space.s16, gap: t.space.s12 },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: t.space.s8 },
  facts: { marginTop: t.space.s8, paddingHorizontal: t.space.s16 },
  fact: { flexDirection: 'row', alignItems: 'center', gap: t.space.s12, paddingVertical: t.space.s12 },
  factDivider: { borderBottomWidth: t.stroke.divider, borderBottomColor: t.color.line },
  factGlyph: { width: t.space.s32, height: t.space.s32, borderRadius: t.radius.capsule, alignItems: 'center', justifyContent: 'center' },
  // The danger zone: an error-tone edge and heading set deletion apart from everything else on the screen.
  danger: { borderColor: t.color.error, borderWidth: t.stroke.selection, overflow: 'hidden' },
  dangerHead: {
    flexDirection: 'row', alignItems: 'center', gap: t.space.s8, paddingHorizontal: t.space.s16, paddingVertical: t.space.s12,
    backgroundColor: t.color.errorSurface,
  },
  step: {
    gap: t.space.s12, padding: t.space.s16, borderRadius: t.radius.small, borderCurve: 'continuous',
    backgroundColor: t.color.canvas, borderWidth: t.stroke.control, borderColor: t.color.line,
  },
  consequence: { flexDirection: 'row', alignItems: 'flex-start', gap: t.space.s8 },
  checks: { gap: t.space.s4 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: t.space.s8, padding: t.space.s12, borderRadius: t.radius.small },
  receipt: { padding: t.space.s16, gap: t.space.s12, borderStyle: 'dashed', borderColor: t.color.controlBorder },
  ledger: { borderTopWidth: t.stroke.divider, borderTopColor: t.color.line },
  ledgerRow: {
    flexDirection: 'row', alignItems: 'flex-start', gap: t.space.s12, paddingVertical: t.space.s8,
    borderBottomWidth: t.stroke.divider, borderBottomColor: t.color.line,
  },
  ledgerRowStacked: { flexDirection: 'column', gap: t.space.s2 },
  ledgerRowLast: { borderBottomWidth: t.space.s0 },
  ledgerLabel: { flex: 2 },
  ledgerValue: { flex: 3 },
});
