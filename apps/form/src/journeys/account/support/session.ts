import { useLayoutEffect, useRef, useState } from 'react';
import { ApiError } from '../../../api/client';
import type { HomeSlotContext } from '../../../features/contract';

/** The shell keys Home by sign-in, including a new sign-in to the same account. */
export function useSupportSession(ctx: HomeSlotContext) {
  const latest = useRef(ctx);
  latest.current = ctx;
  const mounted = useRef(true);
  useLayoutEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  const [session] = useState(() => {
    const { resources, account, sessionGeneration } = ctx;
    const current = () => mounted.current && latest.current.resources === resources &&
      latest.current.sessionGeneration === sessionGeneration && latest.current.account.accountId === account.accountId &&
      latest.current.isCurrentSession();
    return {
      resources, current,
      handleAuth(error: unknown) {
        if (error instanceof ApiError && error.status === 401 && current()) void latest.current.reload();
      },
    };
  });
  return session;
}

export type SupportSession = ReturnType<typeof useSupportSession>;

export function uncertainWrite(error: unknown) {
  return !(error instanceof ApiError) || error.effectUnknown || error.originalEffectUnknown || error.code === 'invalid_response';
}
