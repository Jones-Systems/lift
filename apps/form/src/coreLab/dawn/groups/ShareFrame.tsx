// The page around a choice: a short headline, the choice itself, and a dock that says what its button will do. While someone
// writes, the page above the field keeps their words in sight, whatever a keyboard leaves of it.
import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { tokens as v3 } from '../../../features/shared/editions.tokens';
import type { IconName } from '../../../features/shared/icons';
import { useReduceMotion } from '../../../features/shared/motionProvider';
import type { Theme } from '../../contract';
import { s } from '../../groups/ui';
import { Back, DockEdge, useScrollEdge } from '../../kit';
import { useStudioFontScale } from '../../typeScale';
import { useOutOfSight } from './ChatScroll';
import { Words } from './lettering';
import { ShareDock, type DockWords } from './ShareDock';
import { shareArt as art } from './workout.tokens';

export function useSharePage() {
  const { width, height } = useWindowDimensions();
  const large = useStudioFontScale() > 1.3;
  return { inset: width < 365 || large ? 16 : 24, large, short: height < 640, narrow: width < 365 || large, height };
}

/** Where the words stand on the page: the thing they belong to, and how far down it they reach. */
export type InSight = { post: RefObject<View | null>; said: number;
  /** Goes up each time something about it changed that should be seen, without anyone writing. */
  show?: number };

export function ShareFrame({ theme, back, backLabel, trailing, header, title, children, words, sight, button, text, icon, onPress, off, note, extra, fill = false, bar = false, testID }: {
  theme: Theme; back(): void; backLabel?: string; trailing?: ReactNode;
  /** A landscape from edge to edge. The way back lies over it on its own bit of paper. */
  header?: ReactNode; title?: string; children: ReactNode;
  words?: DockWords; sight?: InSight;
  button: string; text?: string; icon?: IconName; onPress(): void; off?: string; note?: string; extra?: ReactNode;
  /** Lets a scene grow down to the buttons. */
  fill?: boolean;
  /** Puts the title beside the way back, where a small screen has no line to spare for it. */
  bar?: boolean; testID: string;
}) {
  const edge = useScrollEdge(testID);
  const reduced = useReduceMotion();
  const { inset, short } = useSharePage();
  const root = useRef<View>(null);
  const scroll = useRef<ScrollView>(null);
  const window = useRef<View>(null);
  const at = useRef(0);
  const out = useOutOfSight(root);
  const scale = useStudioFontScale();
  const [writing, setWriting] = useState(false);
  const [tall, setTall] = useState<number>(art.roomy);
  const [view, setView] = useState(0);
  const [page, setPage] = useState(0);
  const [past, setPast] = useState(false);
  const [offset, setOffset] = useState(0);
  const tight = writing && tall / Math.max(1, scale * 0.8) < art.tight;
  const written = words?.value;
  const post = sight?.post;
  const said = sight?.said ?? 0;
  const show = sight?.show ?? 0;
  // All of the post if it fits. If not, its words: from who says them down to the line being written.
  useEffect(() => {
    if (!post || !view || (!writing && !written && !show)) return;
    const wait = setTimeout(() => window.current?.measureInWindow((_x, top) => post.current?.measureInWindow((_px, y, _w, height) => {
      const start = y - top + at.current;
      const end = start + height + art.sight - view;
      const now = at.current;
      const to = height + art.sight * 2 <= view ? Math.max(end, Math.min(now, start - art.sight)) : Math.max(start - art.sight, start + said + art.sight - view);
      if (Math.abs(to - now) > 1) scroll.current?.scrollTo({ y: Math.max(0, to), animated: !reduced });
    })), art.settle);
    return () => clearTimeout(wait);
  }, [writing, written, said, show, view, page, post, reduced]);
  const nav = (
    <View style={[styles.bar, { paddingHorizontal: inset }, !!header && styles.over, !!header && past && { backgroundColor: theme.paper }]} pointerEvents={header && !past ? 'box-none' : 'auto'}>
      <View style={!!header && [styles.paper, { backgroundColor: theme.paper }]}><Back theme={theme} label={bar ? 'Back' : backLabel} onPress={back} /></View>
      {bar && !!title && <Words theme={theme} role="title" style={[styles.headline, styles.barTitle]}>{title}</Words>}
      {trailing && <View style={[styles.trailing, !!header && { backgroundColor: theme.paper }]}>{trailing}</View>}
    </View>
  );
  return (
    <View ref={root} collapsable={false} style={[s.fill, { paddingTop: out.top, paddingBottom: out.bottom }]} testID={testID}
      onLayout={({ nativeEvent: { layout } }) => { if (Platform.OS === 'ios') root.current?.measureInWindow((_x, y) => setOffset(y - layout.y)); }}>
      <KeyboardAvoidingView style={s.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={offset}>
        <View style={s.fill} onLayout={event => { if (event.nativeEvent.layout.height) setTall(event.nativeEvent.layout.height); }}>
          {!tight && nav}
          <View ref={window} collapsable={false} style={s.fill} onLayout={event => setView(event.nativeEvent.layout.height)}>
            <ScrollView ref={scroll} key={testID} style={s.fill} contentContainerStyle={fill && styles.fill} keyboardShouldPersistTaps="handled" {...edge.scrollProps}
              onContentSizeChange={(w, h) => { setPage(h); edge.scrollProps.onContentSizeChange(w, h); }}
              onScroll={event => { at.current = event.nativeEvent.contentOffset.y; setPast(at.current > art.past); edge.scrollProps.onScroll(event); }}>
              {header}
              <View style={[styles.page, { paddingHorizontal: inset }, short && styles.short, fill && styles.filled]}>
                {!bar && !!title && <Words theme={theme} role="title" style={[styles.headline, short && styles.barTitle]}>{title}</Words>}
                {children}
              </View>
            </ScrollView>
          </View>
          <View>
            <DockEdge theme={theme} beneath={edge.beneath} />
            <View style={{ paddingHorizontal: inset }}>
              <ShareDock theme={theme} button={button} text={text} icon={icon} onPress={onPress} off={off} note={note} extra={extra} compact={tight} testID={testID}
                words={words && { ...words, focus: on => { setWriting(on); words.focus(on); } }} />
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { gap: art.block, paddingBottom: art.block },
  short: { gap: art.gap },
  fill: { flexGrow: 1 },
  filled: { flexGrow: 1, paddingBottom: 0 },
  bar: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: art.gap },
  over: { position: 'absolute', left: 0, right: 0, top: 0, paddingTop: v3.space.s4, zIndex: 1 },
  // Pulled out by its own padding, so the arrow keeps the page's margin.
  paper: { borderRadius: v3.radius.r24, paddingHorizontal: v3.space.s8, marginLeft: -v3.space.s8 },
  trailing: { marginLeft: 'auto', borderRadius: v3.radius.r24, paddingHorizontal: v3.space.s12 },
  barTitle: { fontSize: art.barTitle, lineHeight: art.barTitleLead, flexShrink: 1 },
  headline: { fontSize: art.headline, lineHeight: art.headlineLead, letterSpacing: art.headlineTrack },
});
