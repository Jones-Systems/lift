import { Asset } from 'expo-asset';
import anatomy from '../../../../assets/figure/anatomy.json';
import header from '../../../../assets/figure/figure.json';
import { createBody, type AnatomyHeader, type Body } from '../../../features/shared/figure3d/body';
import { readFigure, type Figure, type FigureHeader } from './asset';

export type Loaded = { figure: Figure; body: Body };
let request: Promise<Loaded> | null = null;

/** Fetches the 2 MB body once, the first time a page shows a person. A failed fetch may be tried again. */
export function loadBody(): Promise<Loaded> {
  request ??= (async () => {
    const { uri } = Asset.fromModule(require('../../../../assets/figure/figure.bin'));
    const answer = await fetch(uri);
    if (!answer.ok) throw new Error('The figure did not load');
    return { figure: readFigure(header as unknown as FigureHeader, await answer.arrayBuffer()), body: createBody(anatomy as unknown as AnatomyHeader) };
  })();
  request.catch(() => { request = null; });
  return request;
}
