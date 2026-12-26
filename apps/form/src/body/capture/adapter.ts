import { createPhotoCapturePort, UNAVAILABLE_PHOTO_CAPTURE_PORT } from './native';
import { snapshotCaptureChoice, snapshotCaptureScope } from './choices';
import { measurePhotoPair } from './analysis';
import { SCAN_VIEWS } from './limits';
import { parseReading } from './observation';
import { photoCaptureEnabled, type PhotoAnalysisConsent, type PhotoAnalysisResult } from './types';
import type { AnalysisOptions, CaptureChoice, CaptureCleanup, CaptureContext, CaptureFence, CaptureFrame,
  CaptureCloseReason, CaptureLease, CaptureReadiness, CaptureReading, CaptureSignal, CaptureState, CaptureView, PhotoCapturePort,
  CapturePermission, CapturePermissionOperation, CapturePermissionRetirement, CapturePreview, CaptureRetakeResult, CaptureScope, PhotoCaptureGuidancePort, PhotoCaptureLivePort } from './types';

let sequence = 0;
export class PhotoCaptureError extends Error {
  constructor(readonly code: string) { super(code); this.name = 'PhotoCaptureError'; }
}
const boundedId = (value: unknown): value is string =>
  typeof value === 'string' && value.trim().length > 0 && value.length <= 128;
const opaqueToken = (value: unknown): value is string =>
  boundedId(value) && !/[^A-Za-z0-9_-]/.test(value);

export class FormPhotoCaptureAdapter {
  private readonly fence: CaptureFence;
  private readonly signal: AbortSignal;
  private readonly isCurrentSession: () => boolean;
  private readonly consentCurrent: CaptureContext['isAnalysisConsentCurrent'];
  private readonly createRequestId: (() => string) | undefined;
  private readonly port: Readonly<PhotoCapturePort & PhotoCaptureGuidancePort & PhotoCaptureLivePort>;
  private readonly views: readonly CaptureView[];
  private readonly abort = () => { void this.close('cancel'); };
  private invalidated = false;
  private phase: CaptureState['phase'] = 'idle';
  private lease: CaptureLease | null = null;
  private frames: CaptureFrame[] = [];
  private readonly seenFrames = new Set<string>();
  private analysis: Readonly<{ consent: PhotoAnalysisConsent; result: PhotoAnalysisResult }> | null = null;
  private previews: CapturePreview[] = [];
  private permission: CapturePermission | null = null;
  private permissionRetirement: CapturePermissionRetirement = Object.freeze({ operation: null, status: 'not_requested' });
  private scope: CaptureScope | null = null;
  private previewInvalidation: CaptureState['previewInvalidation'] = 'not_requested';
  private stopWatching: (() => void) | null = null;
  private lastReading = -1;
  private pending: Promise<unknown> | null = null;
  private cleanup: Promise<CaptureCleanup> | null = null;

  constructor(context: CaptureContext, port: Readonly<PhotoCapturePort> = UNAVAILABLE_PHOTO_CAPTURE_PORT) {
    if (!boundedId(context.accountId) || !Number.isSafeInteger(context.generation) || context.generation < 0) {
      throw new PhotoCaptureError('invalid_session');
    }
    this.fence = Object.freeze({ accountId: context.accountId, generation: context.generation });
    this.signal = context.signal;
    this.isCurrentSession = context.isCurrentSession;
    this.consentCurrent = context.isAnalysisConsentCurrent?.bind(context);
    this.createRequestId = context.createRequestId?.bind(context);
    this.views = Object.freeze([...(context.views ?? SCAN_VIEWS)]);
    if (!this.views.includes('front')) throw new PhotoCaptureError('invalid_view');
    // Copy methods so later mutation of an injected binding cannot replace the lease owner.
    this.port = createPhotoCapturePort(port);
    this.signal.addEventListener('abort', this.abort, { once: true });
    if (this.signal.aborted) this.invalidated = true;
  }

