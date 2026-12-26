// Temporary workbench for drawing the scene; removed before delivery. Every setting is a query parameter.
import { useEffect, useState } from 'react';
import { View, useWindowDimensions } from 'react-native';
import { useReduceMotion } from '../shared/motionProvider';
import { PlaceFigure } from './figure/PlaceFigure';
import { paletteAt } from './paletteTokens';
import { Gear, GearIcon } from './scene/Gear';
import { Landscape } from './scene/Landscape';
import { Rooms } from './scene/Rooms';
import { Stage } from './scene/stage';

export function Lab() {
  const { width, height } = useWindowDimensions();
  const calm = useReduceMotion();
  const read = (extra = '') => new URLSearchParams(`${window.location.search}&${extra}`);
  const [q, setQ] = useState(read);
  useEffect(() => {
    const then = q.get('then');
    if (!then) return undefined;
    // `then=place:home;gear:chair,bands` is applied after `after` ms (default 1500).
    const id = setTimeout(() => {
      const next = new URLSearchParams(window.location.search);
      next.delete('then');
      for (const part of then.split(';')) { const [k, v] = part.split(':'); next.set(k, v ?? ''); }
      setQ(next);
    }, Number(q.get('after') ?? 1500));
    return () => clearTimeout(id);
  }, [q]);
  const list = (k: string) => (q.get(k) ?? '').split(',').filter(Boolean) as never[];
  const num = (k: string, d: number) => Number(q.get(k) ?? d);
  const p = paletteAt(num('hour', 10.6), q.get('look') === 'clear' ? 'clear' : 'soft');
  const clip = q.get('clip');
  return (
    <View style={{ flex: 1, overflow: 'hidden' }}>
      <Stage palette={p} width={width} height={height} calm={calm}
        shot={{ x: num('x', 195), zoom: num('zoom', 1), roomZoom: num('roomzoom', 1), horizon: num('horizon', height * 0.45), floor: num('floor', height * 0.62) }}>
        <Landscape goals={list('goals')} trail={(q.get('trail') || null) as never} moment={num('moment', 4)} rain={q.get('rain') === '1'} />
        <Rooms place={(q.get('place') || null) as never} />
        <Gear place={(q.get('place') || null) as never} gear={list('gear')} areas={list('areas')} mat={q.get('mat') === '1'} />
        {q.get('icons') ? <View style={{ position: 'absolute', bottom: 20, left: 10, flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {['chair', 'bands', 'dumbbells', 'kettlebell', 'bench', 'barbell', 'machines'].map((id) => <GearIcon key={id} id={id as never} size={num('icons', 64)} ghost={q.get('ghost') === '1'} />)}
        </View> : null}
        {clip ? <View style={{ position: 'absolute', left: num('fx', 60), top: num('fy', 260) }}>
          <PlaceFigure clip={clip as never} prop={(q.get('prop') || 'none') as never} support={(q.get('support') || 'none') as never} size={num('size', 200)}
            playing={q.get('playing') !== '0'} glow={list('areas')} />
        </View> : null}
      </Stage>
    </View>
  );
}
