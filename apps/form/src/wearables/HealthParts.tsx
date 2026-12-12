// Connected Health building blocks on the shared Open Mat primitives: the sync pulse, a freshness track, guarded
// actions whose reason stays visible while unavailable, and the rationale, summary and receipt cards. Styles come
// from tokens only; motion follows the live Reduce Motion setting (the pulse becomes a still dot).
import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { Icon, type IconName } from '../features/shared/icons';
import { BusyIndicator } from '../features/shared/inline';
import { LightSurface } from '../features/shared/light';
import { motionDuration, motionEasing, timingConfig } from '../features/shared/motion';
import { Entrance, ProgressBar } from '../features/shared/motionPrimitives';
import { useReduceMotion } from '../features/shared/motionProvider';
import { L, t } from '../features/shared/tokens';
import { OutlineAction, PrimaryAction, Txt } from '../features/shared/ui';
import type { ColorRole } from '../variants/a/theme';
import type { HealthConnectionState } from './connection';
import type { HealthType } from './model.js';
import {
  HEALTH_PRIVACY_FACTS, HEALTH_TYPE_INFO, type DisconnectReceiptView, type FreshnessView, type HealthActionView, type HealthTone,
  type ImportSummaryView,
} from './presentation';

/** Text tones for content on the page or a surface card; tone text never sits on another tone's surface. */
export const HEALTH_TEXT: Readonly<Record<HealthTone, ColorRole>> = {
  info: 'secondary', busy: 'secondary', success: 'success', warning: 'warning', error: 'error',
};
export const HEALTH_ICON_COLOR: Readonly<Record<HealthTone, string>> = {
  info: t.color.secondary, busy: t.color.secondary, success: t.color.success, warning: t.color.warning, error: t.color.error,
};

/** Re-renders whenever a subscribe/getState store notifies; reads the snapshot fresh on each render. */
export function useHealthState<T>(store: { subscribe(listener: () => void): () => void; getState(): T } | null, fallback: T): T {
  const [, bump] = useState(0);
  useEffect(() => {
    if (!store) return undefined;
    const off = store.subscribe(() => bump(value => value + 1));
    bump(value => value + 1);
    return off;
  }, [store]);
  return store ? store.getState() : fallback;
}

/**
 * Status dot with a breathing halo while a sync runs: the halo grows from the dot to the standard icon size and fades.
 * Reduce Motion, or no sync: a still dot. Decorative; the label beside it carries the state.
 */
export function SyncPulse({ active, color, testID }: { active: boolean; color: string; testID?: string }) {
  const reduce = useReduceMotion();
  const pulse = useSharedValue(0);
  const animate = active && !reduce;
  useEffect(() => {
    cancelAnimation(pulse);
    pulse.value = 0;
    if (!animate) return undefined;
    pulse.value = withRepeat(withTiming(1, timingConfig(motionDuration.highlightFade, false, motionEasing.out)), -1, false);
    return () => cancelAnimation(pulse);
  }, [animate, pulse]);
  const from = L.icon.status / L.icon.standard;
  const halo = useAnimatedStyle(() => ({ opacity: 1 - pulse.value, transform: [{ scale: from + (1 - from) * pulse.value }] }));
  return (
    <View testID={testID} style={s.pulse} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {animate ? <Animated.View testID={testID ? `${testID}-halo` : undefined} style={[s.halo, { backgroundColor: color }, halo]} /> : null}
      <View style={[s.dot, { backgroundColor: color }]} />
    </View>
  );
}

const BANDS: readonly { level: FreshnessView['level']; label: string }[] = [
  { level: 'fresh', label: 'Current' }, { level: 'aging', label: 'Earlier' }, { level: 'stale', label: 'Stale' },
];

