// Gallery preview pages for the feature screens that have no page of their own:
//   ?gallery=1&page=activity-voice      the Activity calendar, and the voice coach's presentational parts
//   ?gallery=1&page=membership-health   Membership (plans, or an active sample member) and Apple Health (before and after connecting)
//   ?gallery=1&page=community-feedback  Community, the feature request board and the bug report flow
// Each frame is the real screen over a synthetic store from `featurePreviewFixtures.ts`, inside the shared preview
// column (device, text size and motion choices; each choice is also a web URL parameter). Every value is invented and
// every "server" answers from memory: nothing is read from an account, sent or kept.
//
// What these pages do not prove: StoreKit, HealthKit, the microphone and speech, the live API, VoiceOver, native
// Dynamic Type, or how the app routes to these screens.
import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { ActivityCalendarScreen } from '../activity/screens';
import type { BugDiagnostics } from '../api/bugIntake';
import type { AppMode } from '../api/domain';
import { CommunityScreen } from '../community/CommunityScreen';
import { BugReportRoute } from '../features/bug-intake';
import { FeatureRequestsRoute } from '../features/feature-board';
import { FoundationProvider } from '../features/shared/foundation';
import { t } from '../features/shared/tokens';
import { BusyIndicator, Gutter, Screen, Section, Subtitle, Title, Txt } from '../features/shared/ui';
import { MembershipScreen } from '../membership/MembershipScreen';
import { StreamingTurnIndicator, TranscriptReview, VoiceLevelRing } from '../voice-coaching/ui';
import { HealthScreen } from '../wearables/HealthScreen';
import {
  ACTIVITY_NOW, GALLERY_GENERATION, GALLERY_MEMBER, galleryActivity, galleryBoard, galleryBugReports, galleryCommunity, galleryHealth,
  galleryHealthNow, galleryKey, galleryMembership,
} from './featurePreviewFixtures';
import {
  PreviewChips, PreviewCommonChips, PreviewPage, previewReduceMotion, usePreviewParams,
  type PreviewDevice, type PreviewMotion, type PreviewText,
} from './GalleryPreview';

/* ---------------- shared pieces ---------------- */

type Base = { text: PreviewText; motion: PreviewMotion; device: PreviewDevice; chrome: '1' | '0' };
const BASE: Base = { text: 'standard', motion: 'system', device: '17', chrome: '1' };
const BASE_ALLOWED: { [K in keyof Base]: readonly string[] } = {
  text: ['standard', 'ax2', 'large'], motion: ['system', 'reduced', 'full'], device: ['17', '17-pro-max'], chrome: ['1', '0'],
};
const options = <V extends string>(labels: Record<V, string>) => (Object.keys(labels) as V[]).map(value => ({ value, label: labels[value] }));
const inert = () => undefined;
const current = () => true;

/**
 * Builds one synthetic store when the frame mounts and releases it when the frame leaves. The value is null until the
 * store is ready; a frame that left first never receives it.
 */
