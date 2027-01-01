// Membership building blocks on the shared Open Mat primitives: a tone status card, a guarded action that keeps
// its reason visible while unavailable, plan and entitlement cards, and the billing facts panel. Styles come from
// tokens only; motion comes from the shared primitives and follows the live Reduce Motion setting.
import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { Icon, type IconName } from '../features/shared/icons';
import { BusyIndicator } from '../features/shared/inline';
import { LightSurface, surfaceStyle } from '../features/shared/light';
import { Entrance, PressFeedback } from '../features/shared/motionPrimitives';
import { L, t } from '../features/shared/tokens';
import { OutlineAction, PrimaryAction, Txt } from '../features/shared/ui';
import type { ColorRole } from '../variants/a/theme';
import type { ActionView, BillingFact, EntitlementView, MembershipTone, PlanView } from './presentation';

type ToneSpec = { surface: string; icon: IconName; iconColor: string; title: ColorRole; detail: ColorRole };

/** Text sits only on its own tone surface (or selection for neutral tones): every pair is a supported AA pair. */
export const TONE: Readonly<Record<MembershipTone, ToneSpec>> = {
  info: { surface: t.color.selection, icon: 'info', iconColor: t.color.ink, title: 'ink', detail: 'secondary' },
  busy: { surface: t.color.selection, icon: 'loader-circle', iconColor: t.color.secondary, title: 'ink', detail: 'secondary' },
  success: { surface: t.color.successSurface, icon: 'circle-check', iconColor: t.color.success, title: 'success', detail: 'success' },
  warning: { surface: t.color.warningSurface, icon: 'triangle-alert', iconColor: t.color.warning, title: 'warning', detail: 'warning' },
  error: { surface: t.color.errorSurface, icon: 'circle-alert', iconColor: t.color.error, title: 'error', detail: 'error' },
};

/** Remounts on `stateKey` so each new state eases in (a fade only under Reduce Motion). */
export function StateCard({ tone, title, detail, reference, stateKey, testID, children }: {
  tone: MembershipTone; title: string; detail: string; reference?: string | null; stateKey: string; testID?: string; children?: ReactNode;
}) {
  const spec = TONE[tone];
  const urgent = tone === 'warning' || tone === 'error';
  return (
    <Entrance key={stateKey} from="fade">
      <View testID={testID} style={[s.state, { backgroundColor: spec.surface }]}>
        <View accessible accessibilityRole={urgent ? 'alert' : 'text'} accessibilityLiveRegion="polite"
          accessibilityState={tone === 'busy' ? { busy: true } : undefined}
          accessibilityLabel={reference ? `${title}. ${detail} Reference ${reference}.` : `${title}. ${detail}`} style={s.stateRow}>
          <View style={s.stateIcon}>
            {tone === 'busy' ? <BusyIndicator size="notice" color={spec.iconColor} decorative />
              : <Icon name={spec.icon} size={L.icon.notice} color={spec.iconColor} />}
          </View>
          <View style={s.stateText}>
            <Txt role="bodyStrong" tone={spec.title} testID={testID ? `${testID}-title` : undefined}>{title}</Txt>
            <Txt role="meta" tone={spec.detail}>{detail}</Txt>
            {reference ? <Txt role="caption" tone={spec.detail} testID={testID ? `${testID}-reference` : undefined}>{`Reference: ${reference}`}</Txt> : null}
          </View>
        </View>
        {children ? <View style={s.stateActions}>{children}</View> : null}
      </View>
    </Entrance>
  );
}

/** Visible, polite explanation placed directly under an unavailable control (touch users never need a tooltip). */
export function ActionReason({ text, testID }: { text: string; testID?: string }) {
  return (
    <View testID={testID} accessible accessibilityRole="text" accessibilityLabel={text} accessibilityLiveRegion="polite" style={s.reason}>
      <View style={s.reasonIcon}><Icon name="info" size={L.icon.inline} color={t.color.secondary} /></View>
      <Txt role="meta" tone="secondary" style={s.flex}>{text}</Txt>
    </View>
  );
}

/**
 * A primary or outline action driven by one availability decision (the icon shows on outline actions only). Unavailable: the control stays in place with
 * its label, visibly disabled, and the reason shows beneath it. The press handler rechecks availability so a stale
 * frame can never start a blocked operation.
 */
export function GuardedAction({ kind = 'outline', label, view, onPress, loading, icon, testID }: {
  kind?: 'primary' | 'outline'; label: string; view: ActionView; onPress: () => void; loading?: boolean; icon?: IconName; testID: string;
}) {
  if (!view.visible) return null;
  const press = () => { if (view.available && !loading) onPress(); };
  const disabled = !view.available && !loading;
  return (
    <View style={s.guarded}>
      {kind === 'primary'
        ? <PrimaryAction label={label} captureId={testID} onPress={press} disabled={disabled} loading={loading} />
        : <OutlineAction label={label} testID={testID} onPress={press} disabled={disabled} loading={loading} icon={icon} />}
      {disabled && view.reason ? <ActionReason text={view.reason} testID={`${testID}-reason`} /> : null}
    </View>
  );
}

