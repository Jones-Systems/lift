// Body-part colors, a try-out. Nothing shows until an address asks for it (`withColors` in keep.ts).
import type { Screens } from '../../core/screen';
import { PartColors, PartCount } from './Colors';
import { WeekParts } from './Week';

export const screens: Screens = {
  'part-colors': { title: 'Body part colors', Component: PartColors, place: 'page', tab: 'more' },
  'week-parts': { title: 'Sets this week', Component: WeekParts, place: 'page', tab: 'today' },
  'sets-count': { title: 'How sets count', Component: PartCount, place: 'sheet', tab: 'today' },
};