/** Three labelled bands with the current one filled; the label, not colour alone, names the band. */
export function FreshnessTrack({ freshness }: { freshness: FreshnessView }) {
  return (
    <View testID="health-freshness-track" style={s.track} accessible accessibilityRole="text"
      accessibilityLabel={`Data freshness: ${freshness.label}`}>
      {BANDS.map(band => {
        const on = band.level === freshness.level;
        return (
          <View key={band.level} style={s.band} testID={`health-band-${band.level}${on ? '-on' : ''}`}>
            <View style={[s.bandBar, on && { backgroundColor: HEALTH_ICON_COLOR[freshness.tone] }]} />
            <Txt role="caption" tone={on ? 'ink' : 'secondary'}>{band.label}</Txt>
          </View>
        );
      })}
    </View>
  );
}

type StateSpec = { surface: string; icon: IconName; iconColor: string; title: ColorRole; detail: ColorRole };

/** Text sits only on its own tone surface (selection for neutral tones), so every pair is a supported AA pair. */
const STATE: Readonly<Record<HealthTone, StateSpec>> = {
  info: { surface: t.color.selection, icon: 'info', iconColor: t.color.ink, title: 'ink', detail: 'secondary' },
  busy: { surface: t.color.selection, icon: 'loader-circle', iconColor: t.color.secondary, title: 'ink', detail: 'secondary' },
  success: { surface: t.color.successSurface, icon: 'circle-check', iconColor: t.color.success, title: 'success', detail: 'success' },
  warning: { surface: t.color.warningSurface, icon: 'triangle-alert', iconColor: t.color.warning, title: 'warning', detail: 'warning' },
  error: { surface: t.color.errorSurface, icon: 'circle-alert', iconColor: t.color.error, title: 'error', detail: 'error' },
};

/** Tone status with title, detail, an optional reference code and recovery actions. Remounts (eases in) on `stateKey`. */
export function HealthStateCard({ tone, title, detail, reference, stateKey, children }: {
  tone: HealthTone; title: string; detail: string; reference?: string | null; stateKey: string; children?: ReactNode;
}) {
  const spec = STATE[tone];
  const urgent = tone === 'warning' || tone === 'error';
  return (
    <Entrance key={stateKey} from="fade">
      <View testID="health-status" style={[s.state, { backgroundColor: spec.surface }]}>
        <View accessible accessibilityRole={urgent ? 'alert' : 'text'} accessibilityLiveRegion="polite"
          accessibilityState={tone === 'busy' ? { busy: true } : undefined}
          accessibilityLabel={reference ? `${title}. ${detail} Reference ${reference}.` : `${title}. ${detail}`} style={s.reason}>
          <View style={s.icon}>
            {tone === 'busy' ? <BusyIndicator size="notice" color={spec.iconColor} decorative />
              : <Icon name={spec.icon} size={L.icon.notice} color={spec.iconColor} />}
          </View>
          <View style={s.stateText}>
            <Txt role="bodyStrong" tone={spec.title} testID="health-status-title">{title}</Txt>
            <Txt role="meta" tone={spec.detail}>{detail}</Txt>
            {reference ? <Txt role="caption" tone={spec.detail} testID="health-status-reference">{`Reference: ${reference}`}</Txt> : null}
          </View>
        </View>
        {children ? <View style={s.guarded}>{children}</View> : null}
      </View>
    </Entrance>
  );
}

/** Visible, polite explanation placed directly under an unavailable control. */
export function HealthReason({ text, testID }: { text: string; testID?: string }) {
  return (
    <View testID={testID} accessible accessibilityRole="text" accessibilityLabel={text} accessibilityLiveRegion="polite" style={s.reason}>
      <View style={s.icon}><Icon name="info" size={L.icon.inline} color={t.color.secondary} /></View>
      <Txt role="meta" tone="secondary" style={s.flex}>{text}</Txt>
    </View>
  );
}

