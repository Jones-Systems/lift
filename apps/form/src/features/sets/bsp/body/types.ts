import type { SkinId } from '../tokens';
export type Mark = { id: string; place: string; label?: string; tone: 'now' | 'settled' | 'always'; /** 0 to 1: how much of a mark there is to see. */ size?: number };
export type PointBodyProps = {
  skin: SkinId; marks: readonly Mark[]; view: 'front' | 'back'; /** Comes closer to this place. */ near?: string | null;
  /** Points at the top and bottom that words cover. */ top?: number; bottom?: number; calm: boolean; label: string;
  onPlace?: (place: string) => void; onMark?: (id: string) => void; onView?: (view: 'front' | 'back') => void;
};
