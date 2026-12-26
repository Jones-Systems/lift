// The two marks every picture is made of: a cut shape and a thick cord. In clear light both get a bold even outline.
import { createContext, useContext, useId, useMemo, type ReactNode } from 'react';
import { ClipPath, Defs, G, Path } from 'react-native-svg';
import { useLook } from '../look';

type Pen = Readonly<{ outline: string; line: number }>;
const PenContext = createContext<Pen>({ outline: 'none', line: 0 });

/** Keeps outlines about as bold on a small tile picture as on a giant one. `unit` is points per drawing unit. */
export function PenProvider({ unit, children }: { unit: number; children: ReactNode }) {
  const { c } = useLook();
  const line = c.outlineWidth ? (c.outlineWidth / 5) * (1.7 / unit + 2.8) : 0;
  const pen = useMemo(() => ({ outline: c.outline, line }), [c.outline, line]);
  return <PenContext.Provider value={pen}>{children}</PenContext.Provider>;
}

/** A flat shape. Children are its shading and pattern: they are cut off at its edge, and the outline goes on top. */
export function Cut({ d, fill, children, bare }: { d: string; fill: string; children?: ReactNode; bare?: boolean }) {
  const pen = useContext(PenContext);
  const id = `cut${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <>
      <Path d={d} fill={fill} />
      {children ? <Defs><ClipPath id={id}><Path d={d} /></ClipPath></Defs> : null}
      {children ? <G clipPath={`url(#${id})`}>{children}</G> : null}
      {pen.line && !bare ? <Path d={d} fill="none" stroke={pen.outline} strokeWidth={pen.line} strokeLinejoin="round" /> : null}
    </>
  );
}

/** A thick cord: strings, handles, bars. */
export function Cord({ d, color, thick, butt }: { d: string; color: string; thick: number; butt?: boolean }) {
  const pen = useContext(PenContext);
  return (
    <>
      {pen.line ? <Path d={d} fill="none" stroke={pen.outline} strokeWidth={thick + pen.line} strokeLinecap="round" strokeLinejoin="round" /> : null}
      <Path d={d} fill="none" stroke={color} strokeWidth={pen.line ? thick - pen.line : thick} strokeLinecap={butt ? 'butt' : 'round'} strokeLinejoin="round" />
    </>
  );
}

/** A mark inside a shape: light, shade or pattern. Never outlined. */
export function Mark({ d, color, thick }: { d: string; color: string; thick?: number }) {
  return thick ? <Path d={d} fill="none" stroke={color} strokeWidth={thick} strokeLinecap="round" strokeLinejoin="round" /> : <Path d={d} fill={color} />;
}

/** Places a small picture inside a larger one, keeping its outline as bold as its neighbours'. */
export function At({ x = 0, y = 0, s = 1, turn = 0, children }: { x?: number; y?: number; s?: number; turn?: number; children: ReactNode }) {
  const pen = useContext(PenContext);
  const inner = useMemo(() => ({ ...pen, line: pen.line / s }), [pen, s]);
  return <PenContext.Provider value={inner}><G transform={`translate(${x} ${y}) rotate(${turn}) scale(${s})`}>{children}</G></PenContext.Provider>;
}
