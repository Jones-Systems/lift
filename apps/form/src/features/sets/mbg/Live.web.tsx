// The app's own 3D person, in calm clothes. It uses the same engine as Open Mat 3D, one body for the whole page, and only
// changes what the person wears, the colour of the room and the size of the head.
import { Asset } from 'expo-asset';
import { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import figureHeader from '../../../../assets/figure/figure.json';
import { readFigure, type FigureHeader } from '../../../variants/d/body/asset';
import { BodyEngine, type Host, type StageOptions } from '../../../variants/d/body/engine';
import type { Look } from '../../../variants/d/body/looks';
import { moveInfo } from '../../../variants/d/moves';
import type { LiveProps } from './Live';
import { HEAD, lookFor } from './tokens';

const FIGURE = Asset.fromModule(require('../../../../assets/figure/figure.bin')).uri;
type Inside = { from: Look; to: Look; renderer: { gl: WebGL2RenderingContext } };
let made: Promise<BodyEngine> | null = null;
function person(): Promise<BodyEngine> {
  made ??= (async () => {
    if (!document.createElement('canvas').getContext('webgl2')) throw new Error('This browser cannot draw 3D');
    const res = await fetch(FIGURE); if (!res.ok) throw new Error('The figure did not download');
    const body = new BodyEngine(readFigure(figureHeader as unknown as FigureHeader, await res.arrayBuffer())), { gl } = (body as unknown as Inside).renderer, source = gl.shaderSource.bind(gl);
    // Shaders are written when they are first needed, which is after this.
    gl.shaderSource = (shader, text) => source(shader, text.replaceAll(HEAD.drawn, HEAD.natural));
    return body;
  })();
  made.catch(() => { made = null; });
  return made;
}

export function Live({ move, skin, playing, calm, top, bottom, onLive }: LiveProps) {
  const box = useRef<View | null>(null), host = useRef<Host | null>(null), body = useRef<BodyEngine | null>(null);
  const options: StageOptions = { move, world: 'aqua', mode: playing ? 'play' : 'still', at: playing ? null : moveInfo(move).stills[1], speed: 0.6, show: 'flat', marks: false, top, bottom, sun: null, scene: false, calm };
  const latest = useRef(options); latest.current = options;
  const tell = useRef(onLive); tell.current = onLive;
  useEffect(() => {
    let gone = false;
    person().then((b) => {
      if (gone || !box.current) return;
      const look = lookFor(skin); Object.assign(b as unknown as Inside, { from: look, to: look }); body.current = b;
      host.current = { el: box.current as unknown as HTMLElement, options: latest.current, camera: null, goal: null, picture: null, onLive: () => { if (!gone) tell.current(true); } };
      b.attach(host.current);
    }).catch(() => { if (!gone) tell.current(false); });
    return () => { gone = true; if (host.current) body.current?.detach(host.current); host.current = null; };
  }, [skin]);
  useEffect(() => { if (host.current) body.current?.update(host.current, latest.current); }, [move, playing, calm, top, bottom]);
  return <View ref={box} style={StyleSheet.absoluteFill} />;
}
