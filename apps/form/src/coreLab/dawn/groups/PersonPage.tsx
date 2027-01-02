// One person in a group. Blocking lives here, one step away from any message.
import type { Common } from './shared';
import type { Identity, Room } from './model';
import { Words } from './lettering';
import { Frame } from './DirectoryFrame';

export type PersonStart = 'block';
export function PersonPage({ theme, back }: Common & { room: Room; rooms: Room[]; who: Identity; start?: PersonStart; change(room: Room): void; back(): void }) {
  return <Frame theme={theme} back={back} testID="groups-person"><Words theme={theme} role="title">A person</Words></Frame>;
}