  getState(): CaptureState {
    if (this.analysis && !this.analysisCurrent(this.analysis.consent)) void this.close('revoke');
    const analysis = this.analysis?.result ?? null;
    return Object.freeze({ phase: this.phase, lease: this.lease,
      frames: Object.freeze([...this.frames]), previews: Object.freeze([...this.previews]),
      permission: this.permission, permissionRetirement: this.permissionRetirement,
      previewInvalidation: this.previewInvalidation, assessment: analysis?.status ?? 'unable_to_assess', analysis });
  }

  async availability(): Promise<CaptureReadiness> {
    this.assertCurrent();
    let result: CaptureReadiness;
    try { result = await this.port.availability(); }
    catch { result = { ready: false, reason: 'native_probe_failed' }; }
    this.assertCurrent();
    if (!result || typeof result !== 'object'
      || Object.keys(result).sort().join(',') !== 'ready,reason'
      || !((result.ready === true && result.reason === 'ready')
        || (result.ready === false && ['native_capture_unqualified', 'native_module_missing', 'native_probe_failed',
          'native_capture_unavailable', 'configuration_missing', 'permission_required'].includes(result.reason)))) {
      return Object.freeze({ ready: false, reason: 'native_probe_failed' });
    }
    return Object.freeze({ ready: result.ready, reason: result.reason });
  }

  async acquire(choice: CaptureChoice, scope?: CaptureScope): Promise<CaptureLease> {
    this.assertCurrent();
    if (this.phase !== 'idle') throw new PhotoCaptureError('busy');
    if (this.permissionRetirement.status === 'unknown') throw new PhotoCaptureError('permission_cleanup_unknown');
    if (!snapshotCaptureChoice(choice)) {
      throw new PhotoCaptureError('explicit_choice_required');
    }
    const capturedScope = scope ? snapshotCaptureScope(scope, this.fence) : null;
    if (scope && (!capturedScope || JSON.stringify(capturedScope.choices) !== JSON.stringify(snapshotCaptureChoice(choice)))) {
      throw new PhotoCaptureError('scope_mismatch');
    }
    this.scope = capturedScope;
    this.phase = 'acquiring';
    try {
      const readiness = await this.availability();
      this.assertCurrent();
      if (readiness.ready !== true) throw new PhotoCaptureError(readiness.reason);
      const requestId = this.originalRequestId();
      const lease = Object.freeze({ ...this.fence, leaseId: requestId, requestId });
      this.lease = lease;
      const pending = Promise.resolve().then(() => { this.assertCurrent(); return this.port.acquire(lease, capturedScope ?? undefined); });
      this.pending = pending;
      const result = await pending;
      if (!result || typeof result !== 'object' || result.leaseId !== lease.leaseId
        || !((this.port.synthetic === true && Object.keys(result).join(',') === 'leaseId')
          || (Object.keys(result).sort().join(',') === 'leaseId,operationId,requestId'
            && result.requestId === requestId && opaqueToken(result.operationId)))) throw new PhotoCaptureError('lease_mismatch');
      if (result.operationId) this.lease = Object.freeze({ ...lease, operationId: result.operationId });
      this.assertCurrent();
      this.phase = 'active';
      return this.lease;
    } catch (error) {
      if (this.lease) await this.close('error');
      else if (!this.invalidated) this.phase = 'idle';
      throw error;
    } finally { this.pending = null; }
  }

  async capture(view: CaptureView): Promise<CaptureFrame> {
    this.assertCurrent();
    const lease = this.lease;
    if (this.phase !== 'active' || !lease) throw new PhotoCaptureError('capture_unavailable');
    if (!this.views.includes(view) || this.frames.some(frame => frame.view === view)) {
      throw new PhotoCaptureError('invalid_view');
    }
    this.phase = 'capturing';
    try {
      const pending = Promise.resolve().then(() => { this.assertCurrent(); return this.port.capture(lease, view, this.scope ?? undefined); });
      this.pending = pending;
      const frame = await pending;
      this.assertCurrent();
      if (!frame || typeof frame !== 'object' || frame.leaseId !== lease.leaseId || frame.view !== view || !opaqueToken(frame.frameId)
        || this.seenFrames.has(frame.frameId)
        || Object.keys(frame).sort().join(',') !== 'frameId,leaseId,view') {
        throw new PhotoCaptureError('invalid_frame');
      }
      const staged = Object.freeze({ leaseId: frame.leaseId, frameId: frame.frameId, view });
      this.seenFrames.add(staged.frameId);
      this.frames.push(staged);
      this.phase = 'active';
      return staged;
    } catch (error) { await this.close('error'); throw error; }
    finally { this.pending = null; }
  }

