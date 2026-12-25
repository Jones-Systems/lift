import { useLayoutEffect, useRef, useState } from 'react';
import { useAnnounce } from '../features/shared/announce';
import {
  ChoiceRow, Choices, Eyebrow, Gutter, Nav, Notice, PlainAction, Screen, Section, StepFooter, Subtitle, Title, Txt, WaitText,
} from '../features/shared/ui';
import type {
  CaptureChoiceSource, CaptureCloseReason, CapturePreview, CaptureView, PhotoAnalysisConsent, PhotoAnalysisResult,
  PhotoCaptureLifecycle, PhotoCapturePreviewRenderer,
} from './capture';
import type { PhotoBinding } from './qualifiedCapture';

type Props = {
  lifecycle: PhotoCaptureLifecycle;
  Preview: PhotoBinding['Preview'];
  current(): boolean;
  decide(consent: PhotoAnalysisConsent | null): void;
  /** Hands the derived result to the host, which releases the camera lease and photos immediately. */
  complete(result: PhotoAnalysisResult): void;
  end(reason: CaptureCloseReason, issue?: string): void;
  /** A retake keeps the session choices already made for this sign-in. */
  consented?: boolean;
};
type Page =
  | { step: 'consent'; photos: boolean; derived: boolean }
  | { step: 'permission' }
  | { step: 'capture'; view: CaptureView; failed?: boolean }
  | { step: 'review'; preview: CapturePreview }
  | { step: 'pair' }
  | { step: 'busy'; label: string };

const unable = 'Guided photos couldn’t continue. You can still enter measurements.';
const expired = 'This photo session ended. Start again to use new photos.';
const cameraBlocked = 'Camera access is unavailable. You can still enter measurements.';
const permissionDenied = new Error('camera_unavailable');
const sessionOnly = { choice: 'session_only', consentVersion: null } as const;
const setup = {
  front: 'Face the camera and raise both arms straight out to the sides at shoulder height. Keep your knees straight and your whole body in view.',
  side: 'Turn 90° in the same spot so your side faces the camera. Keep the phone where it is and your whole body in view.',
};