/** One availability decision drives enabled state and reason; the press handler rechecks it at the boundary. */
export function HealthAction({ kind = 'outline', label, view, onPress, loading, icon, testID }: {
  kind?: 'primary' | 'outline'; label: string; view: HealthActionView; onPress: () => void; loading?: boolean; icon?: IconName; testID: string;
}) {
  if (!view.visible) return null;
  const press = () => { if (view.available && !loading) onPress(); };
  const disabled = !view.available && !loading;
  return (
    <View style={s.guarded}>
      {kind === 'primary'
        ? <PrimaryAction label={label} captureId={testID} onPress={press} disabled={disabled} loading={loading} />
        : <OutlineAction label={label} testID={testID} onPress={press} disabled={disabled} loading={loading} icon={icon} />}
      {disabled && view.reason ? <HealthReason text={view.reason} testID={`${testID}-reason`} /> : null}
    </View>
  );
}

export function SyncStatusCard({ state, freshness, action, onSync }: {
  state: HealthConnectionState; freshness: FreshnessView; action: HealthActionView; onSync: () => void;
}) {
  const syncing = state.phase === 'syncing';
  const tone: HealthTone = syncing ? 'busy' : freshness.tone;
  const progress = state.progress;
  const current = progress?.current ? HEALTH_TYPE_INFO[progress.current].label : null;
  return (
    <LightSurface testID="health-sync" style={s.card}>
      <View style={s.head} accessible accessibilityRole="summary" accessibilityLiveRegion="polite"
        accessibilityState={syncing ? { busy: true } : undefined}
        accessibilityLabel={syncing ? `Syncing Apple Health${current ? `, ${current}` : ''}` : `${freshness.label}. ${freshness.detail}`}>
        <SyncPulse active={syncing} color={HEALTH_ICON_COLOR[tone]} testID="health-pulse" />
        <View style={s.flex}>
          <Txt role="bodyStrong" testID="health-freshness-label" tone={tone === 'info' || tone === 'busy' ? 'ink' : HEALTH_TEXT[tone]}>
            {syncing ? 'Syncing Apple Health' : freshness.label}
          </Txt>
          <Txt role="meta" tone="secondary" testID="health-freshness-detail">
            {syncing ? (current ? `Reading ${current}…` : 'Finishing…') : freshness.detail}
          </Txt>
        </View>
        {syncing ? null : <Icon name={freshness.icon} size={L.icon.notice} color={HEALTH_ICON_COLOR[tone]} />}
      </View>
      {syncing && progress ? (
        <ProgressBar progress={progress.total ? progress.done / progress.total : 0} height={t.space.s8}
          accessibilityLabel={`Synced ${progress.done} of ${progress.total} types`} testID="health-sync-progress" />
      ) : <FreshnessTrack freshness={freshness} />}
      <HealthAction kind="primary" label="Sync now" view={action} loading={syncing} onPress={onSync} testID="health-sync-now" />
    </LightSurface>
  );
}

export function PermissionRationaleCard({ types, accessRequested, children }: {
  types: readonly HealthType[]; accessRequested: boolean; children?: ReactNode;
}) {
  return (
    <LightSurface testID="health-rationale" style={s.card}>
      {types.map((type, index) => {
        const info = HEALTH_TYPE_INFO[type];
        return (
          <Entrance key={type} index={index}>
            <View style={s.typeRow} testID={`health-type-${type}`} accessible accessibilityLabel={`${info.label}. ${info.detail}`}>
              <View style={s.badge}><Icon name={info.icon} size={L.icon.inline} color={t.color.ink} /></View>
              <View style={s.flex}>
                <Txt role="bodyStrong">{info.label}</Txt>
                <Txt role="meta" tone="secondary">{info.detail}</Txt>
              </View>
            </View>
          </Entrance>
        );
      })}
      <View style={s.facts} testID="health-privacy">
        {HEALTH_PRIVACY_FACTS.map(fact => (
          <View key={fact.id} style={s.reason} testID={`health-privacy-${fact.id}`}>
            <View style={s.icon}><Icon name={fact.icon} size={L.icon.inline} color={t.color.ink} /></View>
            <Txt role="meta" style={s.flex}>{fact.text}</Txt>
          </View>
        ))}
      </View>
      {accessRequested ? (
        <Txt role="meta" tone="secondary" testID="health-access-note">
          Access reviewed. To change it, open Settings › Health › Data Access & Devices › Form.
        </Txt>
      ) : null}
      {children}
    </LightSurface>
  );
}

