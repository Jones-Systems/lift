import type { ScreenProps, Theme } from '../../contract';
import type { Room } from './model';

/** What every group screen is given. Colors and type always come from `theme`. */
export type Common = Pick<ScreenProps, 'design' | 'reduced'> & { theme: Theme };
export type RoomProps = Common & { room: Room; change(room: Room): void };