export function GuidedPhoto({ lifecycle, Preview, current, decide, complete, end, consented = false }: Props) {
  const [page, setPage] = useState<Page>({ step: 'consent', photos: consented, derived: consented });
  const latest = useRef(page);
  const confirmed = useRef<Partial<Record<CaptureView, string>>>({});
  const renderer = useRef<PhotoCapturePreviewRenderer | null>(null);
  const [attached, setAttached] = useState<CapturePreview | null>(null);
  const deadline = useRef<ReturnType<typeof setTimeout> | null>(null);
  const preview = page.step === 'review' ? page.preview : null;
  useAnnounce(page.step === 'busy' ? page.label
    : preview && attached === preview ? `The ${preview.view} photo is ready to check.` : null);
  const source: CaptureChoiceSource = {
    ...lifecycle.identity.bodyFence, choices: { photos: sessionOnly, derived: sessionOnly },
  };

  useLayoutEffect(() => () => {
    if (deadline.current !== null) clearTimeout(deadline.current);
  }, []);

  useLayoutEffect(() => {
    if (!preview) return;
    const display = renderer.current;
    const scope = lifecycle.getScope();
    let live = true;
    const show = async () => {
      if (!display?.show || !display.clear || !scope || !current()) throw new Error();
      const receipt = await display.show(preview, scope);
      if (!live) return;
      if (!current() || receipt?.status !== 'attached' || receipt.previewId !== preview.previewId
        || Object.keys(receipt).length !== 2) throw new Error();
      setAttached(preview);
    };
    void show().catch(() => { if (live) end('error', unable); });
    return () => {
      live = false;
      const clear = async () => { await display?.clear(); };
      void clear().catch(() => end('error', unable));
    };
  }, [preview, lifecycle, current, end]);

  function move(next: Page) {
    latest.current = next;
    setPage(next);
  }

  // Claim the displayed step synchronously, before any native call or a second tap.
  async function run(label: string, work: () => Promise<Page>) {
    if (latest.current !== page) return;
    if (!current()) { end('revoke', expired); return; }
    move({ step: 'busy', label });
    setAttached(null);
    try {
      const next = await work();
      if (current()) move(next);
      else end('revoke', expired);
    } catch (error) { end('error', error === permissionDenied ? cameraBlocked : unable); }
  }

  function prepare(request: boolean) {
    if (request ? page.step !== 'permission' : page.step !== 'consent' || !page.photos || !page.derived) return;
    void run('Checking camera access…', async () => {
      const ready = await lifecycle.availability();
      if (!ready.ready && ready.reason !== 'permission_required') throw new Error();
      const permission = request ? await lifecycle.requestPermission(source) : await lifecycle.permissionStatus(source);
      if (!request && permission.status === 'not_determined') return { step: 'permission' };
      if (permission.status !== 'granted') throw permissionDenied;
      return { step: 'capture', view: 'front' };
    });
  }

  function take(view: CaptureView, retake: boolean) {
    void run('Taking the ' + view + ' photo…', async () => {
      delete confirmed.current[view];
      decide(null);
      if (retake) {
        const result = await lifecycle.retake(view);
        if (lifecycle.getState().previewInvalidation !== 'invalidated') throw new Error();
        if (result.status === 'failed') return { step: 'capture', view, failed: true };
      } else {
        if (!lifecycle.getScope()) {
          // Bound displayed content to the native lease, starting conservatively before acquisition.
          deadline.current = setTimeout(() => end('revoke', expired), 60_000);
          await lifecycle.acquire(source);
        }
        await lifecycle.capture(view);
      }
      return { step: 'review', preview: await lifecycle.preview(view) };
    });
  }

  function confirm() {
    if (!preview || attached !== preview || latest.current !== page) return;
    if (!current()) { end('revoke', expired); return; }
    confirmed.current[preview.view] = preview.frameId;
    const other = preview.view === 'front' ? 'side' : 'front';
    move(confirmed.current[other] ? { step: 'pair' } : { step: 'capture', view: other });
    setAttached(null);
  }

  function compare() {
    if (page.step !== 'pair') return;
    void run('Comparing the two views…', async () => {
      const { lease, frames } = lifecycle.getState();
      const { front, side } = confirmed.current;
      if (!front || !side || !lease?.operationId || frames.length !== 2
        || !frames.every(frame => confirmed.current[frame.view] === frame.frameId)) throw new Error();
      const consent: PhotoAnalysisConsent = {
        purpose: 'on_device_ratios_v1', decision: 'allow', leaseId: lease.leaseId,
        operationId: lease.operationId, frontFrameId: front, sideFrameId: side,
      };
      decide(consent);
      const result = await lifecycle.analyze(consent);
      if (!current() || lifecycle.getState().analysis !== result) throw new Error();
      // The host ends this visit now, so the photos are released as soon as the numbers exist.
      complete(result);
      return { step: 'busy', label: 'Releasing photos…' };
    });
  }

  const cancel = () => end('cancel');
  const nav = <Nav back="Body" onBack={cancel} />;
  function footer(label: string, onPress: () => void, disabled = false) {
    return <StepFooter testID="photo-next" label={label} onPress={onPress} disabled={disabled}
      secondary="Cancel" onSecondary={cancel} />;
  }
  function retake(view: CaptureView) {
    return <PlainAction captureId={`photo-retake-${view}`} label={`Retake ${view} photo`}
      chevron={null} onPress={() => take(view, true)} />;
  }

  if (page.step === 'consent') {
    const ready = page.photos && page.derived;
    return (
      <Screen testID="photo-consent" nav={nav} footer={footer('Continue', () => prepare(false), !ready)}>
        <Gutter>
          <Title text="Body Scan" />
          <Subtitle text="Two photos, front and side, give your proportion ranges. Review each photo before comparing them. Choose both options to continue, or return to Body for manual entry." />
        </Gutter>
        <Section>
          <Choices multi>
            <ChoiceRow multi testID="photo-choice-photos" title="Use photos for this scan only"
              detail="Take a front and a side photo. They stay in memory on this phone and are never saved or uploaded." selected={page.photos}
              onPress={() => { if (latest.current === page) move({ ...page, photos: !page.photos }); }} />
            <ChoiceRow multi testID="photo-choice-derived" title="Show results on this screen"
              detail="Proportion ranges are saved to your profile only if you tap Save afterwards." selected={page.derived}
              onPress={() => { if (latest.current === page) move({ ...page, derived: !page.derived }); }} />
          </Choices>
        </Section>
        <Section tight>
          <Txt role="body" tone="secondary">Photos are released from memory when the comparison finishes, when you leave, or when Form goes to the background. Form can’t verify what your phone may keep, including app previews.</Txt>
        </Section>
      </Screen>
    );
  }
  if (page.step === 'permission') {
    return (
      <Screen testID="photo-permission" nav={nav} footer={footer('Request camera access', () => prepare(true))}>
        <Gutter>
          <Title text="Allow camera access?" />
          <Subtitle text="Your phone will ask for permission. You choose when to take each photo. Camera access alone won’t start a comparison." />
        </Gutter>
      </Screen>
    );
  }
  if (page.step === 'busy') {
    return <Screen nav={nav}><Gutter><WaitText text={page.label} /></Gutter></Screen>;
  }
  if (page.step === 'capture') {
    const { view } = page;
    return (
      <Screen testID={`photo-capture-${view}`} nav={nav} footer={footer(`Take ${view} photo`, () => take(view, false))}>
        <Gutter>
          <Eyebrow text={view === 'front' ? 'Front view' : 'Side view'} />
          <Title text={view === 'front' ? 'Face the camera' : 'Turn to the side'} />
          <Subtitle text={setup[view]} />
        </Gutter>
        {page.failed ? <Section><Notice kind="error" announce text="That retake failed. Take a new photo of this view." /></Section> : null}
        <Section><Txt role="body">Prop the phone upright at hip height, or have someone hold it level, about 2–3 m away. Use the rear camera at 1× with only you in the frame. Wear fitted clothes in even light.</Txt></Section>
      </Screen>
    );
  }
  if (page.step === 'review') {
    const { view } = page.preview;
    const ready = attached === page.preview;
    return (
      <Screen testID={`photo-review-${view}`} nav={nav} footer={footer(`Use ${view} photo`, confirm, !ready)}>
        <Gutter>
          <Title text={`Check the ${view} photo`} />
          <Subtitle text={ready ? setup[view] : 'Waiting for the preview…'} />
        </Gutter>
        <Section tight>
          <Preview ref={renderer} style={{ width: '100%', aspectRatio: 1 }} accessible accessibilityLabel={`${view} photo preview`} />
          {ready ? retake(view) : null}
        </Section>
      </Screen>
    );
  }
  if (page.step === 'pair') {
    return (
      <Screen testID="photo-pair" nav={nav} footer={footer('Compare these two photos', compare)}>
        <Gutter>
          <Title text="Compare these views?" />
          <Subtitle text="If you agree, Form will find body landmarks in the two photos you confirmed, on this device. If any check fails, it shows how to retake instead of guessing." />
        </Gutter>
        <Section>{retake('front')}{retake('side')}</Section>
      </Screen>
    );
  }
  return <Screen nav={nav}><Gutter><WaitText text="Releasing photos…" /></Gutter></Screen>;
}
