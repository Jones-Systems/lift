// Gallery page for Onboarding v3 (web: ?gallery=1&page=onboarding-v3). It mounts the real `OnboardingV3` against an
// in-memory synthetic server and in-memory device stores, and the real `AuthFlow` for Save over a transport whose
// `fetch` always throws. Nothing is sent, nothing is stored on the device, and no real account is involved.
//
// Text size and motion change live, without a remount. Screen, Restart and Continue remount the flow; the plan
// result and the build pace are read when the flow next mounts. The page mounts the foundation provider locally,
// as the other gallery pages do; product screens never mount the text-size override or the motion override.
//
// What this does not prove: haptics (web is a no-op), VoiceOver, spring feel and frame time, native Dynamic Type,
// real sign-in and real server behavior. The device pass owns those.
import { useCallback, useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AuthFlow } from '../../../auth/AuthFlow';
import { FoundationProvider } from '../../../shared/foundation';
import { t } from '../../../shared/tokens';
import { ContinuityTarget, PlainAction, Txt } from '../../../shared/ui';
import {
  PREVIEW_DEVICES, PREVIEW_MOTION_LABEL, PREVIEW_TEXT_LABEL, PreviewChips, PreviewDeviceColumn, usePreviewParams,
  type PreviewDevice, type PreviewMotion, type PreviewText,
} from '../../../../gallery/GalleryPreview';
import { createFlowRecorder, DRAFT_KEY, type FlowRecorder } from '../../draft';
import type { OnboardingScreenV2 } from '../../flow';
import { OnboardingV3, type OnboardingDone } from '../OnboardingV3';
import {
  GALLERY_CAPABILITIES, GALLERY_EXERCISES, GALLERY_NOW, GALLERY_SCREENS, createGalleryServer, galleryAuthResources, galleryDraftAt,
  galleryMountFor, galleryStores, type GalleryMount, type GalleryOutcome, type GalleryPace, type GalleryScreen, type GalleryStart,
  type GalleryStores,
} from './galleryFixtures';

/* ---------------- the page's choices ---------------- */

type Params = {
  screen: GalleryScreen; text: PreviewText; motion: PreviewMotion; device: PreviewDevice;
  plan: GalleryOutcome; pace: GalleryPace; start: GalleryStart; chrome: '1' | '0';
};
const DEFAULTS: Params = { screen: 'welcome', text: 'standard', motion: 'system', device: '17', plan: 'plan', pace: 'staged', start: 'ok', chrome: '1' };
const ALLOWED: { [K in keyof Params]: readonly string[] } = {
  screen: GALLERY_SCREENS.map(screen => screen.id),
  text: ['standard', 'ax2', 'large'],
  motion: ['system', 'reduced', 'full'],
  device: ['17', '17-pro-max'],
  plan: ['plan', 'source', 'unavailable', 'unknown', 'existing'],
  pace: ['staged', 'instant'],
  start: ['ok', 'unknown', 'failed', 'conflict', 'off'],
  chrome: ['1', '0'],
};

const TEXT_OPTIONS = (Object.keys(PREVIEW_TEXT_LABEL) as PreviewText[]).map(value => ({ value, label: PREVIEW_TEXT_LABEL[value] }));
const MOTION_OPTIONS = (Object.keys(PREVIEW_MOTION_LABEL) as PreviewMotion[]).map(value => ({ value, label: PREVIEW_MOTION_LABEL[value] }));
const PLAN_OPTIONS: readonly { value: GalleryOutcome; label: string }[] = [
  { value: 'plan', label: 'Plan built' },
  { value: 'source', label: 'Source plan' },
  { value: 'unavailable', label: 'Unavailable' },
  { value: 'unknown', label: 'Can’t confirm a row' },
  { value: 'existing', label: 'Existing plan' },
];
const PACE_OPTIONS: readonly { value: GalleryPace; label: string }[] = [{ value: 'staged', label: 'Staged' }, { value: 'instant', label: 'Instant' }];
const START_OPTIONS: readonly { value: GalleryStart; label: string }[] = [
  { value: 'ok', label: 'Works' },
  { value: 'unknown', label: 'Can’t confirm' },
  { value: 'failed', label: 'Fails' },
  { value: 'conflict', label: 'Plan archived' },
  { value: 'off', label: 'Not offered' },
];

/** Windows at least this wide put the controls beside the device; narrower ones stack them above it. */
const WIDE_WINDOW = 900;
const CONTROLS_WIDTH = 360;
const MAX_EVENTS = 6;