  /**
   * Position checks for one view, until the returned function runs or the lease closes. They guide the person and
   * carry no authority: a reading for another lease, view or shape is dropped, and so is one that arrives late.
   */
  watch(view: CaptureView, onReading: (reading: CaptureReading) => void, onError: () => void): () => void {
    this.assertCurrent();
    const lease = this.lease, scope = this.scope;
    if (!lease?.operationId || !scope || !['active', 'capturing', 'retaking'].includes(this.phase) || !this.views.includes(view)) {
      throw new PhotoCaptureError('guidance_unavailable');
    }
    this.stopWatching?.();
    let live = true;
    const current = () => live && !this.invalidated && !this.signal.aborted && this.isCurrentSession();
    const stopNative = this.port.watch(lease, view, scope, value => {
      if (!current()) return;
      const reading = parseReading(value, lease, view);
      if (!reading || reading.sequence <= this.lastReading) return;
      this.lastReading = reading.sequence;
      onReading(reading);
    }, () => { if (current()) onError(); });
    const stop = () => {
      if (!live) return;
      live = false;
      if (this.stopWatching === stop) this.stopWatching = null;
      try { stopNative(); } catch { /* Closing the lease stops the camera, and late readings are already dropped. */ }
    };
    this.stopWatching = stop;
    return stop;
  }

  /** Spoken guidance and light signals help the person; a failure never affects the photos or the lease. */
  say(text: string): void {
    if (text.trim().length === 0 || text.length > 200) throw new PhotoCaptureError('invalid_prompt');
    this.cue((lease, scope) => this.port.say(lease, text, scope));
  }
  signalPerson(kind: CaptureSignal): void { this.cue((lease, scope) => this.port.signal(lease, kind, scope)); }
  private cue(send: (lease: CaptureLease, scope: CaptureScope) => void): void {
    if (this.invalidated || this.signal.aborted || !this.isCurrentSession() || !this.lease || !this.scope) return;
    try { send(this.lease, this.scope); } catch { /* The screen still shows the same instruction. */ }
  }

  private analysisCurrent(consent: PhotoAnalysisConsent): boolean {
    try {
      return !!this.lease && !!this.scope && !this.invalidated && !this.signal.aborted && this.isCurrentSession()
        && this.consentCurrent?.(consent) === true
        && this.port.isAnalysisCurrent?.(this.lease, consent, this.scope) === true && !this.invalidated;
    } catch { return false; }
  }

