import type { DayId } from './data';
import type { Action } from './model';

/** Screens lie over the conversation, so closing one always returns to the same place in it. */
export type Route = { at: 'groups' } | { at: 'chat' } | { at: 'exercise'; id: string } | { at: 'train'; id: string } | { at: 'workout'; id: string } | { at: 'day'; day: DayId; from: Route } | { at: 'group' };
export type Sheet = null | { at: 'exercise' } | { at: 'workout' } | { at: 'question' } | { at: 'report'; id: string };
export type Go = (route: Route) => void;
export type Send = (action: Action) => void;