const NARROW_NOTE = 'This window is narrower than the device; the preview fills the width.';
const SCALE_NOTE = 'Text size is emulated on web. Text fields and sheets don’t scale; check them on a device.';
const LIMITS_NOTE = 'This page doesn’t prove haptics, VoiceOver, spring feel, native Dynamic Type or real server behavior.';
const STAND_IN_NOTE = 'Gallery stand-in. In the app, the workout screen opens here.';
const STAND_IN_CAPTION = 'The screen above is a stand-in for the workout screen, so the Ready card’s flight has somewhere to land. It is not the real screen.';

/* ---------------- mounting ---------------- */

/** One mount of the flow: how it starts, and the device stores it runs on. A new `id` remounts it. */
type Mount = { id: number; screen: GalleryScreen; plan: GalleryMount; start: GalleryStart; stores: GalleryStores };

/**
 * Plans a mount. Without `reuse` it gets fresh in-memory stores, seeded with the screen's synthetic draft; with it
 * (Continue as Rowan) the flow runs on the same stores, so the draft saved at Save is what resumes.
 */
function mountAt(id: number, screen: GalleryScreen, controls: { plan: GalleryOutcome; pace: GalleryPace; start: GalleryStart }, reuse?: GalleryStores): Mount {
  const plan = galleryMountFor(screen, controls);
  const stores = reuse ?? galleryStores();
  // The memory port stores on the call, so the draft is there before the flow's first read.
  if (!reuse && plan.draftScreen) void stores.drafts.save(galleryDraftAt(plan.draftScreen)).catch(() => undefined);
  return { id, screen, plan, start: controls.start, stores };
}

type GalleryEvent = { id: number; text: string };
/** The plan Start handed over: the stand-in's title and the id its continuity target answers to. */
type StandIn = { planId: string; planName: string };

export function OnboardingV3Gallery() {
  const [params, setParams] = usePreviewParams(DEFAULTS, ALLOWED);
  return (
    <FoundationProvider scopeKey="onboarding-v3-gallery" reduceMotion={params.motion === 'system' ? undefined : params.motion === 'reduced'}>
      <Page params={params} setParams={setParams} />
    </FoundationProvider>
  );
}

