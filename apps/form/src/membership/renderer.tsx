// `renderMembership` for FormAccountAppProps: one consumer per pushed route context, created after mount (so a
// StrictMode double effect never reuses a disposed consumer) and disposed with its integration session on exit.
// Unfinished App Store transactions are never finished here, so leaving mid-purchase loses nothing: StoreKit
// redelivers them and the next session's Check again or restore reconciles them.
import { useEffect, useState, type ReactNode } from 'react';
import type { FeatureSlotContext } from '../features/contract';
import { createMembershipSession, type MembershipSessionOptions } from '../integration/membershipSession';
import type { FamilyPorts } from './family.types';
import { createMembershipConsumer, type MembershipConsumer } from './membershipConsumer';
import { MembershipScreen } from './MembershipScreen';

export type MembershipRendererOptions = {
  /** StoreKit native port, allowlisted products and key issuer. Omitted: purchases read as unavailable. */
  session?: MembershipSessionOptions | ((context: FeatureSlotContext) => MembershipSessionOptions);
  /** Root-owned family ports bound to the same account session. Omitted: no family section. */
  family?: (context: FeatureSlotContext) => FamilyPorts | undefined;
  formatDate?: (iso: string) => string;
};

export function createMembershipRenderer(options: MembershipRendererOptions = {}): (context: FeatureSlotContext) => ReactNode {
  return context => <MembershipHost context={context} options={options} />;
}

function MembershipHost({ context, options }: { context: FeatureSlotContext; options: MembershipRendererOptions }) {
  const [consumer, setConsumer] = useState<MembershipConsumer | null>(null);
  useEffect(() => {
    const sessionOptions = typeof options.session === 'function' ? options.session(context) : options.session;
    const session = createMembershipSession(context, sessionOptions);
    const next = createMembershipConsumer({
      scope: { accountId: context.account.accountId, generation: context.sessionGeneration, isCurrent: () => context.isCurrentSession() },
      membership: session.ports,
      family: options.family?.(context),
    });
    setConsumer(next);
    void next.load();
    void next.loadFamily();
    return () => { next.dispose(); session.dispose(); };
  }, [context, options]);
  return <MembershipScreen consumer={consumer} accountId={context.account.accountId} onBack={() => context.close()} formatDate={options.formatDate} />;
}
