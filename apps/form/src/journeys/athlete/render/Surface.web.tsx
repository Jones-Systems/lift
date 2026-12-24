import React, { useLayoutEffect, useRef } from 'react';
import type { SurfaceProps } from './playback';

export function Surface({ ready, fail, visible, w, h }: SurfaceProps) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const lost = () => fail();
    canvas.addEventListener('webglcontextlost', lost);
    const observer = typeof IntersectionObserver === 'undefined' ? null
      : new IntersectionObserver(entries => visible(entries[0].isIntersecting));
    observer?.observe(canvas);
    try {
      const gl = canvas.getContext('webgl', {
        alpha: true, premultipliedAlpha: true, antialias: true, depth: true, powerPreference: 'low-power',
      });
      if (gl) ready({ gl, present: () => {} });
      else fail();
    } catch {
      fail();
    }
    return () => {
      canvas.removeEventListener('webglcontextlost', lost);
      observer?.disconnect();
    };
  }, [ready, fail, visible]);
  const density = Math.min(2.5, window.devicePixelRatio || 1);
  return <canvas ref={ref} aria-hidden width={Math.round(w*density)} height={Math.round(h*density)}
    style={{ display: 'block', width: '100%', height: '100%' }} />;
}
