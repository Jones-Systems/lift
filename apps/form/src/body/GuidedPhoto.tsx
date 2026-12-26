import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { CM_PER_IN } from '../features/onboarding/model';
import { useAnnounce } from '../features/shared/announce';
import { t } from '../features/shared/tokens';
import {
  ChoiceRow, Choices, Eyebrow, Fields, Gutter, Nav, PlainAction, Screen, Section, Segmented, StepFooter, StepperField, Subtitle,
  Title, Txt, WaitText,
} from '../features/shared/ui';
import { useTextScale } from '../variants/a/theme';
import { CAMERA_LIMIT_MS, PHOTO_LIMIT_MS } from './capture';
import type {
  CaptureChoiceSource, CaptureCloseReason, CapturePreview, CaptureView, PhotoAnalysisConsent, PhotoAnalysisResult,
  PhotoCaptureLifecycle, PhotoCapturePreviewRenderer,
} from './capture';
import type { HeightUnit, SavedHeight } from './capture/savedHeight';
import { scan } from './capture/tokens';
import { useAttached } from './capture/useAttached';
import { useScreenReader } from './capture/useScreenReader';
import { GuidedPhotoLive } from './GuidedPhotoLive';
import type { PhotoBinding } from './qualifiedCapture';
import { LENGTH_AVERAGES } from './scan/bodyScan';

type Props = {
  lifecycle: PhotoCaptureLifecycle;
  Preview: PhotoBinding['Preview'];
  Live: PhotoBinding['Live'];
  /** The views this scan takes. Front only works too: screens, words, consent and analysis follow. */
  views: readonly CaptureView[];
  /** The height already in the profile, to fill in the optional field. */
  savedHeight?: () => Promise<SavedHeight | null>;
  current(): boolean;
  decide(consent: PhotoAnalysisConsent | null): void;
  /** Hands the derived result to the host, which releases the camera lease and photos immediately. */
  /** `unit` is the one the person saw their height in. */
  complete(result: PhotoAnalysisResult, unit: HeightUnit): void;
  end(reason: CaptureCloseReason, issue?: string): void;
  backToToday?: boolean;
  /** A retake keeps the session choices already made for this sign-in, and the height typed for this scan. */
  consented?: boolean;
  typedHeight?: TypedHeight | null;
  onTypedHeight?(height: TypedHeight): void;
};
type Page =
  | { step: 'consent'; photos: boolean; derived: boolean }
  | { step: 'permission' }
  | { step: 'live'; views: readonly CaptureView[]; again: boolean }
  | { step: 'review'; previews: readonly CapturePreview[] }
  | { step: 'busy'; label: string };
/** What the person set here themselves. Null centimetres means they left it out. */
export type TypedHeight = Readonly<{ cm: number | null; unit: HeightUnit }>;
type Height = TypedHeight & Readonly<{ edited: boolean }>;

const unable = 'Body Scan couldn’t continue. You can still enter measurements.';
const expired = 'This scan ended and its photos were released. Start again to take new ones.';
const cameraBlocked = 'Camera access is unavailable. You can still enter measurements.';
const permissionDenied = new Error('camera_unavailable');
const sessionOnly = { choice: 'session_only', consentVersion: null } as const;
/** The same range and starting point as the height in the profile. */
const HEIGHT = { min: 50, max: 260, start: 170 } as const;

function heightText({ cm, unit }: Height): string {
  if (cm === null) return '—';
  const inches = Math.round(cm / CM_PER_IN);
  return unit === 'cm' ? String(Math.round(cm)) : `${Math.floor(inches / 12)}′ ${inches % 12}″`;
}
/** Too few people outside these heights were measured to say anything about their lengths. */
function heightNote({ cm, unit }: Height): string {
  const [low, high] = LENGTH_AVERAGES.heightCm;
  if (cm === null || (cm >= low && cm <= high)) return 'Form needs it to estimate your arm span and leg length. It also shows how far back you’re standing.';
  const [from, to] = [low, high].map(limit => heightText({ cm: limit, unit, edited: false }));
  return `Form can estimate arm span and leg length only for heights from ${from} to ${to}${unit === 'cm' ? ' cm' : ''}. You’ll still get your proportions.`;
}
function stepped(height: Height, by: -1 | 1): Height {
  const { cm, unit } = height;
  const next = cm === null ? HEIGHT.start : unit === 'cm' ? Math.round(cm) + by : (Math.round(cm / CM_PER_IN) + by) * CM_PER_IN;
  return { ...height, cm: Math.min(HEIGHT.max, Math.max(HEIGHT.min, next)), edited: true };
}