  async analyze(decision: PhotoAnalysisConsent, options: AnalysisOptions = {}): Promise<PhotoAnalysisResult> {
    this.assertCurrent();
    const lease = this.lease, scope = this.scope, analyze = this.port.analyze;
    if (this.phase !== 'active' || !lease?.operationId || !scope || !analyze || !this.port.isAnalysisCurrent) {
      throw new PhotoCaptureError('analysis_unavailable');
    }
    if (this.port.synthetic !== true && !photoCaptureEnabled()) {
      throw new PhotoCaptureError('analysis_unqualified');
    }
    const front = this.frames.find(f => f.view === 'front'), side = this.frames.find(f => f.view === 'side');
    if (!front || (this.views.includes('side') && !side)) throw new PhotoCaptureError('pair_required');
    const consent: PhotoAnalysisConsent = Object.freeze({ purpose: 'on_device_ratios_v1', decision: 'allow',
      leaseId: lease.leaseId, operationId: lease.operationId, frontFrameId: front.frameId, sideFrameId: side?.frameId ?? null });
    if (scope.choices.photos.choice !== 'session_only' || scope.choices.derived.choice !== 'session_only'
      || !decision || Object.keys(decision).sort().join(',') !== 'decision,frontFrameId,leaseId,operationId,purpose,sideFrameId'
      || decision.decision !== 'allow' || decision.purpose !== consent.purpose || decision.leaseId !== consent.leaseId
      || decision.operationId !== consent.operationId || decision.frontFrameId !== consent.frontFrameId
      || decision.sideFrameId !== consent.sideFrameId || !this.consentCurrent) {
      throw new PhotoCaptureError('analysis_consent_required');
    }
    this.analysis = null;
    this.phase = 'analyzing';
    try {
      const pending = Promise.resolve().then(async () => {
        if (!this.analysisCurrent(consent)) throw new PhotoCaptureError('stale_session');
        try { return await analyze(lease, consent, scope); }
        catch {
          throw new PhotoCaptureError(this.analysisCurrent(consent) ? 'analysis_unavailable' : 'stale_session');
        }
      });
      this.pending = pending;
      const response = await pending;
      if (!this.analysisCurrent(consent)) throw new PhotoCaptureError('stale_session');
      const result = measurePhotoPair(response, consent, this.port.synthetic === true, options);
      if (!result) throw new PhotoCaptureError('invalid_analysis');
      this.analysis = { consent, result };
      this.phase = 'active';
      return result;
    } catch (error) {
      await this.close('error');
      if (error instanceof PhotoCaptureError) throw error;
      throw new PhotoCaptureError('analysis_unavailable');
    } finally { this.pending = null; }
  }

  async permissionStatus(scope: CaptureScope): Promise<CapturePermission> {
    return this.permissionOperation(scope, false);
  }
  async requestPermission(scope: CaptureScope): Promise<CapturePermission> {
    return this.permissionOperation(scope, true);
  }
  private async permissionOperation(scope: CaptureScope, request: boolean): Promise<CapturePermission> {
    this.assertCurrent();
    if (this.phase !== 'idle') throw new PhotoCaptureError('busy');
    if (this.permissionRetirement.status === 'unknown') throw new PhotoCaptureError('permission_cleanup_unknown');
    const original = snapshotCaptureScope(scope, this.fence);
    if (!original) throw new PhotoCaptureError('scope_mismatch');
    request = request && this.port !== UNAVAILABLE_PHOTO_CAPTURE_PORT;
    const requestId = request ? this.originalRequestId() : '';
    this.phase = 'permission_request';
    const operation: CapturePermissionOperation = Object.freeze({ requestId, scope: original });
    if (request) this.permissionRetirement = Object.freeze({ operation, status: 'unknown' });
    try {
      let value: unknown;
      try { value = await (request ? this.port.requestPermission(original, requestId) : this.port.permissionStatus(original)); }
      catch { value = null; }
      this.assertCurrent();
      const keys = value && typeof value === 'object' ? Object.keys(value).sort().join(',') : '';
      const result = value as { status?: unknown; reason?: unknown; requestId?: unknown } | null;
      const suffix = request ? ',requestId,status' : ',status';
      const plain = request ? 'requestId,status' : 'status';
      const valid = result && (!request || result.requestId === requestId)
        && ((keys === plain && ['not_determined', 'granted', 'denied', 'restricted', 'unknown'].includes(result.status as string))
          || (keys === `reason${suffix}` && result.status === 'unavailable'
            && ['native_capture_unqualified', 'native_module_missing', 'configuration_missing', 'native_capture_unavailable'].includes(result.reason as string)));
      this.permission = valid ? Object.freeze(result!.status === 'unavailable'
        ? { status: 'unavailable', reason: result!.reason } : { status: result!.status }) as CapturePermission
        : Object.freeze({ status: 'unknown' });
      return this.permission;
    } finally {
      if (request) this.readPermissionRetirement(operation);
      if (!this.invalidated) this.phase = 'idle';
    }
  }

