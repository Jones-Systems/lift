import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ApiError } from '../api/transport';
import type { BodyScanStore } from '../api/bodyScans';
import {
  SCAN_VIEWS, createPhotoCaptureLifecycle, type CaptureCloseReason, type CaptureFence, type PhotoAnalysisConsent,
  type PhotoAnalysisResult, type PhotoCaptureLifecycle,
} from './capture';
import type { HeightUnit, SavedHeight } from './capture/savedHeight';
import { GuidedPhoto, type TypedHeight } from './GuidedPhoto';
import { qualifiedCapture, type PhotoSession } from './qualifiedCapture';
import type { SavedBodyScan } from './scan/proportions';
import { ScanResult } from './ScanResult';

type Visit = {
  session: PhotoSession;
  lifecycle: PhotoCaptureLifecycle;
  consent: PhotoAnalysisConsent | null;
  consented: boolean;
  current(): boolean;
  end(reason: CaptureCloseReason, issue?: string): void;
};
/** A finished scan holds derived numbers only; its photos were released when it was created. */
type Finished = { session: PhotoSession; accountId: string; result: PhotoAnalysisResult; unit: HeightUnit };
export type SavedScanState = Readonly<
  | { status: 'loading' | 'unavailable' | 'error'; scan: null }
  | { status: 'ready'; scan: SavedBodyScan | null }>;
export type SavedScanControls = Readonly<{
  saved: SavedScanState;
  /** The profile's height, read only when the saved scan has lengths. They were scaled by the height of that day. */
  profileHeight: SavedHeight | null;
  remove: (() => Promise<boolean>) | undefined;
  reload: () => void;
}>;

function valid(session: PhotoSession, accountId: string) {
  try {
    return session.accountId === accountId && !!session.sessionGeneration && !session.signal.aborted
      && typeof session.createRequestId === 'function' && typeof session.retainCleanup === 'function'
      && session.isCurrentSession() === true;
  } catch { return false; }
}

/** Saved results load and change only for the original sign-in; a late response from another is discarded. */
function useSavedScan(session: PhotoSession | undefined, accountId: string, store: BodyScanStore | null) {
  const [saved, setSaved] = useState<SavedScanState>({ status: 'loading', scan: null });
  const owner = useRef(0);
  const live = useCallback((token: number) => owner.current === token && !!session && valid(session, accountId),
    [session, accountId]);
  const read = useCallback(async (from: BodyScanStore, token: number) => {
    try {
      const scan = await from.latest();
      if (live(token)) setSaved({ status: 'ready', scan });
    } catch (error) {
      if (!live(token)) return;
      const unavailable = error instanceof ApiError && (error.status === 501 || error.code === 'body_scan_persistence_unavailable');
      setSaved({ status: unavailable ? 'unavailable' : 'error', scan: null });
    }
  }, [live]);
  const reload = useCallback(() => {
    const token = ++owner.current;
    setSaved({ status: store && session ? 'loading' : 'unavailable', scan: null });
    if (store && session) void read(store, token);
  }, [store, session, read]);
  useEffect(() => {
    reload();
    return () => { owner.current++; };
  }, [reload]);
  // A save that resolves after a sign-in change belongs to the earlier session and is not shown.
  const showing = useRef({ session, accountId });
  showing.current = { session, accountId };
  const remember = useCallback((scan: SavedBodyScan) => {
    const shown = showing.current;
    if (shown.session !== session || shown.accountId !== accountId) return;
    if (session && valid(session, accountId) && scan) setSaved({ status: 'ready', scan });
  }, [session, accountId]);
  const scan = saved.status === 'ready' ? saved.scan : null;
  // Trying again repeats the same request: the server confirms it even when the first delete landed and its reply was lost.
  const removal = useRef<{ store: BodyScanStore; id: string; key: string } | null>(null);
  const remove = store && session && scan ? async () => {
    const token = owner.current;
    if (removal.current?.store !== store || removal.current.id !== scan.id) {
      removal.current = { store, id: scan.id, key: session.createRequestId() };
    }
    try {
      await store.remove(scan.id, removal.current.key);
    } catch { return false; }
    if (!live(token)) return false;
    // The next latest scan, if any, takes its place. A failed read here is a failed load, not a failed delete.
    await read(store, token);
    return true;
  } : undefined;
  return { saved, remember, remove, reload };
}