function useFixture<T>(create: () => T | Promise<T>, release?: (value: T) => void): T | null {
  const [value, setValue] = useState<T | null>(null);
  useEffect(() => {
    let live = true;
    let made: T | undefined;
    void Promise.resolve().then(create).then((next) => {
      if (!live) { release?.(next); return; }
      made = next;
      setValue(next);
    }, () => undefined);
    return () => {
      live = false;
      if (made !== undefined) release?.(made);
    };
    // The frame is keyed by its choice, so one mount builds exactly one store.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return value;
}

function Preparing({ title }: { title: string }) {
  return (
    <Screen testID="feature-preview-preparing">
      <Gutter><Title text={title} /></Gutter>
      <Section><BusyIndicator label="Preparing the preview" /></Section>
    </Screen>
  );
}

/* ---------------- Activity and voice ---------------- */

type ActivityScreen = 'calendar' | 'voice';
type Detail = 'basic' | 'advanced';
type ActivityParams = Base & { screen: ActivityScreen; detail: Detail };
const ACTIVITY_SCREEN: Record<ActivityScreen, string> = { calendar: 'Activity calendar', voice: 'Voice coach' };
const DETAIL: Record<Detail, string> = { basic: 'Basic', advanced: 'Advanced' };
const ACTIVITY_DEFAULTS: ActivityParams = { screen: 'calendar', detail: 'basic', ...BASE };
const ACTIVITY_ALLOWED: { [K in keyof ActivityParams]: readonly string[] } = {
  screen: Object.keys(ACTIVITY_SCREEN), detail: Object.keys(DETAIL), ...BASE_ALLOWED,
};
const ACTIVITY_LIMITS = 'Synthetic days, entries and transcript; inert actions. This page doesn’t prove the microphone, speech, VoiceOver or native Dynamic Type.';

function ActivityFrame({ appMode }: { appMode: AppMode }) {
  const consumer = useFixture(galleryActivity, store => { void store.dispose(); });
  if (!consumer) return <Preparing title="Activity" />;
  return (
    <Screen testID="feature-preview-activity">
      <Gutter><Title text="Activity" /></Gutter>
      <Gutter><Subtitle text="Your plan days, and what you recorded on each." /></Gutter>
      <Section>
        <ActivityCalendarScreen consumer={consumer} appMode={appMode} now={() => ACTIVITY_NOW} />
      </Section>
    </Screen>
  );
}

const HEARD = 'How should I warm up before the chest press today?';
const REPLY = 'Start with five easy minutes, then two lighter sets of the press before your first working set.';

function VoiceFrame() {
  return (
    <Screen testID="feature-preview-voice">
      <Gutter><Title text="Voice coach" /></Gutter>
      <Gutter><Subtitle text="The parts of a spoken question: listening, checking what was heard, and the reply." /></Gutter>
      <Section>
        <Txt role="meta" tone="secondary">Listening</Txt>
        <View style={s.voiceRow}>
          <VoiceLevelRing phase="listening" level={0.6} testID="feature-preview-voice-ring" />
          <StreamingTurnIndicator turn="thinking" testID="feature-preview-voice-turn" />
        </View>
      </Section>
      <Section>
        <TranscriptReview mode="confirm" text={HEARD} onConfirm={inert} onRetry={inert} onDiscard={inert} testID="feature-preview-voice-confirm" />
      </Section>
      <Section>
        <TranscriptReview mode="readOnly" text={HEARD} reply={REPLY} testID="feature-preview-voice-reply" />
      </Section>
    </Screen>
  );
}

export function ActivityVoiceGallery() {
  const [params, setParams] = usePreviewParams(ACTIVITY_DEFAULTS, ACTIVITY_ALLOWED);
  const calendar = params.screen === 'calendar';
  return (
    <FoundationProvider scopeKey="activity-voice-gallery" reduceMotion={previewReduceMotion(params.motion)}>
      <PreviewPage id="activity-voice" title="Activity and voice" subtitle="Synthetic days and transcript · nothing is saved or sent" params={params}
        captionLead={calendar ? `${ACTIVITY_SCREEN.calendar} · ${DETAIL[params.detail]}` : ACTIVITY_SCREEN.voice} limits={ACTIVITY_LIMITS}
        controls={(
          <>
            <PreviewChips label="Screen" value={params.screen} options={options(ACTIVITY_SCREEN)} testIDPrefix="activity-voice-gallery-screen"
              onChange={(screen) => setParams({ screen })} />
            <PreviewChips label="Detail" value={params.detail} options={options(DETAIL)} testIDPrefix="activity-voice-gallery-detail"
              onChange={(detail) => setParams({ detail })} />
            <PreviewCommonChips params={params} onChange={setParams} testIDPrefix="activity-voice-gallery" />
          </>
        )}>
        {calendar ? <ActivityFrame key={params.detail} appMode={params.detail} /> : <VoiceFrame />}
      </PreviewPage>
    </FoundationProvider>
  );
}

/* ---------------- Membership and health ---------------- */

type AccountScreen = 'plans' | 'member' | 'health' | 'health-connected';
type AccountParams = Base & { screen: AccountScreen };
const ACCOUNT_SCREEN: Record<AccountScreen, string> = {
  plans: 'Membership plans', member: 'Active member', health: 'Apple Health', 'health-connected': 'Health connected',
};
const ACCOUNT_DEFAULTS: AccountParams = { screen: 'plans', ...BASE };
const ACCOUNT_ALLOWED: { [K in keyof AccountParams]: readonly string[] } = { screen: Object.keys(ACCOUNT_SCREEN), ...BASE_ALLOWED };
const ACCOUNT_LIMITS = 'A placeholder plan and a stand-in Health port; no price, purchase or health value is real. This page doesn’t prove StoreKit, HealthKit, VoiceOver or native Dynamic Type.';

function MembershipFrame({ member }: { member: boolean }) {
  const consumer = useFixture(() => galleryMembership(member), store => store.dispose());
  if (!consumer) return <Preparing title="Membership" />;
  return <MembershipScreen consumer={consumer} accountId={GALLERY_MEMBER.accountId} onBack={inert} />;
}

function HealthFrame({ connected }: { connected: boolean }) {
  const controller = useFixture(() => galleryHealth(connected), store => store.dispose());
  if (!controller) return <Preparing title="Apple Health" />;
  return <HealthScreen controller={controller} onBack={inert} types={['workouts', 'steps', 'sleep']} now={galleryHealthNow} />;
}

export function MembershipHealthGallery() {
  const [params, setParams] = usePreviewParams(ACCOUNT_DEFAULTS, ACCOUNT_ALLOWED);
  const frame: Record<AccountScreen, ReactNode> = {
    plans: <MembershipFrame key="plans" member={false} />,
    member: <MembershipFrame key="member" member />,
    health: <HealthFrame key="health" connected={false} />,
    'health-connected': <HealthFrame key="health-connected" connected />,
  };
  return (
    <FoundationProvider scopeKey="membership-health-gallery" reduceMotion={previewReduceMotion(params.motion)}>
      <PreviewPage id="membership-health" title="Membership and health" subtitle="A placeholder plan and a stand-in Health connection · nothing is bought, read or sent"
        params={params} captionLead={ACCOUNT_SCREEN[params.screen]} limits={ACCOUNT_LIMITS}
        controls={(
          <>
            <PreviewChips label="Screen" value={params.screen} options={options(ACCOUNT_SCREEN)} testIDPrefix="membership-health-gallery-screen"
              onChange={(screen) => setParams({ screen })} />
            <PreviewCommonChips params={params} onChange={setParams} testIDPrefix="membership-health-gallery" />
          </>
        )}>
        {frame[params.screen]}
      </PreviewPage>
    </FoundationProvider>
  );
}

/* ---------------- Community and feedback ---------------- */

type FeedbackScreen = 'community' | 'board' | 'bug';
type FeedbackParams = Base & { screen: FeedbackScreen };
const FEEDBACK_SCREEN: Record<FeedbackScreen, string> = { community: 'Community', board: 'Feature requests', bug: 'Report a problem' };
const FEEDBACK_DEFAULTS: FeedbackParams = { screen: 'community', ...BASE };
const FEEDBACK_ALLOWED: { [K in keyof FeedbackParams]: readonly string[] } = { screen: Object.keys(FEEDBACK_SCREEN), ...BASE_ALLOWED };
const FEEDBACK_LIMITS = 'An invented group, three invented requests and an in-memory report; nothing is posted. This page doesn’t prove the live API, VoiceOver or native Dynamic Type.';
const DIAGNOSTICS: BugDiagnostics = { platform: 'ios', appVersion: '1.0.0', buildNumber: '1', screen: 'settings' };

function CommunityFrame() {
  const community = useFixture(galleryCommunity, store => store.dispose());
  if (!community) return <Preparing title="Community" />;
  return <CommunityScreen community={community} close={inert} newKey={galleryKey} />;
}

function BoardFrame() {
  const [board] = useState(galleryBoard);
  return <FeatureRequestsRoute board={board} sessionGeneration={GALLERY_GENERATION} isCurrentSession={current} close={inert} keyFactory={galleryKey} />;
}

function BugFrame() {
  const resources = useFixture(galleryBugReports);
  if (!resources) return <Preparing title="Report a problem" />;
  return (
    <BugReportRoute resources={resources} sessionGeneration={GALLERY_GENERATION} isCurrentSession={current} close={inert}
      keyFactory={galleryKey} diagnostics={DIAGNOSTICS} />
  );
}

export function CommunityFeedbackGallery() {
  const [params, setParams] = usePreviewParams(FEEDBACK_DEFAULTS, FEEDBACK_ALLOWED);
  const frame: Record<FeedbackScreen, ReactNode> = {
    community: <CommunityFrame key="community" />, board: <BoardFrame key="board" />, bug: <BugFrame key="bug" />,
  };
  return (
    <FoundationProvider scopeKey="community-feedback-gallery" reduceMotion={previewReduceMotion(params.motion)}>
      <PreviewPage id="community-feedback" title="Community and feedback" subtitle="An invented group, board and report · nothing is posted or sent"
        params={params} captionLead={FEEDBACK_SCREEN[params.screen]} limits={FEEDBACK_LIMITS}
        controls={(
          <>
            <PreviewChips label="Screen" value={params.screen} options={options(FEEDBACK_SCREEN)} testIDPrefix="community-feedback-gallery-screen"
              onChange={(screen) => setParams({ screen })} />
            <PreviewCommonChips params={params} onChange={setParams} testIDPrefix="community-feedback-gallery" />
          </>
        )}>
        {frame[params.screen]}
      </PreviewPage>
    </FoundationProvider>
  );
}

const s = StyleSheet.create({
  // Wraps: at an accessibility text size on a narrow phone the turn indicator drops under the ring.
  voiceRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.space.s20, marginTop: t.space.s12 },
});
