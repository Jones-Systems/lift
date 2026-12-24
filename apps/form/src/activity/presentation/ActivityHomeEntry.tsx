import { useEffect, useState, type ReactNode } from 'react';
import { ApiError } from '../../api/transport';
import type { HomeSlotContext } from '../../features/contract';
import { ActivityResources } from '../resources';

type Availability = 'checking' | 'on' | 'off';
// Home remounts on every visit. Remembering this session's answer stops the entry flickering.
let remembered: { session: string; availability: Availability } | null = null;

const recall = (session: string): Availability => remembered?.session === session ? remembered.availability : 'checking';

/** Only the server's own "activity is off" answer hides the entry; the Activity screen explains other failures. */
export function activityIsOff(error: unknown): boolean {
  return error instanceof ApiError && (error.status === 404 || error.code === 'activity_persistability_unavailable');
}

function useActivityAvailability(ctx: HomeSlotContext, enabled: boolean): Availability {
  const session = ctx.sessionGeneration;
  const [answer, setAnswer] = useState<{ session: string; availability: Availability } | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    const settle = (availability: Availability) => {
      if (!active || !ctx.isCurrentSession()) return;
      remembered = { session, availability };
      setAnswer(remembered);
    };
    new ActivityResources(ctx.resources.api).capabilities()
      .then(() => settle('on'), error => settle(activityIsOff(error) || recall(session) === 'off' ? 'off' : 'on'));
    return () => { active = false; };
  }, [session, enabled]);
  return answer?.session === session ? answer.availability : recall(session);
}

/** Gives Home its Activity entry only when this server can record activity. */
export function ActivityHomeEntry({ ctx, render }: { ctx: HomeSlotContext; render: (ctx: HomeSlotContext) => ReactNode }) {
  const availability = useActivityAvailability(ctx, ctx.openActivity !== undefined);
  if (availability === 'on' || !ctx.openActivity) return render(ctx);
  const { openActivity: _hidden, ...rest } = ctx;
  return render(rest);
}
