import type { CaptureLease, CapturePermission, CapturePermissionOperation, CaptureReadiness, CaptureScope, CaptureView,
  PhotoCaptureGuidancePort, PhotoCaptureLivePort, PhotoCapturePort } from './types';

type BoundPhotoCapturePort = Readonly<PhotoCapturePort & PhotoCaptureGuidancePort & PhotoCaptureLivePort>;
/** What the native module adds: readings arrive as module events while live checks are on for one view. */
export type NativeReadings = Readonly<{
  addListener(event: 'onPositionReading', listener: (value: unknown) => void): { remove(): void };
  live(lease: CaptureLease, view: CaptureView | null, scope: CaptureScope): Promise<unknown>;
}>;
const missingPermission = (): CapturePermission => ({ status: 'unavailable', reason: 'native_module_missing' });
export const UNAVAILABLE_PHOTO_CAPTURE_PORT: BoundPhotoCapturePort = Object.freeze({
  availability: async (): Promise<CaptureReadiness> => ({ ready: false, reason: 'native_module_missing' }),
  acquire: async () => { throw new Error('native_capture_unqualified'); },
  capture: async () => { throw new Error('native_capture_unqualified'); },
  cancel: async (lease: CaptureLease) => ({ leaseId: lease.leaseId, status: 'unknown' as const }),
  permissionStatus: async () => missingPermission(),
  requestPermission: async (_scope: CaptureScope, requestId: string) => ({ ...missingPermission(), requestId }),
  permissionRetirement: (operation: CapturePermissionOperation) => ({ operation, status: 'not_requested' as const }),
  preview: async () => { throw new Error('native_capture_unqualified'); },
  retake: async () => { throw new Error('native_capture_unqualified'); },
  invalidatePreviews: (lease: CaptureLease) => ({ leaseId: lease.leaseId, status: 'unknown' as const }),
  watch: () => () => {},
  extend: async () => { throw new Error('native_capture_unqualified'); },
  say: () => {},
  signal: () => {},
});

/** Listens before asking for readings, and stops listening before asking them to end, so none is missed or late. */
export function watchReadings(module: NativeReadings): PhotoCaptureLivePort['watch'] {
  return (lease, view, scope, onReading, onError) => {
    const subscription = module.addListener('onPositionReading', onReading);
    let live = true;
    module.live(lease, view, scope).catch(() => { if (live) onError(); });
    return () => {
      live = false;
      subscription.remove();
      // A refusal here means the lease already ended, and the camera with it.
      module.live(lease, null, scope).catch(() => {});
    };
  };
}

// WS01 owns binding FormPhotoCapture in src/native/runtime.ts; importing this seam never probes a device.
export function createPhotoCapturePort(module: PhotoCapturePort | null): BoundPhotoCapturePort {
  if (!module || module === UNAVAILABLE_PHOTO_CAPTURE_PORT) return UNAVAILABLE_PHOTO_CAPTURE_PORT;
  return Object.freeze({
    ...(module.synthetic === true ? { synthetic: true as const } : {}),
    availability: module.availability.bind(module),
    acquire: module.acquire.bind(module),
    capture: module.capture.bind(module),
    analyze: module.analyze?.bind(module),
    isAnalysisCurrent: module.isAnalysisCurrent?.bind(module),
    cancel: module.cancel.bind(module),
    permissionStatus: module.permissionStatus?.bind(module) ?? UNAVAILABLE_PHOTO_CAPTURE_PORT.permissionStatus,
    requestPermission: module.requestPermission?.bind(module) ?? UNAVAILABLE_PHOTO_CAPTURE_PORT.requestPermission,
    permissionRetirement: module.permissionRetirement?.bind(module) ?? (module.requestPermission
      ? (operation: CapturePermissionOperation) => ({ operation, status: 'unknown' as const })
      : UNAVAILABLE_PHOTO_CAPTURE_PORT.permissionRetirement),
    preview: module.preview?.bind(module) ?? UNAVAILABLE_PHOTO_CAPTURE_PORT.preview,
    retake: module.retake?.bind(module) ?? UNAVAILABLE_PHOTO_CAPTURE_PORT.retake,
    invalidatePreviews: module.invalidatePreviews?.bind(module) ?? UNAVAILABLE_PHOTO_CAPTURE_PORT.invalidatePreviews,
    watch: module.watch?.bind(module) ?? UNAVAILABLE_PHOTO_CAPTURE_PORT.watch,
    extend: module.extend?.bind(module) ?? UNAVAILABLE_PHOTO_CAPTURE_PORT.extend,
    say: module.say?.bind(module) ?? UNAVAILABLE_PHOTO_CAPTURE_PORT.say,
    signal: module.signal?.bind(module) ?? UNAVAILABLE_PHOTO_CAPTURE_PORT.signal,
  });
}