function Page({ params, setParams }: { params: Params; setParams: (patch: Partial<Params>) => void }) {
  const window = useWindowDimensions();
  const narrow = window.width < WIDE_WINDOW;
  const chrome = params.chrome === '1';
  const [mount, setMount] = useState<Mount>(() => mountAt(0, params.screen, params));
  /** The screen the flow reports it is on, so Continue as Rowan shows whenever Save is up. */
  const [live, setLive] = useState<OnboardingScreenV2 | null>(null);
  const [events, setEvents] = useState<GalleryEvent[]>([]);
  /** Set when Start handed the workout over: the device column then shows the stand-in instead of the flow. */
  const [standIn, setStandIn] = useState<StandIn | null>(null);
  const eventId = useRef(0);
  const [authResources] = useState(galleryAuthResources);

  const log = useCallback((text: string) => {
    setEvents(list => [{ id: ++eventId.current, text }, ...list].slice(0, MAX_EVENTS));
  }, []);
  const remount = (screen: GalleryScreen) => { setLive(null); setStandIn(null); setMount(previous => mountAt(previous.id + 1, screen, params)); };
  const chooseScreen = (screen: GalleryScreen) => { setParams({ screen }); remount(screen); };
  const continueSignedIn = () => {
    setParams({ screen: 'building' });
    setLive(null);
    setMount(previous => {
      // The Save mount stored its draft as it left; seed one only if nothing is there.
      if (!previous.stores.port.items.has(DRAFT_KEY)) void previous.stores.drafts.save(galleryDraftAt('save')).catch(() => undefined);
      return mountAt(previous.id + 1, 'building', params, previous.stores);
    });
  };

  const screenLabel = GALLERY_SCREENS.find(screen => screen.id === params.screen)?.label ?? params.screen;
  const caption = `${screenLabel} · ${PREVIEW_TEXT_LABEL[params.text]} · ${PREVIEW_MOTION_LABEL[params.motion]} · ${PREVIEW_DEVICES[params.device].label}`;

  const device = (
    <PreviewDeviceColumn testID="onboarding-v3-gallery-device-column" device={params.device} text={params.text} fill={!chrome}
      width={chrome && narrow ? window.width - 2 * t.space.s16 : undefined}>
      {standIn
        ? <GalleryWorkoutStandIn stand={standIn} onBack={() => remount('ready')} />
        : <FlowHost key={mount.id} mount={mount} authResources={authResources} onLive={setLive} log={log} onStartedWorkout={setStandIn}
            onSignInInstead={() => { log('onSignInInstead'); chooseScreen('welcome'); }} />}
    </PreviewDeviceColumn>
  );
  if (!chrome) return <View testID="onboarding-v3-gallery" style={s.fill}>{device}</View>;

  const header = (
    <View style={s.header}>
      <View style={s.headerText}>
        <Txt role="sectionTitle" accessibilityRole="header">Onboarding v3</Txt>
        <Txt role="meta" tone="secondary">Synthetic account · nothing is saved or sent</Txt>
      </View>
      <PlainAction label="Restart" captureId="onboarding-v3-gallery-restart" chevron={null} onPress={() => remount(params.screen)} />
    </View>
  );
  const controls = (
    <View testID="onboarding-v3-gallery-controls" style={s.controls}>
      <PreviewChips label="Screen" value={params.screen} testIDPrefix="onboarding-v3-gallery-screen" onChange={chooseScreen}
        options={GALLERY_SCREENS.map(screen => ({ value: screen.id, label: screen.label }))} />
      {mount.plan.identity === 'guest' && live === 'save'
        ? <PlainAction label="Continue as Rowan" captureId="onboarding-v3-gallery-continue" chevron={null} onPress={continueSignedIn} />
        : null}
      <PreviewChips label="Text size" value={params.text} options={TEXT_OPTIONS} testIDPrefix="onboarding-v3-gallery-text"
        onChange={text => setParams({ text })} />
      <PreviewChips label="Motion" value={params.motion} options={MOTION_OPTIONS} testIDPrefix="onboarding-v3-gallery-motion"
        onChange={motion => setParams({ motion })} />
      <PreviewChips label="Device" value={params.device} testIDPrefix="onboarding-v3-gallery-device" onChange={next => setParams({ device: next })}
        options={(Object.keys(PREVIEW_DEVICES) as PreviewDevice[]).map(value => ({ value, label: PREVIEW_DEVICES[value].label, disabled: narrow }))}
        description={narrow ? NARROW_NOTE : undefined} />
      <PreviewChips label="Plan result" value={params.plan} options={PLAN_OPTIONS} testIDPrefix="onboarding-v3-gallery-plan"
        onChange={plan => setParams({ plan })} />
      <PreviewChips label="Build pace" value={params.pace} options={PACE_OPTIONS} testIDPrefix="onboarding-v3-gallery-pace"
        onChange={pace => setParams({ pace })} />
      <PreviewChips label="Start" value={params.start} options={START_OPTIONS} testIDPrefix="onboarding-v3-gallery-start"
        onChange={start => setParams({ start })} />
      <View style={s.divider} />
      <View style={s.events}>
        <Txt role="meta" tone="secondary">Events</Txt>
        <View testID="onboarding-v3-gallery-events" style={s.events}>
          {events.length
            ? events.map(event => <Txt key={event.id} role="meta" tone="secondary">{event.text}</Txt>)
            : <Txt role="meta" tone="secondary">Nothing has been reported yet.</Txt>}
        </View>
      </View>
    </View>
  );
  const stage = (
    <View style={s.stage}>
      {device}
      <View style={s.captions}>
        <Txt role="meta" tone="secondary" testID="onboarding-v3-gallery-caption">{caption}</Txt>
        {params.text === 'standard' ? null : <Txt role="meta" tone="secondary" testID="onboarding-v3-gallery-caption-scale">{SCALE_NOTE}</Txt>}
        {standIn ? <Txt role="meta" tone="secondary" testID="onboarding-v3-gallery-caption-stand-in">{STAND_IN_CAPTION}</Txt> : null}
        <Txt role="meta" tone="secondary" testID="onboarding-v3-gallery-limits">{LIMITS_NOTE}</Txt>
      </View>
    </View>
  );

  if (narrow) {
    return (
      <ScrollView testID="onboarding-v3-gallery" contentContainerStyle={s.narrowContent}>
        {header}
        {controls}
        {stage}
      </ScrollView>
    );
  }
  return (
    <View testID="onboarding-v3-gallery" style={s.page}>
      {header}
      <View style={s.split}>
        <ScrollView style={s.controlsColumn} contentContainerStyle={s.columnContent}>{controls}</ScrollView>
        <ScrollView style={s.fill} contentContainerStyle={s.stageContent}>{stage}</ScrollView>
      </View>
    </View>
  );
}

/* ---------------- the flow ---------------- */

