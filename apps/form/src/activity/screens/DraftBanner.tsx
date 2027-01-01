// Draft banner for the root-owned Activity draft: restore an unsaved draft, confirm what we heard, and report a
// save outcome. Copy and actions come from draftBanner(); an unconfirmed save offers only Try again, which replays
// the same command so it cannot save twice. An action that returns a promise shows busy on its own button, blocks
// every banner action until it settles, and shakes the banner if it fails. Arrival is a fade-and-rise (fade only
// under Reduce Motion); urgent outcomes are announced once per phase.
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, StyleSheet, View } from 'react-native';
import { Icon, semanticIcon, type IconName } from '../../features/shared/icons';
import { BusyIndicator } from '../../features/shared/inline';
import { Entrance } from '../../features/shared/motionPrimitives';
import { L, t } from '../../features/shared/tokens';
import { Shake, Txt } from '../../features/shared/ui';
import { ActivityAction } from './controls';
import { draftActionLabel, type DraftBannerAction, type DraftBannerPresentation, type DraftBannerTone } from './presentation';

const TONE: Record<DraftBannerTone, { surface: string; ink: string; icon: IconName | null; text: 'ink' | 'success' | 'warning' | 'error' }> = {
  info: { surface: t.color.selection, ink: t.color.ink, icon: semanticIcon.info, text: 'ink' },
  busy: { surface: t.color.selection, ink: t.color.ink, icon: null, text: 'ink' },
  success: { surface: t.color.successSurface, ink: t.color.success, icon: semanticIcon.success, text: 'success' },
  warning: { surface: t.color.warningSurface, ink: t.color.warning, icon: semanticIcon.warning, text: 'warning' },
  error: { surface: t.color.errorSurface, ink: t.color.error, icon: semanticIcon.error, text: 'error' },
};

const ACTION_ICON: Record<DraftBannerAction, IconName> = {
  retry: semanticIcon.retry, review: 'square-pen', discard: semanticIcon.dismiss, reload: semanticIcon.refresh,
  editPlan: 'calendar', stopListening: 'check',
};

export function DraftBanner({ banner, onAction, testID = 'activity-draft-banner' }: {
  banner: DraftBannerPresentation;
  onAction: (action: DraftBannerAction) => void | Promise<unknown>;
  testID?: string;
}) {
  const tone = TONE[banner.tone];
  const [running, setRunning] = useState<DraftBannerAction | null>(null);
  const [failures, setFailures] = useState(0);
  const mounted = useRef(true);
  useEffect(() => () => { mounted.current = false; }, []);
  useEffect(() => {
    if (banner.urgent) AccessibilityInfo.announceForAccessibility(`${banner.title}. ${banner.text}`);
  }, [banner.phase, banner.urgent, banner.title, banner.text]);

  const run = (action: DraftBannerAction) => {
    if (running) return;
    let pending: unknown;
    try {
      pending = onAction(action);
    } catch {
      setFailures(count => count + 1);
      return;
    }
    if (!pending || typeof (pending as PromiseLike<unknown>).then !== 'function') return;
    setRunning(action);
    Promise.resolve(pending).then(
      () => { if (mounted.current) setRunning(null); },
      () => { if (mounted.current) { setRunning(null); setFailures(count => count + 1); } },
    );
  };

  return (
    <Entrance key={banner.phase} from="up" testID={testID}>
      <Shake trigger={failures || null}>
        <View accessible={false} style={[s.banner, { backgroundColor: tone.surface }]}>
          <View style={s.head} accessible accessibilityRole={banner.urgent ? 'alert' : 'text'} accessibilityLiveRegion={banner.urgent ? 'assertive' : 'polite'}
            accessibilityLabel={[banner.title, banner.text, banner.detail].filter(Boolean).join('. ')}>
            <View style={s.icon}>
              {tone.icon ? <Icon name={tone.icon} size="notice" color={tone.ink} />
                : <BusyIndicator size="notice" color={tone.ink} decorative testID={`${testID}-busy`} />}
            </View>
            <View style={s.copy}>
              <Txt role="bodyStrong" tone={tone.text} testID={`${testID}-title`}>{banner.title}</Txt>
              {banner.text ? <Txt role="body" tone={tone.text} testID={`${testID}-text`}>{banner.text}</Txt> : null}
              {banner.detail ? <Txt role="meta" tone="secondary" testID={`${testID}-detail`}>{banner.detail}</Txt> : null}
            </View>
          </View>
          {banner.actions.length ? (
            <View style={s.actions}>
              {banner.actions.map((action, index) => (
                <ActivityAction key={action} label={draftActionLabel(action)} icon={ACTION_ICON[action]}
                  kind={index === 0 ? 'secondary' : 'plain'} haptic={action === 'discard' ? 'light' : 'selection'}
                  busy={running === action} disabled={running !== null && running !== action}
                  testID={`${testID}-${action}`} onPress={() => run(action)} />
              ))}
            </View>
          ) : null}
        </View>
      </Shake>
    </Entrance>
  );
}

const s = StyleSheet.create({
  banner: { gap: t.space.s12, padding: L.notice.padding, borderRadius: t.radius.notice, borderCurve: 'continuous' },
  head: { flexDirection: 'row', gap: L.notice.iconGap },
  icon: { paddingTop: t.space.s2 },
  copy: { flex: 1, gap: t.space.s4 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', gap: t.space.s8, paddingLeft: L.icon.notice + L.notice.iconGap },
});
