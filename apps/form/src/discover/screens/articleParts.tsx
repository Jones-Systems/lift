import React, { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Pressable, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import type { ArticleSection } from '../contract';
import { useHost } from '../nav';
import { Round } from '../paper/controls';
import { Icon } from '../paper/Icon';
import { fold, native, Snip, Tap, useUnfold } from '../paper/motion';
import { useCalm, useSkin, useTextScale, Words } from '../theme';
import type { Skin } from '../theme.tokens';
import { r, reading, sizes } from './article.tokens';
import { k, mark, marks } from './learn.tokens';
import { Done, Leaf, Sheet, Title, Vine } from './learnParts';

/** Article text. Larger than the rest of the app, and it follows the same text setting. */
export function Prose({ children, soft, lit, color, lede }: { children: string; soft?: boolean; lit?: boolean; color?: string; /** The summary under a title. `tight` grows half as much with the text setting, to leave room for the page itself. */ lede?: 'open' | 'tight' }) {
  const skin = useSkin();
  const setting = useTextScale();
  const scale = lede === 'tight' ? 1 + (setting - 1) / 2 : setting;
  const at = lede ? reading.lede : reading.text;
  return <Words soft={soft} color={color} style={[{ fontSize: at.size * scale, lineHeight: at.line * scale }, lit && [r.lit, { backgroundColor: skin.sunPale }]]}>{children}</Words>;
}

/** Things to write down or ask. Ticks are kept, by the words themselves, so a changed question comes back unticked. */
export function Checklist({ slug, items, color }: { slug: string; items: string[]; color: string }) {
  const { reading: kept, read } = useHost();
  const skin = useSkin();
  const ticks = kept[slug]?.ticks ?? [];
  const done = items.filter(i => ticks.includes(i)).length;
  return <View style={r.list}>
    <Sheet shape="noteA" color={color} />
    <Words as="small" bold live>{done === items.length ? 'All ticked' : done ? `${done} of ${items.length} ticked` : 'Tick these as you go'}</Words>
    {items.map((item, i) => <Tick key={item} label={item} on={ticks.includes(item)} index={i} skin={skin}
      press={() => read(slug, { ticks: ticks.includes(item) ? ticks.filter(t => t !== item) : [...ticks, item] })} />)}
  </View>;
}
function Tick({ label, on, press, index, skin }: { label: string; on: boolean; press(): void; index: number; skin: Skin }) {
  const calm = useCalm();
  const [snips, setSnips] = useState(0);
  const value = useRef(new Animated.Value(on ? 1 : 0)).current;
  useEffect(() => {
    if (calm) { value.setValue(on ? 1 : 0); return; }
    const move = Animated.spring(value, { toValue: on ? 1 : 0, stiffness: 320, damping: 22, mass: 0.6, useNativeDriver: native, isInteraction: false });
    move.start();
    return () => move.stop();
  }, [on, calm, value]);
  return <Tap role="checkbox" label={label} state={{ checked: on }} lift={0.4} testID={'tick-' + index} onPress={() => { if (!on) setSnips(n => n + 1); press(); }}>
    <View style={r.tick}>
      <View style={r.box}>
        <Sheet shape={index % 2 ? 'noteA' : 'noteB'} color={skin.ink} />
        <Sheet shape={index % 2 ? 'noteB' : 'noteA'} color={skin.page} style={r.boxInside} />
        <Animated.View style={[k.fill, r.center, { transform: [{ scale: value }, { rotate: value.interpolate({ inputRange: [0, 1], outputRange: ['-12deg', '0deg'] }) }] }]}>
          <Sheet shape={index % 2 ? 'noteA' : 'noteB'} color={skin.action} />
          <Icon name="check" color={skin.onAction} size={22} weight={3.4} />
        </Animated.View>
        <Snip count={snips} />
      </View>
      <View style={k.shrink}><Prose>{label}</Prose></View>
    </View>
  </Tap>;
}

/** Three sizes, shown at their true size and applied at once. */
export function TextSizes({ onPage }: { /** On the bare page the choices need a colour of their own. */ onPage?: boolean }) {
  const { prefs, setPrefs } = useHost();
  const skin = useSkin();
  return <View accessibilityRole="radiogroup" accessibilityLabel="Text size" style={r.sizes}>
    {(['Regular', 'Large', 'Largest'] as const).map((name, i) => {
      const on = prefs.textSize === i;
      return <Tap key={name} role="radio" label={`${name} text`} state={{ checked: on, selected: on }} onPress={() => setPrefs({ textSize: i as 0 | 1 | 2 })} style={k.shrink} testID={'size-' + i}>
        <View style={r.size}>
          <Sheet shape={i % 2 ? 'noteA' : 'noteB'} color={on ? skin.action : onPage ? skin.quiet : skin.page} />
          <Words as="label" color={on ? skin.onAction : skin.ink} style={sizes[i]}>Aa</Words>
          <Words as="small" bold color={on ? skin.onAction : skin.ink} style={r.still}>{name}</Words>
        </View>
      </Tap>;
    })}
  </View>;
}
/** The way around the page: every section with its leaf. */
export function Contents({ sections, read, now, go, leaf }: { sections: ArticleSection[]; read: number; now: number; go(i: number): void; leaf: string }) {
  const skin = useSkin();
  return <View>{sections.map((s, i) => <Tap key={s.heading} role="link" label={`${s.heading}${i < read ? ', read' : ''}`} state={{ selected: i === now }} lift={0.4} onPress={() => go(i)} testID={'section-' + i}>
    <View style={r.entry}>
      {i === now && <Sheet shape="strip" color={skin.sun} style={r.entryMark} />}
      <View style={r.entryLeaf}><Leaf up={i % 2 === 0} grown={i < read} color={leaf} bud={skin.soft} /></View>
      <Words as="label" color={i === now ? skin.ink : skin.soft} style={k.shrink}>{s.heading}</Words>
    </View>
  </Tap>)}</View>;
}

/** The strip at the top of the page: back, the vine that grows as you read, listen and text size. On a narrower website it stays in view above the text. */
export function Strip({ top = 0, paper, ink, leaf, lifted, back, count, read, now, listening, listen, panel, open, contents, sizes: size, site }: {
  top?: number; paper: string; ink: string; leaf: string; /** The page has moved under it. */ lifted: boolean; back?(): void; count: number; read: number; now: number;
  listening: boolean; listen(): void; panel: 'contents' | 'text' | null; open(panel: 'contents' | 'text' | null): void; contents: ReactNode; sizes: ReactNode; site?: boolean;
}) {
  const skin = useSkin();
  const [shown, show] = useState(panel);
  useEffect(() => { if (panel) show(panel); }, [panel]);
  const value = useUnfold(panel !== null, () => show(null));
  return <View pointerEvents="box-none" style={[r.over, site ? r.siteStay : k.fill]}>
    {panel && !site && <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={() => open(null)} style={k.fill} />}
    {shown && <Animated.View style={[r.panel, { top: top + reading.strip }, site && r.sitePanel, fold(value, 'top')]}>
      <Sheet shape="fold" color={skin.shade} style={r.panelShade} />
      <Sheet shape="fold" color={skin.sunPale} />
      {shown === 'contents' ? contents : size}
    </Animated.View>}
    <View style={{ paddingTop: top }}>
      <View style={[k.fill, { backgroundColor: paper }]} />
      {lifted && <Sheet shape="shelfEdge" color={paper} style={r.edge} />}
      <View style={[r.strip, site && r.siteStrip]}>
        {back && <Round label="Back" icon="back" onPress={back} color={paper} ink={ink} />}
        <Tap label={`Section ${now + 1} of ${count}`} hint="Opens the list of sections" state={{ expanded: panel === 'contents' }} style={k.shrink} testID="vine"
          onPress={() => open(panel === 'contents' ? null : 'contents')}>
          <View style={r.vine}>
            <Svg width={22} height={22} viewBox="0 0 24 24"><Path d={marks.list} stroke={ink} strokeWidth={2.4} strokeLinecap="round" /></Svg>
            <Words as="small" bold color={ink} style={r.still}>{now + 1} of {count}</Words>
            <Vine count={count} read={read} stem={ink} leaf={leaf} bud={ink} />
          </View>
        </Tap>
        <Round label={listening ? 'Stop reading aloud' : 'Read this aloud'} icon={listening ? 'stop' : 'sound'} onPress={listen} color={paper} ink={ink} selected={listening} />
        <Round label="Text size" icon="text" onPress={() => open(panel === 'text' ? null : 'text')} color={paper} ink={ink} selected={panel === 'text'} />
      </View>
    </View>
  </View>;
}

/** The end of the page: a plain tick that settles once, when the last words come into view. */
export function Finish({ done, ticks }: { done: boolean; ticks: number }) {
  const skin = useSkin();
  const calm = useCalm();
  const [snips, setSnips] = useState(0);
  const was = useRef(done);
  const settle = useRef(new Animated.Value(done ? 1 : 0)).current;
  useEffect(() => {
    if (!done) return;
    if (!was.current) setSnips(1);
    was.current = true;
    if (calm) { settle.setValue(1); return; }
    const move = Animated.spring(settle, { toValue: 1, stiffness: 90, damping: 16, mass: 1, useNativeDriver: native, isInteraction: false });
    move.start();
    return () => move.stop();
  }, [done, calm, settle]);
  return <View style={r.finish}>
    <Sheet shape="band" color={skin.papers.middle.pale} />
    <Animated.View style={{ transform: [{ scale: settle.interpolate({ inputRange: [0, 1], outputRange: [0.72, 1] }) }, { rotate: settle.interpolate({ inputRange: [0, 1], outputRange: ['-14deg', '0deg'] }) }] }}>
      <Done size={mark.big} paper={skin.action} ink={skin.onAction} />
      <Snip count={snips} />
    </Animated.View>
    <View style={[k.shrink, r.finishWords]}><Title level={2} size="cover">You’ve reached the end</Title>
      <Words as="small">{ticks ? 'Your ticks are saved with this article.' : 'It stays in Learn if you want it again.'}</Words></View>
  </View>;
}