  private originalRequestId(): string {
    this.assertCurrent();
    const id = this.createRequestId ? this.createRequestId()
      : this.port.synthetic === true ? `synthetic-photo-${++sequence}` : null;
    this.assertCurrent();
    if (!opaqueToken(id)) throw new PhotoCaptureError('creator_identity_unavailable');
    return id;
  }

  private readPermissionRetirement(operation: CapturePermissionOperation): CapturePermissionRetirement {
    let status: CapturePermissionRetirement['status'] = 'unknown';
    try {
      const value = this.port.permissionRetirement(operation);
      const scope = value?.operation && snapshotCaptureScope(value.operation.scope, this.fence);
      if (value && Object.keys(value).sort().join(',') === 'operation,status'
        && value.operation && Object.keys(value.operation).sort().join(',') === 'requestId,scope'
        && value.operation.requestId === operation.requestId && scope
        && JSON.stringify(scope) === JSON.stringify(operation.scope)
        && ['retired', 'not_requested'].includes(value.status)) status = value.status;
    } catch { /* Only an exact producer witness retires the original OS request; settlement is insufficient. */ }
    this.permissionRetirement = Object.freeze({ operation, status });
    return this.permissionRetirement;
  }

  async preview(view: CaptureView): Promise<CapturePreview> {
    this.assertCurrent();
    const frame = this.frames.find(value => value.view === view), lease = this.lease, scope = this.scope;
    if (this.phase !== 'active' || !frame || !lease || !scope) throw new PhotoCaptureError('preview_unavailable');
    const cached = this.previews.find(value => value.frameId === frame.frameId);
    if (cached) return cached;
    this.phase = 'previewing';
    try {
      const pending = Promise.resolve().then(() => { this.assertCurrent(); return this.port.preview(lease, frame, scope); });
      this.pending = pending;
      const value = await pending;
      this.assertCurrent();
      if (!value || Object.keys(value).sort().join(',') !== 'frameId,leaseId,previewId,view'
        || value.leaseId !== lease.leaseId || value.frameId !== frame.frameId || value.view !== view || !opaqueToken(value.previewId)) {
        throw new PhotoCaptureError('invalid_preview');
      }
      const preview = Object.freeze({ leaseId: lease.leaseId, frameId: frame.frameId, view, previewId: value.previewId });
      this.previews.push(preview); this.phase = 'active';
      return preview;
    } catch (error) { await this.close('error'); throw error; }
    finally { this.pending = null; }
  }

  async retake(view: CaptureView): Promise<CaptureRetakeResult> {
    this.assertCurrent();
    const frame = this.frames.find(value => value.view === view), lease = this.lease, scope = this.scope;
    if (this.phase !== 'active' || !frame || !lease || !scope) throw new PhotoCaptureError('retake_unavailable');
    // The obsolete selected frame and preview disappear before dispatch; the other view remains staged.
    this.analysis = null;
    this.frames = this.frames.filter(value => value !== frame);
    this.previews = this.previews.filter(value => value.frameId !== frame.frameId);
    this.invalidatePreview(frame);
    this.phase = 'retaking';
    try {
      const pending = Promise.resolve().then(() => { this.assertCurrent(); return this.port.retake(lease, frame, scope); });
      this.pending = pending;
      const value = this.replacement(await pending, lease, frame);
      if (value.status === 'captured') this.frames.push(Object.freeze({ leaseId: lease.leaseId, frameId: value.frameId, view }));
      this.phase = 'active';
      return value;
    } catch (error) { await this.close('error'); throw error; }
    finally { this.pending = null; }
  }

