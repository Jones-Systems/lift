import { requireNativeView } from 'expo';
import type { ComponentType, RefObject } from 'react';
import type { ViewProps } from 'react-native';
import { bindFormNativeModule } from '../native/runtime';
import { BODY_CAPABILITIES, isUsable } from './capabilities';
import {
  createPhotoCapturePort, photoCaptureEnabled, watchReadings, type CaptureCleanup, type NativeReadings, type PhotoCaptureLiveRenderer,
  type PhotoCapturePort, type PhotoCapturePreviewRenderer,
} from './capture';
import { readSavedHeight, type SavedHeight } from './capture/savedHeight';

/** Stable for one sign-in. The shell guard includes the original auth guard, even on a same-account sign-in. */
export type PhotoSession = Readonly<{
  accountId: string;
  sessionGeneration: string;
  signal: AbortSignal;
  isCurrentSession(): boolean;
  createRequestId(): string;
  retainCleanup(result: Promise<CaptureCleanup>): void;
}>;

export type PhotoPreviewProps = ViewProps & { ref: RefObject<PhotoCapturePreviewRenderer | null> };
export type PhotoLiveProps = ViewProps & { ref: RefObject<PhotoCaptureLiveRenderer | null> };
export type PhotoBinding = Readonly<{
  port: PhotoCapturePort;
  Preview: ComponentType<PhotoPreviewProps>;
  Live: ComponentType<PhotoLiveProps>;
  /** The height already in this sign-in's profile, to fill in the optional field. */
  savedHeight?(session: PhotoSession): Promise<SavedHeight | null>;
}>;

// Tests substitute this resolver. Neither host props nor a native module can set the synthetic exemption.
// Without the iOS native module (web, Android, Expo Go, older builds) this returns null and Body keeps manual entry.
export function qualifiedCapture(): PhotoBinding | null {
  if (!isUsable(BODY_CAPABILITIES.cameraCapture) || !isUsable(BODY_CAPABILITIES.automaticEstimates)
    || !photoCaptureEnabled()) return null;
  try {
    const { module } = bindFormNativeModule<PhotoCapturePort & Partial<NativeReadings>>('FormPhotoCapture');
    if (!module || module.synthetic !== undefined || !module.permissionStatus || !module.requestPermission
      || !module.permissionRetirement || !module.preview || !module.retake || !module.invalidatePreviews
      || !module.analyze || !module.isAnalysisCurrent || !module.live || !module.addListener || !module.extend
      || !module.say || !module.signal) return null;
    const { live, addListener } = module;
    const readings: NativeReadings = { live: live.bind(module), addListener: addListener.bind(module) };
    const native = createPhotoCapturePort(module);
    if (native.synthetic) return null;
    return {
      port: Object.freeze({ ...native, watch: watchReadings(readings) }),
      Preview: requireNativeView<PhotoPreviewProps>('FormPhotoCapture'),
      Live: requireNativeView<PhotoLiveProps>('FormPhotoCapture', 'FormPhotoLiveView'),
      savedHeight: session => readSavedHeight(() => session.isCurrentSession()),
    };
  } catch { return null; }
}
