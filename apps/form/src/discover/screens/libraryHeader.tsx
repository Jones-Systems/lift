import React, { useEffect, useRef } from 'react';
import { Animated, ScrollView, TextInput, View, type TextInputProps } from 'react-native';
import { Cutout } from '../paper/Cutout';
import { Icon } from '../paper/Icon';
import { native, Tap } from '../paper/motion';
import { type as faces } from '../theme.tokens';
import { familyName, familyShape } from '../paper/shapes';
import { useCalm, useSkin, useTextScale, Words } from '../theme';
import { l, size } from './library.tokens';
import { picks, type Pick } from './libraryLayout';
import { Strip } from './libraryPaper';

const typing: TextInputProps = { autoCorrect: false, autoCapitalize: 'none', returnKeyType: 'search', clearButtonMode: 'never' };
export function SearchField({ field, value, onChangeText, onFocus, onClear, busy, paper, prompt }: {
  field: React.RefObject<TextInput | null>; value: string; onChangeText(text: string): void; onFocus(): void; onClear(): void;
  /** Someone is searching, so offer a way out. */ busy: boolean; paper: string; prompt: string;
}) {
  const skin = useSkin();
  const scale = useTextScale();
  return <View style={l.field}>
    <Strip color={paper} edge={busy ? skin.action : undefined} />
    <Icon name="search" color={skin.soft} size={22} />
    <TextInput ref={field} {...typing} accessibilityLabel="Search movements" placeholder={prompt} placeholderTextColor={skin.soft} value={value} testID="search"
      onChangeText={onChangeText} onFocus={onFocus} selectionColor={skin.action}
      style={[l.input, { color: skin.ink, fontFamily: skin.book, fontSize: faces.body.size * scale }]} />
    {busy && <Tap label="Clear search" onPress={onClear} testID="clear-search"><View style={l.inFieldTap}><Icon name="close" color={skin.ink} size={20} /></View></Tap>}
  </View>;
}

/** A tool beside the search field, on its own small piece of paper. */
export function Tool({ label, icon, onPress, color, on, count = 0, testID }: {
  label: string; icon: 'back' | 'sliders' | 'body'; onPress(): void; color: string; on?: boolean; count?: number; testID?: string;
}) {
  const skin = useSkin();
  return <Tap label={label} onPress={onPress} state={on === undefined ? undefined : { expanded: on }} testID={testID}>
    <View style={l.tool}>
      <Cutout flat shape="tab" color={on ? skin.action : color} style={l.fit} />
      <Icon name={icon} color={on ? skin.onAction : skin.ink} size={24} />
      {count > 0 && <View style={l.badge}><Cutout flat shape="dot" color={skin.action} style={l.fit} /><Words as="small" bold color={skin.onAction}>{count}</Words></View>}
    </View>
  </Tap>;
}