  /** Adds another stand to a view. The new handle covers the old frames too, so any earlier decision no longer matches. */
  async extend(view: CaptureView, replaceLatest: boolean): Promise<CaptureRetakeResult> {
    this.assertCurrent();
    const frame = this.frames.find(value => value.view === view), lease = this.lease, scope = this.scope;
    if (this.phase !== 'active' || !frame || !lease || !scope) throw new PhotoCaptureError('retake_unavailable');
    this.analysis = null;
    this.phase = 'capturing';
    try {
      const pending = Promise.resolve().then(() => { this.assertCurrent(); return this.port.extend(lease, frame, scope, replaceLatest); });
      this.pending = pending;
      const value = this.replacement(await pending, lease, frame);
      // A failed stand leaves the earlier frames and their handle as they were.
      if (value.status === 'captured') {
        this.frames = this.frames.map(held => held === frame ? Object.freeze({ leaseId: lease.leaseId, frameId: value.frameId, view }) : held);
        this.previews = this.previews.filter(preview => preview.frameId !== frame.frameId);
      }
      this.phase = 'active';
      return value;
    } catch (error) { await this.close('error'); throw error; }
    finally { this.pending = null; }
  }

  private replacement(value: CaptureRetakeResult, lease: CaptureLease, frame: CaptureFrame): CaptureRetakeResult {
    this.assertCurrent();
    if (!value || value.leaseId !== lease.leaseId || value.view !== frame.view || value.replacedFrameId !== frame.frameId
      || !((value.status === 'captured' && Object.keys(value).sort().join(',') === 'frameId,leaseId,replacedFrameId,status,view'
        && opaqueToken(value.frameId) && !this.seenFrames.has(value.frameId))
        || (value.status === 'failed' && Object.keys(value).sort().join(',') === 'leaseId,reason,replacedFrameId,status,view'
          && value.reason === 'capture_failed'))) throw new PhotoCaptureError('invalid_retake');
    if (value.status === 'captured') this.seenFrames.add(value.frameId);
    return Object.freeze({ ...value });
  }

  private invalidatePreview(frame: CaptureFrame | null): void {
    if (!this.lease || !this.scope) return;
    this.previewInvalidation = 'unknown';
    try {
      const value = this.port.invalidatePreviews(this.lease, frame, this.scope);
      if (value && Object.keys(value).sort().join(',') === 'leaseId,status'
        && value.leaseId === this.lease.leaseId && value.status === 'invalidated') this.previewInvalidation = 'invalidated';
    } catch { /* Rendering lifetime remains unknown; original lease cleanup still proceeds without a retry. */ }
  }

  // Invalidate before awaiting native work. Complete release also requires original permission retirement, never erasure.
  close(_reason: CaptureCloseReason): Promise<CaptureCleanup> {
    this.invalidated = true;
    this.stopWatching?.();
    this.analysis = null;
    this.seenFrames.clear();
    this.frames = [];
    this.previews = [];
    this.permission = null;
    this.signal.removeEventListener('abort', this.abort);
    if (this.cleanup) return this.cleanup;
    this.invalidatePreview(null);
    this.phase = 'closing';
    const originalLease = this.lease;
    const pending = this.pending;
    const permission = this.permissionRetirement.operation
      ? this.readPermissionRetirement(this.permissionRetirement.operation) : this.permissionRetirement;
    const scope = this.scope;
    this.cleanup = (async () => {
      if (pending) { try { await pending; } catch { /* Exact lease still needs cancellation after an acquire failure. */ } }
      // An acknowledgement may arrive after invalidation; it adds custody identity, never current-session authority.
      const lease = this.lease ?? originalLease;
      let status: CaptureCleanup['status'] = 'released';
      if (lease) {
        status = 'unknown';
        try {
          const result = await this.port.cancel(lease, scope ?? undefined);
          if (result.leaseId === lease.leaseId && result.status === 'released') status = 'released';
        } catch { /* Preserve the original lease on an uncertain native effect; do not retry automatically. */ }
      }
      const leaseStatus = status;
      if (permission.status === 'unknown') status = 'unknown';
      this.phase = status;
      return Object.freeze({ lease, status, leaseStatus, permissionRetirement: permission, erasureConfirmed: false });
    })();
    return this.cleanup;
  }

  private assertCurrent(): void {
    if (this.invalidated || this.signal.aborted || !this.isCurrentSession()) {
      void this.close('account_change');
      throw new PhotoCaptureError('stale_session');
    }
  }
}
