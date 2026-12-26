import type { ScreenProps, Theme } from '../../contract';
import type { Room } from './model';

/** What every group screen is given. Colors and type always come from `theme`. */
export type Common = Pick<ScreenProps, 'design' | 'reduced'> & { theme: Theme };
/** How much of the room's header shows: the whole landscape, a slim bar with the tabs, or only the slim bar while someone writes. */
export type HeaderMode = 'full' | 'slim' | 'writing';
export type RoomProps = Common & { room: Room; change(room: Room): void };
