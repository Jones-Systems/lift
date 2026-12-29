import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Image, StyleSheet, View } from 'react-native';
import type { SurfaceContext } from '../../journeys/athlete/render/playback';
import { pngUri } from '../../journeys/athlete/render/png';
import { camera } from '../../journeys/athlete/render/space';
import { still } from '../../journeys/athlete/render/still';
import { Surface } from '../../journeys/athlete/render/Surface';
import { useSkin } from '../theme';
import { clipFor, effortOf, momentOf, stillPhase, turnLimits } from './clips';
import { figureFor, rgb } from './figure';
import { createStage } from './gl';
import type { MoverProps } from './mover.contract';

const posters = new Map<string, string>();

/**
 * The moving person on a phone build. The large figure gets its own GL view. Small ones show the still
 * picture, because a screen full of GL views is too heavy on older phones.
 */
export function Mover(props: MoverProps) {
  const { item, phase, hero, label } = props;
  const skin = useSkin();
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [failed, fail] = useState(false);
  const resting = phase === undefined ? stillPhase[item.id] ?? 0.35 : momentOf(item.id, phase);
  const live = hero && !failed && size.w > 0;
  const poster = useMemo(() => {
    if (live) return null;
    const key = [skin.name, item.id, resting].join('/');
    const known = posters.get(key);
    if (known) return known;
    const clip = clipFor(item.id);
    const figure = figureFor(item, skin);
    const uri = pngUri(still({ ...figure.mesh, data: figure.data }, clip.pose(resting), camera(clip, 1), 300, 300), 300, 300);
    posters.set(key, uri);
    return uri;
  }, [live, item, skin, resting]);
  return <View accessible accessibilityRole="image" accessibilityLabel={label} pointerEvents="none" style={StyleSheet.absoluteFill}
    onLayout={({ nativeEvent: { layout } }) => setSize({ w: layout.width, h: layout.height })}>
    {live ? <Live key={`${size.w}x${size.h}`} {...props} resting={resting} w={size.w} h={size.h} fail={() => fail(true)} />
      : poster && <Image accessible={false} source={{ uri: poster }} resizeMode="contain" style={StyleSheet.absoluteFill} />}
  </View>;
}

function Live({ item, playing, turn, warm = 0, beat, resting, w, h, fail }: MoverProps & { resting: number; w: number; h: number; fail(): void }) {
  const skin = useSkin();
  const [context, ready] = useState<SurfaceContext | null>(null);
  const [visible, setVisible] = useState(true);
  const [awake, setAwake] = useState(AppState.currentState !== 'background');
  const clock = useRef({ phase: resting, warm });
  const broken = useRef(fail);
  broken.current = fail;
  useEffect(() => {
    const listener = AppState.addEventListener('change', state => setAwake(state === 'active'));
    return () => listener.remove();
  }, []);
  const stage = useMemo(() => {
    if (!context) return null;
    try { return createStage(context.gl); } catch { return null; }
  }, [context]);
  useEffect(() => { if (context && !stage) broken.current(); }, [context, stage]);
  useEffect(() => {
    if (!stage || !context || !visible || !awake) return;
    const clip = clipFor(item.id);
    const figure = figureFor(item, skin);
    const heat = rgb(skin.heat);
    if (turn) turn.limits = turnLimits[item.id];
    let request = 0, last = 0;
    if (!playing) clock.current.phase = resting;
    const draw = (now?: number) => {
      request = 0;
      const c = clock.current;
      if (now !== undefined && playing) { c.phase = (c.phase + (last ? Math.min(80, now - last) : 0) / clip.durationMs) % 1; last = now; }
      const warming = Math.abs(warm - c.warm) > 0.01;
      c.warm = warming ? c.warm + (warm - c.warm) * 0.16 : warm;
      try {
        stage.draw(figure, clip.pose(c.phase), camera(clip, w / h, turn?.value ?? 0), context.gl.drawingBufferWidth, context.gl.drawingBufferHeight, c.warm, heat);
        context.present();
      } catch { broken.current(); return; }
      beat?.setValue(effortOf(item.id, c.phase));
      if (playing || warming) request = requestAnimationFrame(draw);
    };
    const turned = () => { if (!request) request = requestAnimationFrame(draw); };
    turn?.watch.add(turned);
    draw();
    return () => { turn?.watch.delete(turned); cancelAnimationFrame(request); };
  }, [stage, context, visible, awake, item, skin, playing, warm, resting, turn, beat, w, h]);
  const lost = useCallback(() => broken.current(), []);
  return <Surface ready={ready} fail={lost} visible={setVisible} w={w} h={h} />;
}
