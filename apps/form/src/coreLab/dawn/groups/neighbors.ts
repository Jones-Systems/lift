// What someone decides about a person, rather than about one message. It holds in every group they are in, and each
// decision can be taken back. Nothing here is sent anywhere.
import type { Identity, Reason, Room } from './model';

const toggled = (list: readonly Identity[] = [], who: Identity, on: boolean) => [...list.filter(name => name !== who), ...(on ? [who] : [])];
export const block = (rooms: readonly Room[], who: Identity, on: boolean): Room[] => rooms.map(room => ({ ...room, blocked: toggled(room.blocked, who, on) }));
export const hush = (rooms: readonly Room[], who: Identity, on: boolean): Room[] => rooms.map(room => ({ ...room, hushed: toggled(room.hushed, who, on) }));
export const report = (rooms: readonly Room[], who: Identity, reason?: Reason): Room[] => rooms.map(room => {
  const { [who]: _, ...others } = room.reported ?? {};
  return { ...room, reported: reason ? { ...others, [who]: reason } : others };
});
/** Someone blocked or hidden stays that way in a group that is joined later. */
export const carried = (joined: Room, rooms: readonly Room[]): Room =>
  rooms.length ? { ...joined, blocked: rooms[0].blocked, hushed: rooms[0].hushed, reported: rooms[0].reported } : joined;

/** A line each sample person wrote about themselves. Nothing about bodies, weights or how often they come. */
export const ownLine: Partial<Record<Identity, string>> = {
  Acorn: 'Up early most days, and usually has the coffee on.',
  Sunbeam: 'Back after a long break, and taking it one morning at a time.',
  'Red Kite': 'Partial to slow, steady sets and a long stretch.',
  Otter: 'Firmly in favor of rest days.',
  Bumblebee: 'New here, and happy to listen in.',
};