export function GuidedPhoto({ lifecycle, Preview, Live, views, savedHeight, current, decide, complete, end, consented = false,
  typedHeight = null, onTypedHeight, backToToday }: Props) {
  const [page, setPage] = useState<Page>({ step: 'consent', photos: consented, derived: consented });
  const latest = useRef(page);
  const [height, setHeight] = useState<Height>(typedHeight ? { ...typedHeight, edited: true } : { cm: null, unit: 'cm', edited: false });
  const [voice, setVoice] = useState(true);
  const reader = useScreenReader();
  const [attached, setAttached] = useState<ReadonlySet<string>>(new Set());
  const deadline = useRef<ReturnType<typeof setTimeout> | null>(null);
  const photographed = useRef(false);
  const { large } = useTextScale();
  const both = views.length > 1, photos = both ? 'photos' : 'photo';
  const ready = page.step === 'review' && page.previews.every(preview => attached.has(preview.previewId));
  useAnnounce(page.step === 'busy' ? page.label : ready ? `Your ${photos} ${both ? 'are' : 'is'} ready to check.` : null);
  const source: CaptureChoiceSource = {
    ...lifecycle.identity.bodyFence, choices: { photos: sessionOnly, derived: sessionOnly },
  };

  useLayoutEffect(() => () => {
    if (deadline.current !== null) clearTimeout(deadline.current);
  }, []);
  const tellHeight = useRef(onTypedHeight);
  tellHeight.current = onTypedHeight;
  useEffect(() => { if (height.edited) tellHeight.current?.({ cm: height.cm, unit: height.unit }); }, [height]);
  const readHeight = useRef(savedHeight);
  useEffect(() => {
    let live = true;
    void readHeight.current?.().then(saved => {
      if (live && saved) setHeight(shown => shown.edited ? shown : { cm: saved.heightCm, unit: saved.unit, edited: false });
    }, () => {});
    return () => { live = false; };
  }, []);

  function move(next: Page) {
    latest.current = next;
    setPage(next);
  }
  function limit(ms: number) {
    if (deadline.current !== null) clearTimeout(deadline.current);
    deadline.current = setTimeout(() => end('revoke', expired), ms);
  }
  const fail = () => { if (current()) end('error', unable); else end('revoke', expired); };

  // Claim the displayed step synchronously, before any native call or a second tap.
  async function run(label: string, work: () => Promise<Page>) {
    if (latest.current !== page) return;
    if (!current()) { end('revoke', expired); return; }
    move({ step: 'busy', label });
    setAttached(new Set());
    try {
      const next = await work();
      if (current()) move(next);
      else end('revoke', expired);
    } catch (error) { end('error', error === permissionDenied ? cameraBlocked : unable); }
  }

  function prepare(request: boolean) {
    if (request ? page.step !== 'permission' : page.step !== 'consent' || !page.photos || !page.derived) return;
    void run('Starting the camera…', async () => {
      const readiness = await lifecycle.availability();
      if (!readiness.ready && readiness.reason !== 'permission_required') throw new Error();
      const permission = request ? await lifecycle.requestPermission(source) : await lifecycle.permissionStatus(source);
      if (!request && permission.status === 'not_determined') return { step: 'permission' };
      if (permission.status !== 'granted') throw permissionDenied;
      // Bound the open camera from before the lease starts. The first photo replaces this with a shorter limit.
      limit(CAMERA_LIMIT_MS);
      await lifecycle.acquire(source);
      return { step: 'live', views, again: false };
    });
  }

  function beforePhoto() {
    decide(null);
    if (photographed.current) return;
    photographed.current = true;
    limit(PHOTO_LIMIT_MS);
  }

  function review() {
    void run('Getting your photos ready…', async () => {
      const previews: CapturePreview[] = [];
      for (const view of views) previews.push(await lifecycle.preview(view));
      return { step: 'review', previews };
    });
  }

  function retake(view: CaptureView) {
    if (latest.current !== page) return;
    if (!current()) { end('revoke', expired); return; }
    move({ step: 'live', views: [view], again: true });
    setAttached(new Set());
  }

  /** The one decision to measure these photos. It names exactly the photos shown, and nothing else can supply it. */
  function measure() {
    if (page.step !== 'review' || !ready) return;
    const shown = page.previews;
    void run('Measuring your photos…', async () => {
      const { lease, frames } = lifecycle.getState();
      const front = shown.find(preview => preview.view === 'front'), side = shown.find(preview => preview.view === 'side');
      if (!front || !!side !== views.includes('side') || !lease?.operationId || frames.length !== shown.length
        || !frames.every(frame => shown.some(preview => preview.frameId === frame.frameId && preview.view === frame.view))) throw new Error();
      const consent: PhotoAnalysisConsent = {
        purpose: 'on_device_ratios_v1', decision: 'allow', leaseId: lease.leaseId,
        operationId: lease.operationId, frontFrameId: front.frameId, sideFrameId: side?.frameId ?? null,
      };
      decide(consent);
      const result = await lifecycle.analyze(consent, height.cm === null ? {} : { heightCm: height.cm });
      if (!current() || lifecycle.getState().analysis !== result) throw new Error();
      // The host ends this visit now, so the photos are released as soon as the numbers exist.
      complete(result, height.unit);
      return { step: 'busy', label: 'Releasing your photos…' };
    });
  }

  const cancel = () => end('cancel');
  const nav = <Nav back={backToToday ? 'Today' : 'Body'} onBack={cancel} />;
  function footer(label: string, onPress: () => void, disabled = false) {
    return <StepFooter testID="photo-next" label={label} onPress={onPress} disabled={disabled}
      secondary="Cancel" onSecondary={cancel} />;
  }

  if (page.step === 'consent') {
    return (
      <Screen testID="photo-consent" nav={nav} footer={footer('Continue', () => prepare(false), !page.photos || !page.derived)}>
        <Gutter>
          <Title text="Body Scan" />
          <Subtitle text={both
            ? 'Prop up your phone and follow the voice. Form takes a front and a side view for you, in about a minute.'
            : 'Prop up your phone and follow the voice. Form takes a front view for you, in less than a minute.'} />
        </Gutter>
        <Section>
          <Choices multi>
            <ChoiceRow multi testID="photo-choice-photos" title="Use the camera for this scan only"
              detail="Form checks how you’re standing, then takes photos. They stay in memory on this phone and are never saved or uploaded." selected={page.photos}
              onPress={() => { if (latest.current === page) move({ ...page, photos: !page.photos }); }} />
            <ChoiceRow multi testID="photo-choice-derived" title="Show results on this screen"
              detail="Your proportions, arm span, leg length and the height you enter are saved to your profile only if you tap Save afterwards." selected={page.derived}
              onPress={() => { if (latest.current === page) move({ ...page, derived: !page.derived }); }} />
          </Choices>
        </Section>
        <Section>
          <Eyebrow text="Before you start" />
          <Txt role="body">Wear fitted clothes, or tuck in your top. Take off your shoes and tie up long hair. Find even light and at least 10 feet (3 m) of clear floor.</Txt>
        </Section>
        <Section>
          <Eyebrow text="Your height (optional)" />
          <View style={s.unit}><Segmented testID="photo-height-unit" label="Height unit" selected={height.unit}
            items={[{ value: 'cm', label: 'cm' }, { value: 'ft-in', label: 'ft, in' }]}
            onSelect={unit => setHeight(shown => ({ ...shown, unit }))} /></View>
          <Fields>
            <StepperField full testID="photo-height" label={height.unit === 'cm' ? 'Height, cm' : 'Height, ft in'}
              value={heightText(height)} onStep={by => setHeight(shown => stepped(shown, by))} />
          </Fields>
          <Txt role="meta" tone="secondary" style={s.note}>{heightNote(height)}</Txt>
          {height.cm === null ? null : <PlainAction captureId="photo-height-clear" label="Leave my height out" chevron={null}
            onPress={() => setHeight(shown => ({ ...shown, cm: null, edited: true }))} />}
        </Section>
        <Section>
          <Txt role="body" tone="secondary">Photos are released from memory when Form finishes measuring, when you leave this scan or the app, or after 3 minutes. Form can’t verify what your phone may keep, including app previews. To skip the camera, go back to Body and enter measurements yourself.</Txt>
        </Section>
      </Screen>
    );
  }
  if (page.step === 'permission') {
    return (
      <Screen testID="photo-permission" nav={nav} footer={footer('Ask for camera access', () => prepare(true))}>
        <Gutter>
          <Title text="Allow camera access?" />
          <Subtitle text={`Your phone will ask next. Nothing is photographed until you tap Start, and nothing is measured until you’ve checked the ${photos}.`} />
        </Gutter>
      </Screen>
    );
  }
  if (page.step === 'live') {
    return (
      <GuidedPhotoLive key={page.views.join()} lifecycle={lifecycle} Live={Live} views={page.views} heightCm={height.cm} again={page.again}
        reader={reader} voice={voice} onVoice={setVoice} current={current} beforePhoto={beforePhoto} onDone={review} onKeep={review}
        onCancel={cancel} backToToday={backToToday} fail={fail} />
    );
  }
  if (page.step === 'review') {
    return (
      <Screen testID="photo-review" nav={nav} footer={footer('Use these photos', measure, !ready)}>
        <Gutter>
          <Title text={`Check your ${photos}`} />
          <Subtitle text={ready ? 'Is your whole body in view, with nothing in the way?' : 'Waiting for the preview…'} />
        </Gutter>
        <Section>
          <View style={[s.previews, (large || !both) && s.stacked]}>
            {page.previews.map(preview => (
              <View key={preview.previewId} style={large || !both ? null : s.preview}>
                <PreviewTile preview={preview} alone={!both} Preview={Preview} lifecycle={lifecycle} current={current} fail={fail}
                  onAttached={() => setAttached(shown => new Set(shown).add(preview.previewId))} />
                {ready ? <PlainAction captureId={`photo-retake-${preview.view}`} label={both ? `Retake ${preview.view}` : 'Retake photo'} chevron={null}
                  placement="centered" onPress={() => retake(preview.view)} /> : null}
              </View>
            ))}
          </View>
        </Section>
        <Section tight>
          <Txt role="body" tone="secondary">{both ? 'These are two' : 'This is one'} of the photos Form just took. If you continue, it finds points such as your shoulders, hips and ankles in all of them, on this phone. If a check fails, it shows what to fix instead of guessing.</Txt>
        </Section>
      </Screen>
    );
  }
  return <Screen nav={nav}><Gutter><WaitText text={page.label} /></Gutter></Screen>;
}