export function useGuidedPhoto(session: PhotoSession | undefined, { accountId, generation }: CaptureFence,
  store: BodyScanStore | null = null, returnToToday?: () => void) {
  const binding = useMemo(() => session ? qualifiedCapture() : null, [session]);
  const [visit, setVisit] = useState<Visit | null>(null);
  const [finished, setFinished] = useState<Finished | null>(null);
  const [retake, setRetake] = useState(false);
  const owner = useRef<Visit | null>(null);
  const retiring = useRef(false);
  /** Lets a retake start from the height typed for the scan it replaces. In memory only. */
  const typedHeight = useRef<TypedHeight | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [cleanup, setCleanup] = useState<'pending' | 'unknown' | null>(null);
  const { saved, remember, remove, reload } = useSavedScan(session, accountId, store);
  const scaled = saved.scan?.lengths !== undefined;
  const [profileHeight, setProfileHeight] = useState<SavedHeight | null>(null);
  useEffect(() => {
    setProfileHeight(null);
    if (!scaled || !session || !binding?.savedHeight) return;
    let live = true;
    void binding.savedHeight(session).then(height => { if (live && valid(session, accountId)) setProfileHeight(height); }, () => {});
    return () => { live = false; };
  }, [scaled, session, binding, accountId]);
  const finish = useCallback((reason: CaptureCloseReason, issue?: string) => {
    // Background, account change and unmount also clear a finished result held on screen.
    const original = owner.current;
    if (reason !== 'cancel' || !original) { setFinished(null); typedHeight.current = null; }
    if (!original) return;
    retiring.current = true;
    owner.current = null;
    original.consent = null;
    const result = original.lifecycle.close(reason);
    setVisit(null);
    setMessage(issue ?? null);
    setCleanup('pending');
    try { original.session.retainCleanup(result); }
    catch { setCleanup('unknown'); return; }
    void result.then(receipt => {
      retiring.current = receipt.status !== 'released';
      setCleanup(retiring.current ? 'unknown' : null);
    }, () => setCleanup('unknown'));
  }, []);

  /** iOS makes Form inactive while it asks about the camera. No photo exists yet, so that visit waits for the answer. */
  const inactive = useCallback(() => {
    if (owner.current?.lifecycle.getState().phase !== 'permission_request') finish('background');
  }, [finish]);

  useLayoutEffect(() => () => finish('unmount'), [finish]);
  useLayoutEffect(() => {
    if (!visit) return;
    const revoke = () => visit.end('revoke');
    visit.session.signal.addEventListener('abort', revoke);
    return () => visit.session.signal.removeEventListener('abort', revoke);
  }, [visit]);

  const allowed = !!session && !!binding && valid(session, accountId);
  const current = visit && allowed && visit.session === session
    && visit.lifecycle.identity.shellSessionGeneration === visit.session.sessionGeneration
    && visit.lifecycle.identity.bodyFence.generation === generation;
  useLayoutEffect(() => {
    if (visit && !current) finish('account_change');
  }, [visit, current, finish]);
  const resultCurrent = !!finished && finished.session === session && finished.accountId === accountId
    && !!session && valid(session, accountId);
  useLayoutEffect(() => {
    if (finished && !resultCurrent) setFinished(null);
  }, [finished, resultCurrent]);

  const start = (consented = false) => {
    if (!session || !binding || retiring.current || owner.current || !valid(session, accountId)) return;
    if (!consented) typedHeight.current = null;
    try {
      const shellSessionGeneration = session.sessionGeneration;
      const active = (): boolean => owner.current === next && valid(session, accountId)
        && session.sessionGeneration === shellSessionGeneration;
      const lifecycle = createPhotoCaptureLifecycle({
        bodyFence: { accountId, generation }, shellSessionGeneration,
        signal: session.signal, createRequestId: session.createRequestId.bind(session),
        isCurrentAuth: session.isCurrentSession.bind(session), isCurrentShellSession: active,
        isCurrentBodySession: active,
        isAnalysisConsentCurrent: decision => {
          const held = next.consent;
          return !!held && held.leaseId === decision.leaseId && held.operationId === decision.operationId
            && held.frontFrameId === decision.frontFrameId && held.sideFrameId === decision.sideFrameId;
        },
      }, binding.port);
      const next: Visit = { session, lifecycle, consent: null, consented, current: active,
        end(reason, issue) {
          if (owner.current !== next) return;
          finish(reason, issue);
          if (reason === 'cancel' && valid(session, accountId)) returnToToday?.();
        } };
      owner.current = next;
      setFinished(null);
      setMessage(null);
      setVisit(next);
    } catch { setMessage('Body Scan is unavailable. You can still enter measurements.'); }
  };

  const complete = (from: Visit, result: PhotoAnalysisResult, unit: HeightUnit) => {
    if (owner.current !== from || !from.current()) return;
    setFinished({ session: from.session, accountId, result, unit });
    // Release the lease and the photos now; only the derived result remains.
    finish('cancel');
  };

  // Only the original navigation can open consent. A rerender, retry or foreground event cannot reopen it.
  useLayoutEffect(() => {
    if (returnToToday) start(false);
  }, []);

  // A retake waits for the previous lease to be released, then reopens with this sign-in's choices.
  useEffect(() => {
    if (!retake || cleanup === 'pending') return;
    setRetake(false);
    if (!cleanup && allowed) start(true);
  });

  const resultSession = resultCurrent ? finished!.session : null;
  const screen = visit && current && binding ? (
    <GuidedPhoto lifecycle={visit.lifecycle} Preview={binding.Preview} Live={binding.Live} views={SCAN_VIEWS}
      savedHeight={async () => await binding.savedHeight?.(visit.session) ?? null} current={visit.current} consented={visit.consented}
      typedHeight={typedHeight.current} onTypedHeight={height => { typedHeight.current = height; }}
      decide={decision => { if (owner.current === visit) visit.consent = decision; }}
      complete={(result, unit) => complete(visit, result, unit)} end={visit.end} backToToday={!!returnToToday} />
  ) : resultCurrent && resultSession ? (
    <ScanResult result={finished!.result} unit={finished!.unit}
      save={store && saved.status !== 'unavailable' ? async (input, key) => {
        const scan = await store.save(input, key);
        remember(scan);
        return scan;
      } : null}
      createKey={() => resultSession.createRequestId()}
      current={() => valid(resultSession, accountId) && resultSession === session}
      onSaved={() => {}}
      onRetake={() => { setFinished(null); setRetake(true); }}
      backToToday={!!returnToToday} onDone={() => {
        setFinished(null);
        if (valid(resultSession, accountId)) returnToToday?.();
      }} />
  ) : null;
  const controls: SavedScanControls = { saved, profileHeight, remove, reload };
  return {
    screen, finish, inactive, allowed, savedScan: controls,
    start: allowed && !cleanup ? () => start(false) : undefined,
    message: cleanup === 'unknown' ? 'Form couldn’t confirm the camera session ended. Body Scan is paused.'
      : cleanup === 'pending' && !finished ? 'Closing the camera session…' : message,
  };
}
