// The ten versions in order. The first seven differ in arrangement; the last three dress the strongest arrangements differently.
import type { Version } from './index';
import { field, layer, lettering } from './look';
import { MapToday, MapWork } from './V1';
import { LineToday, LineWork } from './V2';
import { MonthToday, SplitWork } from './V3';
import { BoardToday, BoardWork } from './V4';
import { DeckToday, DeckWork } from './V5';
import { TalkToday, TalkWork } from './V6';
import { ThumbToday, ThumbWork } from './V7';

export const VERSIONS: readonly Version[] = [
  { title: '1. Body map, week by muscle', Today: MapToday, Work: MapWork },
  { title: '2. The day as a line', Today: LineToday, Work: LineWork },
  { title: '3. Month first, day below', Today: MonthToday, Work: SplitWork },
  { title: '4. Every set on one board', Today: BoardToday, Work: BoardWork },
  { title: '5. One movement a page, sideways', Today: DeckToday, Work: DeckWork },
  { title: '6. A conversation with the plan in it', Today: TalkToday, Work: TalkWork },
  { title: '7. One hand, minutes on a ruler', Today: ThumbToday, Work: ThumbWork },
  { title: '8. Body map, steel field', Today: MapToday, Work: MapWork, look: field },
  { title: '9. Set board, led by lettering', Today: BoardToday, Work: BoardWork, look: lettering },
  { title: '10. Ruler, light in layers', Today: ThumbToday, Work: ThumbWork, look: layer },
];
