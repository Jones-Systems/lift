import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  createPhotoCaptureLifecycle, type CaptureCloseReason, type CaptureFence, type PhotoAnalysisConsent,
  type PhotoCaptureLifecycle,
} from './capture';
import { GuidedPhoto } from './GuidedPhoto';
import { qualifiedCapture, type PhotoSession } from './qualifiedCapture';

type Visit = {
  session: PhotoSession;
  lifecycle: PhotoCaptureLifecycle;
  consent: PhotoAnalysisConsent | null;
  current(): boolean;
  end(reason: CaptureCloseReason, issue?: string): void;
};

function valid(session: PhotoSession, accountId: string) {
  try {
    return session.accountId === accountId && !!session.sessionGeneration && !session.signal.aborted
      && typeof session.createRequestId === 'function' && typeof session.retainCleanup === 'function'
      && session.isCurrentSession() === true;
  } catch { return false; }
}

export function useGuidedPhoto(session: PhotoSession | undefined, { accountId, generation }: CaptureFence) {
  const binding = useMemo(() => session ? qualifiedCapture() : null, [session]);
  const [visit, setVisit] = useState<Visit | null>(null);
  const owner = useRef<Visit | null>(null);
  const retiring = useRef(false);
  const [message, setMessage] = useState<string | null>(null);
  const [cleanup, setCleanup] = useState<'pending' | 'unknown' | null>(null);
  const finish = useCallback((reason: CaptureCloseReason, issue?: string) => {
    const original = owner.current;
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

  const start = () => {
    if (!session || !binding || retiring.current || owner.current || !valid(session, accountId)) return;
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
      const next: Visit = { session, lifecycle, consent: null, current: active,
        end(reason, issue) { if (owner.current === next) finish(reason, issue); } };
      owner.current = next;
      setMessage(null);
      setVisit(next);
    } catch { setMessage('Guided photos are unavailable. You can still enter measurements.'); }
  };

  const screen = visit && current && binding ? (
    <GuidedPhoto lifecycle={visit.lifecycle} Preview={binding.Preview} current={visit.current}
      decide={decision => { if (owner.current === visit) visit.consent = decision; }}
      end={visit.end} />
  ) : null;
  return {
    screen, finish, allowed, start: allowed && !cleanup ? start : undefined,
    message: cleanup === 'unknown' ? 'Form couldn’t confirm the camera session ended. Guided photos are paused.'
      : cleanup === 'pending' ? 'Closing the camera session…' : message,
  };
}
