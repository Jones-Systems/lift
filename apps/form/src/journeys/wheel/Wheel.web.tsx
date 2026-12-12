import React, { useImperativeHandle, useLayoutEffect, useRef } from 'react';
import { displayNumber, indexAt, type WheelProps } from './model';
import { wheel } from './tokens';

export function Wheel({ ref, rows, initial, label, suffix, rowHeight, flank, ink, reduceMotion, onDone }: WheelProps) {
  const viewport = useRef<HTMLDivElement>(null);
  const selected = useRef(rows.indexOf(initial));
  const index = () => viewport.current
    ? indexAt(viewport.current.scrollTop, rowHeight, rows.length) : selected.current;

  useImperativeHandle(ref, () => ({
    read: () => rows[index()],
    focus: () => viewport.current?.focus({ preventScroll: true }),
  }));

  // The browser owns scrolling and snap physics. Only the visible numerals
  // need a depth transform, and scrolling never schedules React state.
  function paint() {
    const node = viewport.current;
    if (!node) return;
    const current = index();
    if (current !== selected.current) {
      selected.current = current;
      node.setAttribute('aria-valuenow', String(rows[current]));
      node.setAttribute('aria-valuetext', `${rows[current]} ${suffix}`);
    }
    const offset = node.scrollTop / rowHeight;
    for (let i = Math.max(0, current - flank - 1); i <= Math.min(rows.length - 1, current + flank + 1); i++) {
      const numeral = node.children[i].firstElementChild as HTMLElement;
      const distance = Math.min(2, Math.abs(i - offset));
      const scale = 1 - distance * (1 - wheel.scale[0]) / 2;
      numeral.style.transform = reduceMotion ? '' : `scale(${scale})`;
    }
  }

  function select(next: number) {
    if (!viewport.current) return;
    viewport.current.scrollTop = Math.max(0, Math.min(rows.length - 1, next)) * rowHeight;
    paint();
  }
  useLayoutEffect(() => { select(selected.current); }, [rowHeight, flank, reduceMotion]);

  return (
    <div ref={viewport} role="spinbutton" aria-label={label} tabIndex={0}
      aria-valuemin={rows[0]} aria-valuemax={rows[rows.length - 1]}
      aria-valuenow={initial} aria-valuetext={`${initial} ${suffix}`}
      onScroll={paint}
      onKeyDown={(event) => {
        const current = index();
        switch (event.key) {
          case 'ArrowUp': case 'ArrowRight': select(current + 1); break;
          case 'ArrowDown': case 'ArrowLeft': select(current - 1); break;
          case 'PageUp': select(current + 10); break;
          case 'PageDown': select(current - 10); break;
          case 'Home': select(0); break;
          case 'End': select(rows.length - 1); break;
          case 'Enter': onDone(); break;
          default: return;
        }
        event.preventDefault();
      }}
      style={{ boxSizing: 'border-box', height: '100%', paddingBlock: flank * rowHeight, overflowY: 'auto',
        overscrollBehaviorY: 'contain', touchAction: 'pan-y pinch-zoom', scrollSnapType: 'y mandatory',
        scrollbarWidth: 'none', userSelect: 'none', outlineOffset: wheel.focusInset,
        maskImage: wheel.mask, WebkitMaskImage: wheel.mask }}>
      {rows.map((value, i) => (
        <div key={value} aria-hidden onClick={() => select(i)}
          style={{ height: rowHeight, scrollSnapAlign: 'center', display: 'flex', justifyContent: 'center',
            alignItems: 'center', cursor: 'pointer', fontFamily: wheel.webFont, color: ink, fontSize: wheel.digit,
            fontWeight: '700', fontVariantNumeric: 'tabular-nums' }}>
          <span>{displayNumber(value)}</span>
        </div>
      ))}
    </div>
  );
}
