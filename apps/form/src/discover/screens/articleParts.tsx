import React, { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Pressable, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import type { ArticleSection } from '../contract';
import { useHost } from '../nav';
import { Changed, useChange } from '../paper/Changed';
import { Round, TextLink } from '../paper/controls';
import { Icon } from '../paper/Icon';
import { fold, glide, native, Tap, Tick, useUnfold } from '../paper/motion';
import { useCalm, useSkin, Words } from '../theme';
import { letters, r, reading } from './article.tokens';
import { k, listMark } from './learn.tokens';
import { Prose, Segments, Title } from './learnParts';

/** Things to write down or ask. Ticks are kept, by the words themselves, so a changed question comes back unticked. */
export function Checklist({ slug, items, lit }: { slug: string; items: string[]; /** The one being read aloud. */ lit?: number }) {
  const { reading: kept, read } = useHost();
  const skin = useSkin();
  const ticks = kept[slug]?.ticks ?? [];
  const done = items.filter(i => ticks.includes(i)).length;
  return <View style={[r.list, { backgroundColor: skin.surface }]}>
    <View style={r.listHead}>
      <Words as="label" live>{done === items.length ? 'All ticked' : done ? `${done} of ${items.length} ticked` : 'Tick these as you go'}</Words>
      {done > 0 && <Words as="small" soft>Saved with this article</Words>}
    </View>
    {items.map((item, i) => <Check key={item} label={item} on={ticks.includes(item)} index={i} lit={lit === i}
      press={() => read(slug, { ticks: ticks.includes(item) ? ticks.filter(t => t !== item) : [...ticks, item] })} />)}
  </View>;
}
function Check({ label, on, press, index, lit }: { label: string; on: boolean; press(): void; index: number; lit: boolean }) {
  const skin = useSkin();
  return <Tap role="checkbox" label={label} state={{ checked: on }} lift={0.3} testID={'tick-' + index} onPress={press}>
    <View style={r.tick}>
      <View style={[r.box, { borderColor: on ? skin.action : skin.idle }]}>
        {on && <View style={[r.boxFill, { backgroundColor: skin.action }]} />}
        <Tick color={skin.onAction} size={22} on={on} />
      </View>
      <View style={k.shrink}><Prose lit={lit}>{label}</Prose></View>
    </View>
  </Tap>;
}

const sizeNames = ['Regular', 'Larger', 'Largest'] as const;
/** Smaller and larger, right beside the words they change; each is the other's undo. It is the one text setting for the whole app. */
export function TextSize({ said }: { /** Tells the control beside it what the size is now. */ said?(text: string): void }) {
  const { prefs, setPrefs } = useHost();
  const skin = useSkin();
  const size = prefs.textSize;
  const set = (next: 0 | 1 | 2) => { setPrefs({ textSize: next }); said?.(sizeNames[next] + ' text'); };
  const key = (way: -1 | 1) => {
    const next = size + way, off = next < 0 || next > 2;
    return <Tap label={way < 0 ? 'Smaller text' : 'Larger text'} disabled={off} onPress={() => set(next as 0 | 1 | 2)} testID={way < 0 ? 'text-smaller' : 'text-larger'}>
      <View style={r.sizerKey}>
        <Words as="label" color={skin.ink} style={way < 0 ? letters.down : letters.up}>A</Words>
        <Icon name={way < 0 ? 'minus' : 'plus'} color={skin.ink} size={12} weight={3} />
      </View>
    </Tap>;
  };
  return <View style={r.sizer} accessibilityLabel={`Text size: ${sizeNames[size]}`}>{key(-1)}{key(1)}</View>;
}

/** The way around the page. One light follows the section being read, and each finished section gets its tick. */
export function Contents({ sections, read, now, go }: { sections: ArticleSection[]; read: number; now: number; go(i: number): void }) {
  const skin = useSkin();
  const calm = useCalm();
  const [spots, setSpots] = useState<Record<number, { y: number; h: number }>>({});
  const spot = spots[now];
  const at = useRef({ y: new Animated.Value(0), h: new Animated.Value(0) }).current;
  const placed = useRef(false);
  useEffect(() => {
    if (!spot) return;
    if (calm || !placed.current) { placed.current = true; at.y.setValue(spot.y); at.h.setValue(spot.h); return; }
    const go2 = (v: Animated.Value, toValue: number) => Animated.timing(v, { toValue, duration: 420, easing: glide, useNativeDriver: false, isInteraction: false });
    const move = Animated.parallel([go2(at.y, spot.y), go2(at.h, spot.h)]);
    move.start();
    return () => move.stop();
  }, [spot?.y, spot?.h, calm, at]);
  return <View>
    {spot && <Animated.View pointerEvents="none" style={[r.entryLight, { backgroundColor: skin.sun, height: at.h, transform: [{ translateY: at.y }] }]} />}
    {sections.map((s, i) => <View key={s.heading} onLayout={({ nativeEvent: { layout } }) => setSpots(was => ({ ...was, [i]: { y: layout.y, h: layout.height } }))}>
      <Tap role="link" label={`${s.heading}${i < read ? ', read' : ''}`} state={{ selected: i === now }} lift={0.3} onPress={() => go(i)} testID={'section-' + i}>
        <View style={r.entry}>
          <Words as="label" color={i === now ? skin.ink : skin.soft} style={k.shrink}>{s.heading}</Words>
          <View style={r.entryTick}><Tick color={i === now ? skin.ink : skin.action} size={20} on={i < read} /></View>
        </View>
      </Tap>
    </View>)}
  </View>;
}

/** The strip at the top of the page: back, where you are, listen and text size, with a quiet line for each section underneath. */
export function Strip({ top = 0, lifted, back, count, now, progress, listening, listen, open, toggle, contents, site }: {
  top?: number; /** The page has moved under it. */ lifted: boolean; back?(): void; count: number; now: number; progress: Animated.Value;
  listening: boolean; listen(): void; open: boolean; toggle(open: boolean): void; contents: ReactNode; site?: boolean;
}) {
  const skin = useSkin();
  const [shown, show] = useState(open);
  useEffect(() => { if (open) show(true); }, [open]);
  const value = useUnfold(open, () => show(false));
  const clear = 'transparent';
  // For a moment after the size changes, its name stands where the place in the article was.
  const [note, setNote] = useState<string | null>(null);
  useEffect(() => { if (!note) return; const timer = setTimeout(() => setNote(null), 2200); return () => clearTimeout(timer); }, [note]);
  return <View pointerEvents="box-none" style={[r.over, site ? r.siteStayTop : k.fill]}>
    {open && !site && <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={() => toggle(false)} style={[k.fill, { backgroundColor: skin.veil }]} />}
    <View pointerEvents="box-none">
      {shown && <Animated.View style={[r.panel, site && r.sitePanel, { top: top + reading.strip + 4, backgroundColor: skin.surface, shadowColor: skin.shade }, fold(value, 'top')]}>{contents}</Animated.View>}
      <View style={[{ paddingTop: top, backgroundColor: lifted || open ? skin.page : clear }, lifted && [r.stripLift, { shadowColor: skin.shade }]]}>
        <View style={[r.strip, site && r.siteStrip]}>
          {back && <Round label="Back" icon="back" onPress={back} color={clear} />}
          <Tap label={`Section ${now + 1} of ${count}`} hint="Opens the list of sections" state={{ expanded: open }} style={k.shrink} testID="contents" onPress={() => toggle(!open)}>
            <View style={r.where}>
              <Svg width={22} height={22} viewBox="0 0 24 24"><Path d={listMark} stroke={skin.ink} strokeWidth={2.2} strokeLinecap="round" /></Svg>
              <Words as="label" lines={1} live>{note ?? `${now + 1} of ${count}`}</Words>
            </View>
          </Tap>
          <Round label={listening ? 'Stop reading aloud' : 'Read this aloud'} icon={listening ? 'stop' : 'sound'} onPress={listen} color={listening ? skin.sun : clear} />
          <TextSize said={setNote} />
        </View>
        <View style={[r.stripLine, site && r.siteStrip]}><Segments value={progress} count={count} on={skin.action} off={skin.line} /></View>
      </View>
    </View>
  </View>;
}

/** The end of the page: a tick that writes itself once, when the last words come into view. */
export function Finish({ done, ticks, site, mark }: { done: boolean; ticks: number; site?: boolean; mark(read: boolean): void }) {
  const skin = useSkin();
  const change = useChange();
  return <View style={[r.finish, site && r.sitePlain]}><View style={r.finishRow}>
    <View style={[r.finishMark, { backgroundColor: done ? skin.sun : skin.quiet }]}><Tick color={skin.ink} size={30} on={done} /></View>
    <View style={r.finishWords}><Title level={2} size="item">You’ve reached the end</Title>
      <Words soft>{ticks ? 'Your ticks are saved with this article.' : 'It stays in the learning center if you want it again.'}</Words></View></View>
    {change.change ? <Changed {...change} /> : done ? <TextLink label="Mark as not read" onPress={() => { mark(false); change.say('Marked as not read', () => mark(true)); }} />
      : <TextLink icon="check" label="Mark as read" onPress={() => mark(true)} />}
  </View>;
}
/** The title's way to the top of its page. */
export const glideHome = (value: Animated.Value) => Animated.timing(value, { toValue: 1, duration: 480, easing: glide, useNativeDriver: native, isInteraction: false });
