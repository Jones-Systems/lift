// Lines that are shown whole or not at all. Where the panel ends in the middle of one, that one waits under a plain strip until it is
// scrolled to, with a small arrow that says there is more.
import { createContext, useContext, useEffect, useRef, useState, type RefObject } from 'react';
import { View, type ViewProps } from 'react-native';
import { space } from '../../whole/look';
import { k } from './tokens';

type How = { lead: boolean; step: number };
type Rows = { add: (row: View, how: How) => void; drop: (row: View) => void };
export const WholeContext = createContext<Rows | null>(null);
/** `step` is the height of one line of a long text, which ends on a whole line. A `lead` is a heading: it waits too when nothing under it can be shown whole. */
export function Whole({ lead = false, step = 0, ...props }: ViewProps & { lead?: boolean; step?: number }) {
  const row = useRef<View>(null), rows = useContext(WholeContext);
  useEffect(() => { const one = row.current; if (!one || !rows) return undefined; rows.add(one, { lead, step }); return () => rows.drop(one); }, [rows, lead, step]);
  return <View ref={row} {...props} />;
}
/** How much of the bottom of the scrolling part is covered, and what tells it to look again. */
export function useWhole(frame: RefObject<View | null>) {
  const [list] = useState(() => new Map<View, How>()), [cover, setCover] = useState(0), timer = useRef<ReturnType<typeof setTimeout> | null>(null), turn = useRef(0), last = useRef(-1);
  const look = () => {
    const mine = ++turn.current; frame.current?.measureInWindow((_x, top, _w, high) => {
      const end = top + high; const leads: { y: number; low: number }[] = []; let from = end, left = list.size; if (!left || high < 1) { setCover(0); return; }
      for (const [row, { lead, step }] of list) row.measureInWindow((_rx, y, _rw, h) => {
        if (h && lead && y >= top) leads.push({ y, low: y + h }); if (h && y < end - 1 && y + h > end + 2) from = Math.min(from, step && h > step * 2.5 ? y + Math.max(0, Math.floor((end - y) / step)) * step : y); left -= 1; if (left || mine !== turn.current) return;
        for (const one of leads.sort((a, b) => b.y - a.y)) if (one.y < from && from - one.low <= space.s24) from = one.y;
        const n = Math.max(0, Math.min(Math.ceil(end - from), high)); setCover(n);
        // Measured while the panel still moves, the answer is a little off. It looks again until two answers agree.
        if (Math.abs(n - last.current) > 0) { last.current = n; settle(); }
      });
    });
  };
  const [rows] = useState<Rows>(() => ({ add: (row, how) => { list.set(row, how); settle(); }, drop: (row) => { list.delete(row); } })), latest = useRef(look); latest.current = look;
  function settle() { if (timer.current) clearTimeout(timer.current); timer.current = setTimeout(() => latest.current(), k.rests); }
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  return { rows, cover, settle, moved: () => { setCover(0); settle(); } };
}
