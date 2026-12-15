import { requireNativeView } from 'expo';
import type { ComponentType, RefObject } from 'react';
import type { ViewProps } from 'react-native';
import { bindFormNativeModule } from '../native/runtime';
import { BODY_CAPABILITIES } from './capabilities';
import {
  PHOTO_CAPTURE_QUALIFICATION, createPhotoCapturePort, type CaptureCleanup, type PhotoCapturePort,
  type PhotoCapturePreviewRenderer,
} from './capture';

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
export type PhotoBinding = Readonly<{ port: PhotoCapturePort; Preview: ComponentType<PhotoPreviewProps> }>;

// Tests substitute this resolver. Neither host props nor a native module can set the synthetic exemption.
export function qualifiedCapture(): PhotoBinding | null {
  if (BODY_CAPABILITIES.cameraCapture.status !== 'qualified'
    || BODY_CAPABILITIES.automaticEstimates.status !== 'qualified'
    || !Object.values(PHOTO_CAPTURE_QUALIFICATION).every(Boolean)) return null;
  try {
    const { module } = bindFormNativeModule<PhotoCapturePort>('FormPhotoCapture');
    if (!module || module.synthetic !== undefined || !module.permissionStatus || !module.requestPermission
      || !module.permissionRetirement || !module.preview || !module.retake || !module.invalidatePreviews
      || !module.analyze || !module.isAnalysisCurrent) return null;
    const port = createPhotoCapturePort(module);
    if (port.synthetic) return null;
    return { port, Preview: requireNativeView<PhotoPreviewProps>('FormPhotoCapture') };
  } catch { return null; }
}
