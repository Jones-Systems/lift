// Looking for a group: search, filters, and who each group is for.
import type { Common } from './shared';
import type { Listing, Room } from './model';
import { Words } from './lettering';
import { Frame } from './DirectoryFrame';

export type FindStart = 'filtered' | 'none';
export function Find({ theme, back }: Common & { rooms: Room[]; start?: FindStart; open(group: Listing): void; back(): void }) {
  return <Frame theme={theme} back={back} testID="groups-find"><Words theme={theme} role="title">Find a group</Words></Frame>;
}
