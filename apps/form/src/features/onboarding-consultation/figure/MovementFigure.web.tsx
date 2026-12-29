// A person showing one movement, drawn straight onto whatever colour the screen has.
import { Asset } from 'expo-asset';
import { createElement, useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { hasFigure } from './catalog';
import { figureEngine, type Handle, type Options } from './engine';
import type { MovementFigureProps } from './props';

// Metro ships the mesh as a file and knows where it put it, also when the site lives in a subfolder.
const FIGURE = Asset.fromModule(require('../../../../assets/figure/figure.bin')).uri;
/** A finger that moved further than this turned the person; it did not tap. */
const TAP = 6;

export function MovementFigure({ move, height, bodyweight = false, look = 'a', tone = 'light', playing, onTap, reduceMotion = false, accessibilityLabel, testID, onUnavailable }: MovementFigureProps) {
  const canvas = useRef<HTMLCanvasElement | null>(null), handle = useRef<Handle | null>(null), tell = useRef(onUnavailable); tell.current = onUnavailable;
  const [state, setState] = useState<'loading' | 'live' | 'none'>('loading'), [paused, setPaused] = useState(false), from = useRef<[number, number] | null>(null);
  const options: Options = { move, bodyweight, look, tone, playing: playing ?? !paused, still: reduceMotion }, latest = useRef(options); latest.current = options;
  const known = hasFigure(move);
  useEffect(() => {
    if (!known) { tell.current?.(); return undefined; }
    let gone = false; const fail = () => { if (!gone) { setState('none'); tell.current?.(); } };
    figureEngine(FIGURE).then((engine) => { if (gone || !canvas.current) return; handle.current = engine.add(canvas.current, latest.current, () => { if (!gone) setState('live'); }, fail); }).catch(fail);
    return () => { gone = true; handle.current?.remove(); handle.current = null; };
  }, [known]);
  useEffect(() => { handle.current?.update(latest.current); }, [move, bodyweight, look, tone, options.playing, reduceMotion]);
  if (!known || state === 'none') return null;
  const tap = () => { if (reduceMotion) return; if (playing === undefined) setPaused((p) => !p); onTap?.(); };
  // The same with a keyboard: arrows turn the person, space pauses.
  const keys = { onKeyDown: (e: { key: string; preventDefault: () => void }) => { const by = e.key === 'ArrowLeft' ? 0.35 : e.key === 'ArrowRight' ? -0.35 : 0; if (by) handle.current?.turn(by); else if (e.key === ' ' || e.key === 'Enter') tap(); else return; e.preventDefault(); } };
  return (
    <View {...keys} testID={testID} tabIndex={0} accessible accessibilityRole="image" accessibilityLabel={accessibilityLabel} style={{ height, width: '100%' }}>
      {createElement('canvas', {
        ref: canvas, 'aria-hidden': true, style: { width: '100%', height: '100%', display: 'block', touchAction: 'pan-y', cursor: 'grab', userSelect: 'none', WebkitTapHighlightColor: 'transparent' },
        onPointerDown: (e: { clientX: number; clientY: number }) => { from.current = [e.clientX, e.clientY]; },
        onPointerUp: (e: { clientX: number; clientY: number }) => { const p = from.current; from.current = null; if (p && Math.hypot(e.clientX - p[0], e.clientY - p[1]) < TAP) tap(); },
      })}
    </View>
  );
}
