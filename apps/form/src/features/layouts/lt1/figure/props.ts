import type { Group, MoveId } from '../data';

export type FigureProps = {
  move: MoveId; /** Repeats the movement. Otherwise it holds the moment `at`. */ play?: boolean; at?: number;
  /** Without weights in the hands. */ bare?: boolean;
  /** Stands still and shows how far each muscle group is through its week, 0 to 1. */ load?: Partial<Record<Group, number>>;
  /** The colour behind the figure. */ ground: string; yaw?: number; zoom?: number; pitch?: number; label: string; /** Changes to the usual clothes. */ cloth?: Partial<Record<string, string>>; testID?: string;
};
