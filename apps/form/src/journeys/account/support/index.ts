import { useState } from 'react';
import type { HomeSlotContext } from '../../../features/contract';
import { appModeFrom } from '../../../settings/appMode';
import type { JourneyPort, Preferences, Problem } from '../../port';
import { useAccountCues } from './cues';
import { useAccountSchedule } from './schedule';
import { useSupportSession } from './session';

type Support = Pick<JourneyPort, 'prefs' | 'updatePrefs' | 'primary' | 'pin' | 'schedule' | 'catalog'> & {
  issue?: Problem; recordingHold?: Problem;
};

export function useAccountSupport(ctx: HomeSlotContext, activeExerciseIds: string[]): Support {
  const session = useSupportSession(ctx);
  const schedule = useAccountSchedule(session, ctx, activeExerciseIds.length > 0);
  const cues = useAccountCues(session, ctx.exercises, activeExerciseIds);
  const [display, setDisplay] = useState<Omit<Preferences, 'unit' | 'advanced'>>({
    reducedMotion: false, largeText: false, speak: false, rate: 1, restSeconds: 60,
  });
  const prefs = {
    ...display, unit: ctx.account.preferences.loadUnit, advanced: appModeFrom(ctx.account) === 'advanced',
    reducedMotion: display.reducedMotion || ctx.presentation?.effectiveAnimationStyle === 'static',
  };
  function updatePrefs({ unit, advanced, ...local }: Partial<Preferences>) {
    if (!session.current()) return;
    if (Object.keys(local).length) setDisplay(previous => ({ ...previous, ...local }));
    if ((unit !== undefined && unit !== prefs.unit) || (advanced !== undefined && advanced !== prefs.advanced)) {
      ctx.openSettings();
    }
  }
  return { ...cues, schedule, prefs, updatePrefs };
}