export function ImportSummaryCard({ view, stateKey }: { view: ImportSummaryView; stateKey: string }) {
  return (
    <Entrance key={stateKey} from="up">
      <LightSurface testID="health-summary" style={s.card}>
        <Txt role="bodyStrong" accessibilityRole="header" testID="health-summary-title">{view.title}</Txt>
        <Txt role="meta" tone="secondary">{view.detail}</Txt>
        {view.rows.map((row, index) => (
          <Entrance key={row.type} index={index} from="fade">
            <View style={s.summaryRow} testID={`health-summary-${row.type}`} accessible accessibilityLabel={`${row.label}: ${row.status}`}>
              <Icon name={row.icon} size={L.icon.inline} color={t.color.secondary} />
              <Txt role="body" style={s.flex}>{row.label}</Txt>
              <Icon name={row.statusIcon} size={L.icon.inline} color={HEALTH_ICON_COLOR[row.tone]} />
              <Txt role="meta" tone={HEALTH_TEXT[row.tone]} testID={`health-summary-${row.type}-status`}>{row.status}</Txt>
            </View>
          </Entrance>
        ))}
      </LightSurface>
    </Entrance>
  );
}

export function DisconnectReceipt({ view }: { view: DisconnectReceiptView }) {
  return (
    <Entrance from="scale">
      <LightSurface glow="success" testID="health-disconnect-receipt" style={s.card}>
        <View style={s.head}>
          <Icon name="circle-check" size={L.icon.standard} color={t.color.success} />
          <View style={s.flex}>
            <Txt role="bodyStrong" tone="success" accessibilityRole="header">{view.title}</Txt>
            <Txt role="meta" tone="secondary">{view.detail}</Txt>
            <Txt role="caption" tone="secondary" testID="health-disconnect-receipt-at">{view.at}</Txt>
          </View>
        </View>
        <Txt role="meta" tone="secondary">Apple Health itself and its permissions are unchanged; manage them in Settings › Health.</Txt>
      </LightSurface>
    </Entrance>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  state: { borderRadius: t.radius.notice, borderCurve: 'continuous', padding: L.notice.padding, gap: L.notice.textGap },
  stateText: { flex: 1, minWidth: 0, gap: t.space.s4 },
  card: { gap: t.space.s12 },
  head: { flexDirection: 'row', alignItems: 'center', gap: t.space.s12 },
  pulse: { width: L.icon.standard, height: L.icon.standard, alignItems: 'center', justifyContent: 'center' },
  halo: { position: 'absolute', width: L.icon.standard, height: L.icon.standard, borderRadius: t.radius.capsule },
  dot: { width: L.icon.status, height: L.icon.status, borderRadius: t.radius.capsule },
  track: { flexDirection: 'row', gap: t.space.s8 },
  band: { flex: 1, gap: t.space.s4 },
  bandBar: { height: t.space.s4, borderRadius: t.radius.capsule, backgroundColor: t.color.line },
  reason: { flexDirection: 'row', alignItems: 'flex-start', gap: t.space.s8 },
  icon: { marginTop: t.space.s2 },
  guarded: { gap: t.space.s8 },
  typeRow: { flexDirection: 'row', alignItems: 'flex-start', gap: t.space.s12 },
  badge: {
    width: L.icon.standard + t.space.s8, height: L.icon.standard + t.space.s8, borderRadius: t.radius.capsule,
    backgroundColor: t.color.selection, alignItems: 'center', justifyContent: 'center',
  },
  facts: { gap: t.space.s8, paddingTop: t.space.s12, borderTopWidth: t.stroke.divider, borderTopColor: t.color.line },
  summaryRow: { flexDirection: 'row', alignItems: 'center', gap: t.space.s8, minHeight: L.frame.minimumTarget },
});