function PreviewTile({ preview, alone, Preview, lifecycle, current, fail, onAttached }: {
  preview: CapturePreview; alone: boolean; Preview: PhotoBinding['Preview']; lifecycle: PhotoCaptureLifecycle;
  current(): boolean; fail(): void; onAttached(): void;
}) {
  const display = useRef<PhotoCapturePreviewRenderer | null>(null);
  const attached = useAttached({ display, idKey: 'previewId', id: preview.previewId, current, fail,
    show: async on => {
      const scope = lifecycle.getScope();
      if (!scope) throw new Error();
      return on.show(preview, scope);
    } });
  const told = useRef(onAttached);
  told.current = onAttached;
  useEffect(() => { if (attached) told.current(); }, [attached]);
  return <Preview ref={display} style={[s.tile, alone && s.alone]} accessible accessibilityLabel={`${preview.view === 'front' ? 'Front' : 'Side'} photo`} />;
}

const s = StyleSheet.create({
  note: { marginTop: t.space.s12 },
  unit: { marginTop: t.space.s8 },
  previews: { flexDirection: 'row', gap: t.space.s12 },
  stacked: { flexDirection: 'column', gap: t.space.s24 },
  preview: { flex: 1 },
  alone: { width: scan.preview.alone, alignSelf: 'center' },
  tile: { width: '100%', aspectRatio: 1, borderRadius: scan.preview.radius, overflow: 'hidden' },
});
