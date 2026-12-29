// One 3D person on a page, on web. Several can stand on one screen; engine.ts draws them all.
import { Asset } from 'expo-asset';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { studio, type Host, type Studio } from './engine';
import type { PersonProps } from './props';

const FIGURE = Asset.fromModule(require('../../../../../assets/figure/figure.bin')).uri;
const FILL = { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block' } as const;

export function Person({ scene, camera, look, label, guide = 'none', line = '#0b6957', marks = true, play = 0, still, stops, onStop, onPoints, onStopped, onMissing, style, testID }: PersonProps) {
  const canvas = useRef<HTMLCanvasElement | null>(null), host = useRef<Host | null>(null), shop = useRef<Studio | null>(null), [ready, setReady] = useState(false), [none, setNone] = useState(false);
  const calls = useRef({ onStop, onPoints, onStopped, onMissing }); calls.current = { onStop, onPoints, onStopped, onMissing };
  const key = JSON.stringify(scene), latest = useRef({ scene, camera, look, guide, line, marks, still, key }); latest.current = { scene, camera, look, guide, line, marks, still, key };
  const turnable = !!stops, played = useRef(0);
  useEffect(() => {
    let gone = false, end: (() => void) | undefined, watch: ResizeObserver | undefined; const el = canvas.current;
    studio(FIGURE).then((s) => {
      if (gone || !el) return; const p = latest.current, c = p.camera; shop.current = s;
      const h: Host = host.current = { canvas: el, scene: p.scene, key: p.key, look: p.look, camera: c, guide: p.guide, line: p.line, calm: p.still, marks: p.marks, onPoints: (q) => calls.current.onPoints?.(q), onStopped: () => calls.current.onStopped?.(), row: null, from: null, blend: 1, t: 0, reps: 0, cam: { yaw: c.yaw, pitch: c.pitch ?? 0.03, y: c.y, tall: c.tall, x: c.x ?? 0 }, last: 0, dirty: true, dragging: false, told: '' };
      s.add(h); if (stops) end = s.drag(h, stops, (i) => calls.current.onStop?.(i)); watch = new ResizeObserver(() => s.wake(h)); watch.observe(el); setReady(true);
    }).catch(() => { if (!gone) { setNone(true); calls.current.onMissing?.(); } });
    return () => { gone = true; end?.(); watch?.disconnect(); if (host.current) shop.current?.remove(host.current); host.current = null; };
  // The person is made once; everything else reaches it below.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turnable]);
  const cameraKey = JSON.stringify(camera);
  useEffect(() => {
    const h = host.current, s = shop.current, p = latest.current; if (!h || !s) return;
    h.look = p.look; h.guide = p.guide; h.line = p.line; h.marks = p.marks; h.calm = p.still; h.camera = p.camera; s.change(h, p.scene, p.key); s.wake(h);
  }, [ready, key, cameraKey, look, guide, line, marks, still]);
  useEffect(() => { const h = host.current; if (ready && h && play > played.current) shop.current?.play(h); played.current = play; }, [ready, play, key]);
  return (
    <View testID={testID} accessible accessibilityRole="image" accessibilityLabel={label} style={[s.box, style]}>
      {none ? null : <canvas ref={canvas} aria-hidden style={{ ...FILL, opacity: ready ? 1 : 0, transition: still ? 'none' : 'opacity 240ms' }} />}
    </View>
  );
}
const s = StyleSheet.create({ box: { overflow: 'hidden' } });