/** The real flow for one mount: its own synthetic server, and the device stores the page gave it. */
function FlowHost({ mount, authResources, onLive, log, onSignInInstead, onStartedWorkout }: {
  mount: Mount;
  authResources: ReturnType<typeof galleryAuthResources>;
  onLive: (screen: OnboardingScreenV2) => void;
  log: (text: string) => void;
  onSignInInstead: () => void;
  onStartedWorkout: (stand: StandIn) => void;
}) {
  const { plan, stores } = mount;
  const [server] = useState(() => createGalleryServer({ outcome: plan.outcome, pace: plan.pace, start: mount.start }));
  useEffect(() => () => server.dispose(), [server]);
  const signedIn = plan.identity === 'signed-in';
  const [account] = useState(() => (signedIn ? server.account() : null));
  const [newKey] = useState(() => { let n = 0; return () => `gallery-key-${++n}`; });
  // The recorder is the flow's one report of the step it is on; it records no answer and sends nothing.
  const [recorder] = useState<FlowRecorder>(() => {
    const base = createFlowRecorder();
    return { ...base, stepViewed: step => { base.stepViewed(step); onLive(step); } };
  });
  return (
    <OnboardingV3 mode={signedIn ? 'signed-in-resume' : 'fresh'} account={account} resources={signedIn ? server.resources : null}
      isCurrentSession={() => true} drafts={stores.drafts} commitments={stores.commitments} handoffs={stores.handoffs}
      storedFirstPlanCommand={signedIn ? server.storedFirstPlanCommand : undefined} schedule={signedIn ? server.schedule : undefined}
      firstWorkout={signedIn ? server.firstWorkout : undefined}
      exercises={GALLERY_EXERCISES} metrics={recorder} now={() => GALLERY_NOW} locale="en-US" newKey={newKey}
      renderSave={({ onBack, prefillName }) => (
        <AuthFlow resources={authResources} capabilities={GALLERY_CAPABILITIES} notice={null} variant="save-plan"
          prefillName={prefillName} onBack={onBack} onAuthenticated={() => undefined} onRetryCapabilities={() => undefined} />
      )}
      onSignInInstead={onSignInInstead}
      onUnauthenticated={() => log('onUnauthenticated')}
      onAccount={next => log(`onAccount · name ${next.profile.name}`)}
      onDone={(result: OnboardingDone) => {
        log(`onDone · next ${result.next} · plan ${result.plan?.id ?? 'none'}${result.next === 'start-workout' ? ` · session ${result.session.id}` : ''}`);
        if (result.next === 'start-workout') onStartedWorkout({ planId: result.plan.id, planName: result.plan.name });
      }} />
  );
}

/**
 * Where Start's workout would open. It exists only so the Ready card's head can be seen flying to a plan-name line
 * that carries the same continuity id as the real workout screen; it is not that screen.
 */
function GalleryWorkoutStandIn({ stand, onBack }: { stand: StandIn; onBack: () => void }) {
  const insets = useSafeAreaInsets();
  return (
    <View testID="onboarding-v3-gallery-stand-in" style={[s.standIn, { paddingTop: insets.top + t.space.s24 }]}>
      <ContinuityTarget id={`today-workout:${stand.planId}`} testID="onboarding-v3-gallery-stand-in-target">
        <Txt role="pageTitle" accessibilityRole="header" testID="onboarding-v3-gallery-stand-in-title">{stand.planName}</Txt>
      </ContinuityTarget>
      <Txt role="meta" tone="secondary" testID="onboarding-v3-gallery-stand-in-note">{STAND_IN_NOTE}</Txt>
      <PlainAction label="Back to Ready" captureId="onboarding-v3-gallery-stand-in-back" chevron={null} onPress={onBack} />
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  page: { flex: 1, paddingTop: t.space.s24, gap: t.space.s16 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: t.space.s16, paddingHorizontal: t.space.s24 },
  headerText: { flex: 1, gap: t.space.s4 },
  split: { flex: 1, flexDirection: 'row', borderTopWidth: t.stroke.divider, borderTopColor: t.color.line },
  controlsColumn: { width: CONTROLS_WIDTH, flexGrow: 0, borderRightWidth: t.stroke.divider, borderRightColor: t.color.line },
  columnContent: { padding: t.space.s24 },
  controls: { gap: t.space.s16 },
  divider: { height: t.stroke.divider, backgroundColor: t.color.line },
  events: { gap: t.space.s4 },
  stageContent: { alignItems: 'center', padding: t.space.s24 },
  stage: { alignItems: 'center', gap: t.space.s12 },
  captions: { alignItems: 'center', gap: t.space.s4 },
  standIn: { flex: 1, padding: t.space.s24, gap: t.space.s12 },
  narrowContent: { padding: t.space.s16, paddingTop: t.space.s24, gap: t.space.s24 },
});
