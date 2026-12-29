import {stackPage} from './stack.mjs';
import {yearPage} from './year.mjs';
import {dayPage} from './day.mjs';

export const addsUpPages = () => [
  {path: 'variations/adds-up-stack/index.html', html: stackPage()},
  {path: 'variations/adds-up-year/index.html', html: yearPage()},
  {path: 'variations/adds-up-day/index.html', html: dayPage()},
];
