import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { commandKey } from '../api/client';
import type { FeatureSlotContext } from '../features/contract';
import { bindHealthKitNative, getHealthKitCapabilities } from '../native/healthKit';
import { FormHealthQuerySource } from '../native/healthKit.query';
import type { FormHealthQueryNative } from '../native/healthKit.types';
import { clearHealthDevice, createHealthConnection, type HealthAvailability, type HealthConnection } from './connection';
import { healthDeviceStore } from './device';
import { HealthScreen } from './HealthScreen';

type SessionContext = Pick<FeatureSlotContext, 'account' | 'sessionGeneration' | 'isCurrentSession' | 'resources'>;
// The phone reader does one thing at a time, so the screen joins the session's connection instead of competing with it.
let shared: { session: string; connection: HealthConnection } | null = null;

function queryNative(binding = bindHealthKitNative()): FormHealthQueryNative {
  if (!binding.module) throw new Error('health_native_unavailable');
  return binding.module as FormHealthQueryNative;
}

/** After the account is deleted: removes what this phone still holds for it, or rejects. */
export async function clearHealthData(accountId: string): Promise<void> {
  shared?.connection.dispose();
  await clearHealthDevice(healthDeviceStore(accountId), async (identity, receipt) => queryNative().eraseQueryPosition(identity, receipt), commandKey);
}

function connectionFor(ctx: SessionContext): HealthConnection {
  const binding = bindHealthKitNative();
  return createHealthConnection({
    accountId: ctx.account.accountId, sessionGeneration: ctx.sessionGeneration, isCurrentSession: ctx.isCurrentSession,
    api: ctx.resources.api, source: new FormHealthQuerySource(binding), store: healthDeviceStore(ctx.account.accountId),
    async availability(): Promise<HealthAvailability> {
      const { available, reason } = await getHealthKitCapabilities(binding);
      return available ? 'available' : reason === 'platform_unsupported' || reason === 'unavailable_device' || reason === 'restricted' ? 'phone' : 'build';
    },
    erase: async (identity, receipt) => queryNative(binding).eraseQueryPosition(identity, receipt),
    waiting: async identity => queryNative(binding).waitingQuery(identity),
    newKey: commandKey, now: () => new Date(), timeZone: () => Intl.DateTimeFormat().resolvedOptions().timeZone,
  });
}

function HealthSlot({ ctx }: { ctx: FeatureSlotContext }) {
  const [connection, setConnection] = useState<HealthConnection | null>(null);
  useEffect(() => {
    if (shared?.session === ctx.sessionGeneration) { setConnection(shared.connection); return; }
    const next = connectionFor(ctx);
    setConnection(next);
    return () => next.dispose();
  }, [ctx.sessionGeneration]);
  return connection ? <HealthScreen connection={connection} onBack={ctx.close} /> : null;
}

/** Keeps a connection made on this phone up to date while the person uses Form. Draws nothing and never asks for access. */
export function HealthAutoSync({ ctx }: { ctx: SessionContext }) {
  useEffect(() => {
    const connection = connectionFor(ctx), mine = { session: ctx.sessionGeneration, connection };
    shared = mine;
    void connection.keepUp();
    const app = AppState.addEventListener('change', state => { if (state === 'active') void connection.keepUp(); });
    return () => { app.remove(); if (shared === mine) shared = null; connection.dispose(); };
  }, [ctx.sessionGeneration]);
  return null;
}

/** Mount through FormAccountApp's Apple Health seam, which also adds the Settings row. */
export const renderHealth = (ctx: FeatureSlotContext) => <HealthSlot key={ctx.sessionGeneration} ctx={ctx} />;
