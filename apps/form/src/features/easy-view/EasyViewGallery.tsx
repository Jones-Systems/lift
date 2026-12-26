// Gallery page for Big view: `?gallery=1&page=easy-to-see&chrome=0&approach=bold&screen=workout`. Three ways of showing the
// same screens with less to look at, and Open Mat as it is now for comparison. Everything is invented; nothing is sent. When
// another page frames this one it is told which screen is up, by name only.
import { useEffect, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import { PREVIEW_DEVICES, PREVIEW_MOTION_OPTIONS, PREVIEW_TEXT_OPTIONS, PreviewChips, PreviewCommonChips, PreviewPage, previewReduceMotion, usePreviewParams, type PreviewBaseParams, type PreviewDevice } from '../../gallery/GalleryPreview';
import type { ScreenId } from '../../types';
import OpenMat from '../../variants/a';
import { SimulatedChrome } from '../../variants/a/frame';
import { TextScaleOverride } from '../../variants/a/theme';
import { MotionProvider } from '../shared/motionProvider';
import { BigAndBold } from './BigAndBold';
import { BackToBig, Choose, More } from './Choosing';
import { ez, ezSize } from './easytokens';
import { SCREEN_NAME, SCREENS, useFlow, type EasyScreen } from './flow';
import { OneAtATime } from './OneAtATime';
import { Say } from './Say';
import { TapToOpen } from './TapToOpen';

export const APPROACHES = { turns: { label: 'One at a time', View: OneAtATime }, bold: { label: 'Big and bold', View: BigAndBold }, folds: { label: 'Tap to open', View: TapToOpen } } as const;
export type Approach = keyof typeof APPROACHES;
const EXERCISES = ['1', '2', '3', '4', '5'] as const;
type Params = PreviewBaseParams & { approach: Approach | 'standard'; screen: EasyScreen; /** `max` is the iPhone's largest text size. */ size: 'device' | 'max'; exercise: (typeof EXERCISES)[number] };
const DEFAULTS: Params = { approach: 'bold', screen: 'today', size: 'device', exercise: '1', text: 'standard', motion: 'system', device: '17', chrome: '1' };
const ALLOWED: { [K in keyof Params]: readonly string[] } = {
  approach: [...Object.keys(APPROACHES), 'standard'], screen: SCREENS, size: ['device', 'max'], exercise: EXERCISES,
  text: PREVIEW_TEXT_OPTIONS.map(({ value }) => value), motion: PREVIEW_MOTION_OPTIONS.map(({ value }) => value),
  device: Object.keys(PREVIEW_DEVICES) as PreviewDevice[], chrome: ['1', '0'],
};
const PREFIX = 'easy-to-see-gallery';
/** Body text is 53 points instead of 17 at the largest accessibility size. */
export const LARGEST_TEXT = 53 / 17;
const NOTE_MS = 4000;

function useNamedScreen(screen: string) {
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined' || window.parent === window) return;
    window.parent.postMessage({ type: 'form-preview:screen', screen }, '*');
  }, [screen]);
}

export function EasyViewGallery() {
  const [params, setParams] = usePreviewParams(DEFAULTS, ALLOWED);
  const phone = params.approach === 'standard' ? <Standard key={params.screen} screen={params.screen} />
    : <Phone key={`${params.approach}:${params.exercise}`} exercise={Number(params.exercise) - 1} approach={params.approach} initial={params.screen} onScreen={(screen) => setParams({ screen })} />;
  return (
    <PreviewPage id="easy-to-see" title="Big view" subtitle="Three easier ways to see the same screens · invented training" params={params}
      captionLead={params.approach === 'standard' ? 'Standard view' : APPROACHES[params.approach].label} limits="Invented training. Haptics, VoiceOver and the iPhone’s own text sizes need a device."
      controls={(
        <>
          <PreviewChips label="Approach" value={params.approach} testIDPrefix={`${PREFIX}-approach`} onChange={(approach) => setParams({ approach })}
            options={[...(Object.keys(APPROACHES) as Approach[]).map((value) => ({ value, label: APPROACHES[value].label })), { value: 'standard' as const, label: 'Standard view' }]} />
          <PreviewCommonChips params={params} onChange={setParams} testIDPrefix={PREFIX} />
        </>
      )}>
      <MotionProvider reduceMotion={previewReduceMotion(params.motion)}>
        {params.size === 'max' ? <TextScaleOverride fontScale={LARGEST_TEXT}>{phone}</TextScaleOverride> : phone}
      </MotionProvider>
    </PreviewPage>
  );
}

function Phone({ approach, exercise, initial, onScreen }: { approach: Approach; exercise: number; initial: EasyScreen; onScreen: (screen: EasyScreen) => void }) {
  const flow = useFlow(initial, exercise);
  const [standard, setStandard] = useState<EasyScreen | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const { View: Screens } = APPROACHES[approach];
  useNamedScreen(standard ? `${SCREEN_NAME[standard]}, standard view` : SCREEN_NAME[flow.screen]);
  // Reported once per change of screen; the reporter itself is new on every render.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { onScreen(flow.screen); }, [flow.screen]);
  useEffect(() => {
    if (!note) return undefined;
    const timer = setTimeout(() => setNote(null), NOTE_MS);
    return () => clearTimeout(timer);
  }, [note]);
  if (standard) return <View style={s.fill}><Standard screen={standard} silent /><BackToBig onPress={() => { setStandard(null); flow.go('today'); }} /></View>;
  return (
    <View testID="easy-to-see-phone" style={s.phone}>
      {flow.screen === 'choose' ? <Choose flow={flow} onUse={() => setStandard('today')} /> : flow.screen === 'more' ? <More flow={flow} onNote={setNote} /> : <Screens flow={flow} />}
      {note ? <View style={s.note} accessibilityLiveRegion="polite"><Say tone="white">{note}</Say></View> : null}
      <SimulatedChrome />
    </View>
  );
}

/** Open Mat today, opened on the same moment. It draws its own status bar and safe areas on web, so ours are set aside. */
const STANDARD: Partial<Record<EasyScreen, { screen: ScreenId; state?: string }>> = {
  today: { screen: 'today' }, workout: { screen: 'workout' }, count: { screen: 'workout' }, rest: { screen: 'workout', state: 'resting' }, finish: { screen: 'workout', state: 'finish-review' },
  progress: { screen: 'progress' }, history: { screen: 'progress', state: 'history' },
};
function Standard({ screen, silent = false }: { screen: EasyScreen; silent?: boolean }) {
  const at = STANDARD[screen] ?? { screen: 'today' as const };
  const [tab, setTab] = useState<string | null>(null);
  return (
    <View style={s.fill}>
      {silent ? null : <Named screen={tab ? tab[0].toUpperCase() + tab.slice(1) : SCREEN_NAME[screen]} />}
      <SafeAreaInsetsContext.Provider value={NONE}><OpenMat initialScreen={at.screen} initialState={at.state} onScreenChange={setTab} /></SafeAreaInsetsContext.Provider>
    </View>
  );
}
const NONE = { top: 0, bottom: 0, left: 0, right: 0 };
function Named({ screen }: { screen: string }) { useNamedScreen(screen); return null; }

const s = StyleSheet.create({
  fill: { flex: 1 },
  phone: { flex: 1, overflow: 'hidden', backgroundColor: ez.paper },
  note: { position: 'absolute', left: ezSize.gutter, right: ezSize.gutter, bottom: ezSize.tabs + ezSize.step, padding: ezSize.gutter, borderRadius: ezSize.card, backgroundColor: ez.ink },
});
