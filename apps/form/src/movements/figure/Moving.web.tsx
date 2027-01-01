import { Asset } from 'expo-asset';
import React, { useEffect, useRef } from 'react';
import { beatsOf, clearestOf, COLUMNS, loopMs, phaseOf, ROWS } from './loops';
import { SMALL, type MovingProps } from './Moving.contract';
import { sheets } from './sheets';

const spot = (frame: number) => `translate(${-(frame % COLUMNS) / COLUMNS * 100}%, ${-Math.floor(frame / COLUMNS) / ROWS * 100}%)`;

/**
 * A small moving picture. The browser slides a ready-made sheet behind a window, so the page runs no code while it plays, and
 * it stops as soon as it is scrolled away.
 */
export function Moving({ id, size, playing }: MovingProps) {
  const sheet = useRef<HTMLImageElement>(null), at = clearestOf(id);
  useEffect(() => {
    const node = sheet.current;
    if (!playing || !node?.animate) return undefined;
    const duration = loopMs(id), loop = node.animate(
      [...beatsOf(id).map(([frame, offset]) => ({ transform: spot(frame), offset, easing: 'steps(1, end)' })), { transform: spot(0), offset: 1 }],
      { duration, iterations: Infinity });
    // Sets off from the moment the still picture shows.
    loop.currentTime = phaseOf(id, at) * duration;
    loop.pause();
    const sight = new IntersectionObserver(seen => { if (seen[seen.length - 1].isIntersecting) loop.play(); else loop.pause(); });
    sight.observe(node.parentElement!);
    return () => { sight.disconnect(); loop.cancel(); };
  }, [id, playing, at]);
  return <div aria-hidden style={{ width: size, height: size, overflow: 'hidden', pointerEvents: 'none' }}>
    <img ref={sheet} src={Asset.fromModule(sheets[id][size > SMALL ? 1 : 0]).uri} alt="" draggable={false} loading="lazy" decoding="async"
      style={{ display: 'block', width: size * COLUMNS, height: size * ROWS, transform: spot(at) }} />
  </div>;
}