/** One App Store plan as a radio card. Price and terms are Apple's text, shown unmodified. */
export function PlanCard({ plan, selected, disabled, onSelect, index }: {
  plan: PlanView; selected: boolean; disabled: boolean; onSelect: () => void; index: number;
}) {
  return (
    <Entrance index={index} from="up">
      <PressFeedback kind="card" haptic="selection" testID={`membership-plan-${plan.id}`} accessibilityRole="radio"
        accessibilityState={{ checked: selected, disabled }} disabled={disabled}
        accessibilityLabel={`${plan.name}, ${plan.price}, ${plan.kind}`} accessibilityHint={plan.billing}
        onPress={onSelect} style={[s.plan, surfaceStyle('card'), selected && s.planSelected]}>
        <View style={s.planHead}>
          <View style={s.flex}>
            <Txt role="caption" tone="secondary">{plan.kind}</Txt>
            <Txt role="bodyStrong">{plan.name}</Txt>
          </View>
          <View style={[s.radio, selected && s.radioOn]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            {selected ? <Icon name="check" size={L.icon.inline} color={t.color.surface} /> : null}
          </View>
        </View>
        <Txt role="sectionTitle" testID={`membership-plan-${plan.id}-price`}>{plan.price}</Txt>
        {plan.description ? <Txt role="meta" tone="secondary">{plan.description}</Txt> : null}
        <View style={s.planTerms}>
          <Icon name={plan.renews ? 'repeat' : 'check'} size={L.icon.inline} color={t.color.secondary} />
          <Txt role="meta" tone="secondary" style={s.flex}>{plan.billing}</Txt>
        </View>
      </PressFeedback>
    </Entrance>
  );
}

/** Confirmed access with its grants. Rises in with a success glow; a fade only under Reduce Motion. */
export function EntitlementCard({ view, children }: { view: EntitlementView; children?: ReactNode }) {
  return (
    <Entrance from="scale">
      <LightSurface glow="success" testID="membership-entitlement" style={s.entitlement}>
        <View style={s.stateRow}>
          <View style={s.stateIcon}><Icon name="badge-check" size={L.icon.standard} color={t.color.success} /></View>
          <View style={s.stateText}>
            <Txt role="bodyStrong" tone="success" accessibilityRole="header">{view.title}</Txt>
            <Txt role="meta" tone="secondary">{view.detail}</Txt>
          </View>
        </View>
        {view.grants.map(grant => (
          <View key={grant.id} testID={`membership-grant-${grant.id}`} style={s.grant} accessible
            accessibilityLabel={`${grant.title}, ${grant.source}, ${grant.window}`}>
            <Txt role="bodyStrong">{grant.title}</Txt>
            <Txt role="meta" tone="secondary">{`${grant.source} · ${grant.window}`}</Txt>
          </View>
        ))}
        {children}
      </LightSurface>
    </Entrance>
  );
}

export function BillingFacts({ facts }: { facts: readonly BillingFact[] }) {
  return (
    <View testID="membership-billing" style={[s.facts, surfaceStyle('panel')]}>
      {facts.map(fact => (
        <View key={fact.id} testID={`membership-billing-${fact.id}`} style={s.fact}>
          <View style={s.reasonIcon}><Icon name={fact.icon} size={L.icon.inline} color={t.color.ink} /></View>
          <Txt role="meta" style={s.flex}>{fact.text}</Txt>
        </View>
      ))}
    </View>
  );
}

/** Re-renders whenever a subscribe/getState store notifies; reads the snapshot fresh on each render. */
export function useStoreState<T>(store: { subscribe(listener: () => void): () => void; getState(): T } | null, fallback: T): T {
  const [, bump] = useState(0);
  useEffect(() => {
    if (!store) return undefined;
    const off = store.subscribe(() => bump(value => value + 1));
    bump(value => value + 1);
    return off;
  }, [store]);
  return store ? store.getState() : fallback;
}

const s = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  state: { borderRadius: t.radius.notice, borderCurve: 'continuous', padding: L.notice.padding, gap: L.notice.textGap },
  stateRow: { flexDirection: 'row', alignItems: 'flex-start', gap: L.notice.iconGap },
  stateIcon: { marginTop: t.space.s2 },
  stateText: { flex: 1, minWidth: 0, gap: t.space.s4 },
  stateActions: { gap: t.space.s8, marginTop: t.space.s4 },
  reason: { flexDirection: 'row', alignItems: 'flex-start', gap: t.space.s8 },
  reasonIcon: { marginTop: t.space.s2 },
  guarded: { gap: t.space.s8 },
  plan: {
    backgroundColor: t.color.surface, borderRadius: t.radius.message, borderCurve: 'continuous',
    borderWidth: t.stroke.control, borderColor: t.color.controlBorder,
    paddingVertical: L.choice.paddingY, paddingHorizontal: L.choice.paddingX, gap: t.space.s8,
  },
  planSelected: {
    borderWidth: t.stroke.selection, borderColor: t.color.ink, backgroundColor: t.color.selection,
    paddingVertical: L.choice.paddingY - t.stroke.control, paddingHorizontal: L.choice.paddingX - t.stroke.control,
  },
  planHead: { flexDirection: 'row', alignItems: 'flex-start', gap: t.space.s12 },
  planTerms: { flexDirection: 'row', alignItems: 'flex-start', gap: t.space.s8 },
  radio: {
    width: L.choice.indicator, height: L.choice.indicator, borderRadius: t.radius.capsule,
    borderWidth: t.stroke.focus, borderColor: t.color.controlBorder, alignItems: 'center', justifyContent: 'center',
  },
  radioOn: { borderColor: t.color.ink, backgroundColor: t.color.ink },
  entitlement: { gap: t.space.s12 },
  grant: { paddingTop: t.space.s12, borderTopWidth: t.stroke.divider, borderTopColor: t.color.line, gap: t.space.s2 },
  facts: {
    backgroundColor: t.color.atmosphere, borderRadius: t.radius.notice, borderCurve: 'continuous',
    padding: L.notice.padding, gap: t.space.s12,
  },
  fact: { flexDirection: 'row', alignItems: 'flex-start', gap: t.space.s8 },
});
