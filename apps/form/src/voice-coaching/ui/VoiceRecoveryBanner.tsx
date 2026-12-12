// Interruption and teardown recovery banner. It states why voice stopped and what was proved: a pending release is
// busy, an unproved release offers no Try again (the exclusive microphone is still held), and a session change
// offers only Close. An action that returns a promise shows busy on its own button and blocks the others.
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, StyleSheet, View } from 'react-native';
import { Icon, semanticIcon, type IconName } from '../../features/shared/icons';
import { BusyIndicator } from '../../features/shared/inline';
import { Entrance } from '../../features/shared/motionPrimitives';
import { L, t } from '../../features/shared/tokens';
import { Shake, Txt } from '../../features/shared/ui';
import { PillAction } from './controls';
import { VOICE_COPY, type RecoveryAction, type RecoveryPresentation, type RecoveryTone } from './presentation';

const TONE: Record<RecoveryTone, { surface: string; ink: string; icon: IconName | null; text: 'ink' | 'warning' | 'error' }> = {
  info: { surface: t.color.selection, ink: t.color.ink, icon: semanticIcon.info, text: 'ink' },
  busy: { surface: t.color.selection, ink: t.color.ink, icon: null, text: 'ink' },
  warning: { surface: t.color.warningSurface, ink: t.color.warning, icon: semanticIcon.warning, text: 'warning' },
  error: { surface: t.color.errorSurface, ink: t.color.error, icon: 'mic-off', text: 'error' },
};
const ACTION: Record<RecoveryAction, { label: string; icon: IconName }> = {
  retry: { label: VOICE_COPY.tryAgain, icon: semanticIcon.retry },
  manual: { label: VOICE_COPY.typeInstead, icon: 'type' },
  close: { label: 'Close', icon: semanticIcon.dismiss },
};

export function VoiceRecoveryBanner({ recovery, onAction, testID = 'voice-recovery' }: {
  recovery: RecoveryPresentation; onAction: (action: RecoveryAction) => void | Promise<unknown>; testID?: string;
}) {
  const tone = TONE[recovery.tone];
  const urgent = recovery.tone === 'warning' || recovery.tone === 'error';
  const [running, setRunning] = useState<RecoveryAction | null>(null);
  const [failures, setFailures] = useState(0);
  const mounted = useRef(true);
  useEffect(() => () => { mounted.current = false; }, []);
  useEffect(() => {
    if (urgent) AccessibilityInfo.announceForAccessibility([recovery.title, recovery.text].filter(Boolean).join('. '));
  }, [urgent, recovery.title, recovery.text]);

  const run = (action: RecoveryAction) => {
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
    <Entrance key={`${recovery.tone}:${recovery.title}`} from="up" testID={testID}>
      <Shake trigger={failures || null}>
        <View style={[s.banner, { backgroundColor: tone.surface }]}>
          <View style={s.head} accessible accessibilityRole={urgent ? 'alert' : 'text'} accessibilityLiveRegion={urgent ? 'assertive' : 'polite'}
            accessibilityLabel={[recovery.title, recovery.text].filter(Boolean).join('. ')}>
            <View style={s.icon}>
              {tone.icon ? <Icon name={tone.icon} size="notice" color={tone.ink} />
                : <BusyIndicator size="notice" color={tone.ink} decorative testID={`${testID}-busy`} />}
            </View>
            <View style={s.copy}>
              <Txt role="bodyStrong" tone={tone.text} testID={`${testID}-title`}>{recovery.title}</Txt>
              {recovery.text ? <Txt role="body" tone={tone.text} testID={`${testID}-text`}>{recovery.text}</Txt> : null}
            </View>
          </View>
          {recovery.actions.length ? (
            <View style={s.actions}>
              {recovery.actions.map((action, index) => (
                <PillAction key={action} label={ACTION[action].label} icon={ACTION[action].icon} kind={index === 0 ? 'secondary' : 'plain'}
                  haptic="selection" busy={running === action} disabled={running !== null && running !== action}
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
