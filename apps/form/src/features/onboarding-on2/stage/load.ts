// Loads the figure once and works out each movement once, however many screens show it.
import { Asset } from 'expo-asset';
import header from '../../../../assets/figure/anatomy.json';
import index from '../../../../assets/figure/figure.json';
import mesh from '../../../../assets/figure/figure.bin';
import { createBody, type AnatomyHeader, type Body } from '../../shared/figure3d/body';
import type { Track } from '../../shared/figure3d/track';
import { MOVES, type MoveId } from '../moves';
import { compileMove } from '../moves/hands';
import { readFigure, type Figure, type FigureHeader } from './asset';

/** The credit that must stand wherever the figure is shown. */
export const CREDIT = { anatomy: header.attribution, changes: header.modified, body: header.body } as const;
let body: Body | null = null, figure: Promise<Figure> | null = null;
const tracks = new Map<MoveId, Track>();
export const theBody = (): Body => (body ??= createBody(header as unknown as AnatomyHeader));
export function trackOf(id: MoveId): Track { let t = tracks.get(id); if (!t) { t = compileMove(theBody(), MOVES[id]); tracks.set(id, t); } return t; }
export const isReady = (id: MoveId): boolean => tracks.has(id);
export function loadFigure(): Promise<Figure> {
  figure ??= fetch(Asset.fromModule(mesh).uri).then((r) => { if (!r.ok) throw new Error('The figure could not be loaded'); return r.arrayBuffer(); }).then((bin) => readFigure(index as unknown as FigureHeader, bin));
  figure.catch(() => { figure = null; });
  return figure;
}
