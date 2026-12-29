import React, { useCallback, useEffect } from 'react';
import { BackHandler } from 'react-native';
import type { Journey } from '../model';
import { ReminderNotice } from './ReminderNotice';
import { ReminderPage } from './ReminderPage';
import { SnackChoose } from './SnackChoose';
import { todayOf } from './SnackCredits';
import { SnackDone } from './SnackDone';
import { snackPlan, suggestSnack, type SnackPlan } from './SnackModel';
import { land } from './SnackParts';
import { SnackPlayer } from './SnackPlayer';
import { isBrief, minutesOfRun, setsOfRun, type Run } from './SnackRun';
import { useExtras } from './store';

/** What is open over the page: choosing, moving, the end of a snack, or its reminders. */
export type SnackView = { at: 'choose' } | { at: 'play'; plan?: string } | { at: 'done'; snack: string; /** Under a minute, so the page does not claim one. */ brief?: boolean } | { at: 'notice' } | { at: 'reminders' };
export type SnackPath = { go(view: SnackView): void; swap(view: SnackView): void; back(): void; close(): void };

function Running({ j, path, id }: { j: Journey; path: SnackPath; id?: string }) {
  const { snacks, addSnack } = useExtras();
  const [plan] = React.useState<SnackPlan>(() => snackPlan(id) ?? suggestSnack(snacks, j.data.sample?.setup.gear === 'bodyweight'));
  const today = todayOf(j);
  const { swap } = path;
  const finish = useCallback((run: Run) => {
    swap({ at: 'done', brief: isBrief(run), snack: addSnack({ day: today, minutes: minutesOfRun(run), name: plan.name, movement: plan.movement, sets: setsOfRun(run) }) });
  }, [addSnack, plan, swap, today]);
  return <SnackPlayer j={j} plan={plan} leave={path.close} finish={finish} />;
}

/** Everything about a snack happens over the page it was opened from, and gives that page back untouched. */
export function SnackScreens({ j, view, path }: { j: Journey; view: SnackView; path: SnackPath }) {
  const { back } = path;
  useEffect(() => {
    const press = BackHandler.addEventListener('hardwareBackPress', () => { back(); return true; });
    return () => press.remove();
  }, [back]);
  // Opening a page and closing the last one both leave the control that was pressed behind.
  useEffect(() => { land(); return land; }, []);
  const start = (plan: SnackPlan) => path.swap({ at: 'play', plan: plan.id });
  const reminders = () => path.go({ at: 'reminders' });
  switch (view.at) {
    case 'play': return <Running j={j} path={path} id={view.plan} />;
    case 'choose': return <SnackChoose j={j} start={start} back={path.back} reminders={reminders} />;
    case 'done': return <SnackDone j={j} id={view.snack} brief={view.brief} close={path.close} another={() => path.swap({ at: 'choose' })} reminders={reminders} />;
    case 'notice': return <ReminderNotice j={j} start={start} back={path.back} reminders={() => path.swap({ at: 'reminders' })} />;
    case 'reminders': return <ReminderPage j={j} back={path.back} example={() => path.go({ at: 'notice' })} />;
  }
}
