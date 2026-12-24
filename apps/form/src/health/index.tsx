import { useEffect, useState } from 'react';
import { commandKey } from '../api/client';
import type { FeatureSlotContext } from '../features/contract';
import { bindHealthKitNative, getHealthKitCapabilities } from '../native/healthKit';
import { FormHealthQuerySource } from '../native/healthKit.query';
import type { FormHealthQueryNative } from '../native/healthKit.types';
import { createHealthConnection, type HealthAvailability, type HealthConnection } from './connection';
import { healthDeviceStore } from './device';
import { HealthScreen } from './HealthScreen';

function connectionFor(ctx: FeatureSlotContext): HealthConnection {
  const binding = bindHealthKitNative();
  return createHealthConnection({
    accountId: ctx.account.accountId, sessionGeneration: ctx.sessionGeneration, isCurrentSession: ctx.isCurrentSession,
    api: ctx.resources.api, source: new FormHealthQuerySource(binding), store: healthDeviceStore(ctx.account.accountId),
    async availability(): Promise<HealthAvailability> {
      const { available, reason } = await getHealthKitCapabilities(binding);
      return available ? 'available' : reason === 'platform_unsupported' || reason === 'unavailable_device' || reason === 'restricted' ? 'phone' : 'build';
    },
    async forget(context, journalId, serial, receipt) {
      if (!binding.module) throw new Error('health_native_unavailable');
      await (binding.module as FormHealthQueryNative).forgetQueryContext(context, journalId, serial, receipt);
    },
    newKey: commandKey, now: () => new Date(), timeZone: () => Intl.DateTimeFormat().resolvedOptions().timeZone,
  });
}

function HealthSlot({ ctx }: { ctx: FeatureSlotContext }) {
  const [connection, setConnection] = useState<HealthConnection | null>(null);
  useEffect(() => {
    const next = connectionFor(ctx);
    setConnection(next);
    return () => next.dispose();
  }, [ctx.sessionGeneration]);
  return connection ? <HealthScreen connection={connection} onBack={ctx.close} /> : null;
}

/** Mount through FormAccountApp's Apple Health seam, which also adds the Settings row. */
export const renderHealth = (ctx: FeatureSlotContext) => <HealthSlot key={ctx.sessionGeneration} ctx={ctx} />;