function Piece({ pick, count, chosen, area, onPress }: { pick: Pick; count: number; chosen: boolean; /** The sheet behind, so nothing is cut from the same colour. */ area: Pick | null; onPress(): void }) {
  const skin = useSkin();
  const calm = useCalm();
  const lift = useRef(new Animated.Value(chosen ? 1 : 0)).current;
  useEffect(() => {
    if (calm) { lift.setValue(chosen ? 1 : 0); return; }
    const move = Animated.spring(lift, { toValue: chosen ? 1 : 0, stiffness: 280, damping: chosen ? 10 : 20, mass: 0.7, useNativeDriver: native, isInteraction: false });
    move.start();
    return () => move.stop();
  }, [chosen, calm, lift]);
  const name = pick === 'all' ? 'All' : pick === 'favourites' ? 'Favourites' : familyName[pick];
  const art = pick === 'all' ? <>
    {(['back', 'hips', 'legs', 'middle'] as const).filter(f => f !== area).slice(0, 3).map((f, i) => <Cutout key={f} flat shape={familyShape[f]} color={skin.papers[f].sheet} style={[l.stackA, l.stackB, l.stackC][i]} />)}
  </> : pick === 'favourites' ? <View style={l.heartPiece}><Icon name="heart" fill color={skin.heat} size={size.piece + 10} /></View>
    // The chosen area is the hole its piece was cut from: the page shows through the coloured sheet.
    : <Cutout flat={chosen} shape={familyShape[pick]} color={chosen ? skin.page : skin.papers[pick].sheet} style={l.fit} />;
  return <Tap label={`${name}, ${count}`} role="tab" state={{ selected: chosen }} onPress={onPress} testID={'pick-' + pick}>
    <View style={l.piece}>
      <Animated.View style={[l.pieceShape, { transform: [
        { scale: lift.interpolate({ inputRange: [0, 1], outputRange: [1, 1.07] }) },
        { rotate: lift.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '-9deg'] }) }] }]}>
        {art}
        {pick !== 'all' && <Words as="label" bold color={pick === 'favourites' ? skin.onAction : skin.papers[pick].deep}>{count}</Words>}
      </Animated.View>
      <Words as="small" bold={chosen}>{name}</Words>
      {chosen && <View style={l.under}><Strip color={skin.ink} /></View>}
    </View>
  </Tap>;
}

/** Browse by body area: loose pieces of paper to pick from. */
export function Pieces({ chosen, counts, pick }: { chosen: Pick | null; counts: Record<Pick, number>; pick(next: Pick): void }) {
  const calm = useCalm();
  const strip = useRef<ScrollView>(null);
  const places = useRef<Partial<Record<Pick, { x: number; width: number }>>>({});
  const view = useRef({ at: 0, width: 0 });
  const shown = useRef(false);
  // Brings the chosen piece fully into view, however someone got here.
  const reveal = () => {
    const place = chosen && places.current[chosen];
    if (!place || !view.current.width) return;
    const { at, width } = view.current;
    if (place.x < at || place.x + place.width > at + width) strip.current?.scrollTo({ x: Math.max(0, place.x - (width - place.width) / 2), animated: shown.current && !calm });
    shown.current = true;
  };
  useEffect(reveal, [chosen]);
  return <ScrollView ref={strip} horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={l.strip} accessibilityRole="tablist"
    scrollEventThrottle={32} onScroll={({ nativeEvent }) => { view.current.at = nativeEvent.contentOffset.x; }}
    onLayout={({ nativeEvent }) => { view.current.width = nativeEvent.layout.width; reveal(); }}>
    {picks.map(name => <View key={name} onLayout={({ nativeEvent: { layout } }) => { places.current[name] = layout; if (name === chosen && !shown.current) reveal(); }}>
      <Piece pick={name} count={counts[name]} chosen={name === chosen} area={chosen} onPress={() => pick(name)} />
    </View>)}
  </ScrollView>;
}

const ideas = ['chair', 'back', 'no equipment', 'balance', 'getting up', 'gentle', 'groceries'];
/** Something to tap when the field is open and empty. */
export function Ideas({ choose, point }: { choose(text: string): void; point(): void }) {
  const skin = useSkin();
  const colors = [skin.sunPale, skin.papers.back.pale, skin.papers.hips.pale, skin.papers.middle.pale, skin.papers.arms.pale, skin.papers.chest.pale];
  return <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="always" contentContainerStyle={l.scraps}>
    {ideas.map((text, i) => <Tap key={text} label={`Search for ${text}`} onPress={() => choose(text)} testID={'idea-' + i}>
      <View style={l.scrap}><Strip shadow flip={i % 2 === 0} color={colors[i % colors.length]} /><Words as="label">{text}</Words></View></Tap>)}
    <Tap label="Point to a muscle" onPress={point}><View style={l.scrap}>
      <Strip shadow color={skin.sun} /><Icon name="body" color={skin.ink} size={22} /><Words as="label">Point to a muscle</Words></View></Tap>
  </ScrollView>;
}
