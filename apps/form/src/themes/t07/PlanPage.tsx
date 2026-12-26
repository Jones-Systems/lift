// The Plan screen's page: a scroll whose strip under the status bar takes the colour of whatever is passing beneath it,
// and the field at the top with the week on its arc.
import { useCallback, useContext, useEffect, useMemo, useRef, useState, createContext, type ReactNode } from 'react';
import { StyleSheet, View, type ScrollView } from 'react-native';
import { InViewScroll } from '../core/inview';
import type { FormApp } from '../core/useFormApp';
import { Flood, useCalm, useShell, useShellLook } from './kit';
import { c, sp, type Hue } from './tokens';
import { WeekArc } from './Week';

/** Radius of every band's shoulders, and so how far each one lies over the one before. */
export const SHOULDER = sp[40];
/** How much of an open band's shoulders goes under the status bar, so its colour fills the screen to the top. */
const TUCK = sp[14];
const FOOT = { x: 0.5, y: 1 } as const;

/** Where a colour starts on the page. `hue` null is white. */
export type Mark = { y: number; hue: Hue | null };
type PlanPage = {
  /** Scrolls so `y` sits right under the status bar. */
  bring: (y: number) => void;
  /** Scrolls only as far as it takes to show the band whose top is `y`. */
  show: (y: number, height: number) => void;
  /** Call as the page is about to get `by` points shorter: eases the scroll back to what will be left. */
  fold: (by: number) => void;
  /** Back to the field. */
  top: () => void;
  setBands: (marks: Mark[]) => void;
};
const Context = createContext<PlanPage>({ bring: () => undefined, show: () => undefined, fold: () => undefined, top: () => undefined, setBands: () => undefined });
export const usePlanPage = () => useContext(Context);

export function PlanScroll({ field, head, children, quiet }: { field: Hue; head: ReactNode; children: ReactNode; quiet?: boolean }) {
  const { top, bottom, offsets, setCovered } = useShell();
  const calm = useCalm();
  const scroll = useRef<ScrollView | null>(null);
  const at = useRef({ y: offsets.plan ?? 0, view: 0, content: 0, head: 0 });
  const bands = useRef<Mark[]>([]);
  const returned = useRef(false);
  /** The colour under the status bar once the page has moved: the field's own, a band's, or white (null). `none` at the very top. */
  const [strip, setStrip] = useState<Hue | null | 'field' | 'none'>('none');

  const look = useCallback(() => {
    const line = at.current.y + top - sp[6];
    const { head: from } = at.current;
    if (!from || line < from - SHOULDER) setStrip(at.current.y > 1 ? 'field' : 'none');
    else setStrip(bands.current.reduce<Mark>((last, next) => (from + next.y <= line ? next : last), { y: 0, hue: null }).hue);
  }, [top]);
  const page = useMemo<PlanPage>(() => ({
    bring: (y) => requestAnimationFrame(() => scroll.current?.scrollTo({ y: Math.max(0, at.current.head + y - top + TUCK), animated: !calm })),
    show: (y, height) => requestAnimationFrame(() => {
      const least = at.current.head + y + height + bottom + sp[24] - at.current.view;
      if (least > at.current.y) scroll.current?.scrollTo({ y: least, animated: !calm });
    }),
    fold: (by) => {
      const { y, view, content } = at.current;
      const most = Math.max(0, content - by - view);
      if (y > most) scroll.current?.scrollTo({ y: most, animated: !calm });
    },
    top: () => scroll.current?.scrollTo({ y: 0, animated: !calm }),
    setBands: (marks) => { bands.current = marks; look(); },
  }), [bottom, calm, look, top]);

  useEffect(() => { setCovered(false); }, [setCovered]);
  const under = strip === 'none' || strip === 'field' ? field : strip;
  useShellLook({ status: under?.on ?? c.ink, blob: field, nav: !quiet });
  return (
    <Context.Provider value={page}>
      <View style={s.fill} onLayout={(e) => { at.current.view = e.nativeEvent.layout.height; }}>
        <InViewScroll innerRef={scroll} style={s.fill}
          onContentSizeChange={(_w, height) => {
            at.current.content = height;
            if (returned.current) return;
            returned.current = true;
            if (offsets.plan) scroll.current?.scrollTo({ y: offsets.plan, animated: false });
          }}
          onScroll={(e) => { at.current.y = e.nativeEvent.contentOffset.y; offsets.plan = at.current.y; look(); }}>
          <View onLayout={(e) => { at.current.head = e.nativeEvent.layout.height; look(); }}>{head}</View>
          {children}
        </InViewScroll>
        {strip === 'none' ? null : <View pointerEvents="none" style={[s.strip, { height: top, backgroundColor: under?.base ?? c.paper }]} />}
      </View>
    </Context.Provider>
  );
}

/**
 * The field: the week high on its arc, then the chosen day. `action` sits across the edge where the white begins. A new
 * colour floods from the finger when it touched the field, else up from the foot, where the change came from.
 */
export function PlanField({ app, tone, touched, onDay, children, action }: { app: FormApp; tone: Hue; touched: boolean; onDay: (day: number) => void; children: ReactNode; action?: ReactNode }) {
  const { top } = useShell();
  return (
    <View>
      <Flood color={tone.base} origin={touched ? undefined : FOOT} style={[s.field, !!action && s.fieldAction, { paddingTop: top + sp[4] }]}>
        <WeekArc state={app.state} selected={app.state.selectedDay} onSelect={onDay} ink={tone.on} ground={tone.base} />
        {children}
      </Flood>
      <View style={s.white}>{action ? <View style={s.action}>{action}</View> : null}</View>
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  strip: { position: 'absolute', top: 0, left: 0, right: 0 },
  field: { paddingBottom: SHOULDER + sp[16] },
  fieldAction: { paddingBottom: SHOULDER + sp[40] },
  white: { marginTop: -SHOULDER, minHeight: SHOULDER, borderTopLeftRadius: SHOULDER, borderTopRightRadius: SHOULDER, backgroundColor: c.paper },
  action: { marginTop: -sp[30], paddingHorizontal: sp[48], paddingBottom: sp[14] },
});
