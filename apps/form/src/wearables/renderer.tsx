// `renderHealth` for FormAccountAppProps: one HealthConnectionController per pushed route context, created after
// mount (so a StrictMode double effect never reuses a disposed controller) and disposed on exit. The root owns
// the native adapter, importer and API binding and passes them in; this renderer never constructs, cancels or
// disposes them, so leaving the screen cannot interrupt a fenced disconnect or a durable import.
import { useEffect, useState, type ReactNode } from 'react';
import { commandKey } from '../api/client';
import type { FeatureSlotContext } from '../features/contract';
import { HealthConnectionController, type HealthConnectionPorts } from './connection';
import { HEALTH_TYPES, HealthScreen } from './HealthScreen';
import type { FormHealthNative } from './native.js';

/** Root-provided ports for one route context; the session fence comes from the context itself. */
export type HealthPortsBinding = Omit<HealthConnectionPorts, 'isCurrentSession'>;

export type HealthRendererOptions = {
  ports(context: FeatureSlotContext): HealthPortsBinding;
  formatTime?: (ms: number) => string;
};

/**
 * Device-only binding: availability and the read-access request through a root-owned adapter, with no server
 * connection or importer yet, so Sync and Disconnect stay visibly unavailable with their reasons.
 */
export function deviceHealthPorts(native: Pick<FormHealthNative, 'availability' | 'requestRead' | 'cancelAll'>): HealthPortsBinding {
  return { native, types: HEALTH_TYPES, connection: null, importer: null, newKey: commandKey, now: Date.now };
}

export function createHealthRenderer(options: HealthRendererOptions): (context: FeatureSlotContext) => ReactNode {
  return context => <HealthHost context={context} options={options} />;
}

function HealthHost({ context, options }: { context: FeatureSlotContext; options: HealthRendererOptions }) {
  const [controller, setController] = useState<HealthConnectionController | null>(null);
  useEffect(() => {
    const next = new HealthConnectionController({ ...options.ports(context), isCurrentSession: () => context.isCurrentSession() });
    setController(next);
    void next.load();
    return () => next.dispose();
  }, [context, options]);
  return <HealthScreen controller={controller} onBack={() => context.close()} formatTime={options.formatTime} />;
}
