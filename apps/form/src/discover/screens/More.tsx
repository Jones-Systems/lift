import React, { useRef, useState } from 'react';
import { Animated, Pressable, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { articles } from '../data/articles.generated';
import { lookup } from '../data/lookup';
import { movementById, movements } from '../data/movements';
import { Mover } from '../figure/Mover';
import { useHost, useNav } from '../nav';
import { Round } from '../paper/controls';
import { Cutout } from '../paper/Cutout';
import { Icon, type Glyph } from '../paper/Icon';
import { fold, Tap, useUnfold } from '../paper/motion';
import { useSheetFocus } from '../paper/sheetFocus';
import { familyShape, type Shape } from '../paper/shapes';
import { Torn } from '../paper/Torn';
import { useCalm, useSkin, useTextScale, Words } from '../theme';
import { type } from '../theme.tokens';
import type { Route } from '../contract';
import { m } from './more.tokens';

function Big({ label, about, color, ink, shape, onPress, children, side }: {
  label: string; about: string; color: string; ink: string; shape: Shape; onPress(): void; children: React.ReactNode; side: 'left' | 'right';
}) {
  return <Tap label={`${label}. ${about}`} onPress={onPress} style={side === 'left' ? m.bigLeft : m.bigRight}>
    <View style={m.big}>
      <Cutout shape={shape} color={color} style={m.bigPaper} turn={side === 'left' ? -1 : 2} />
      {children}
      <View style={m.bigWords}>
        <Words as="title" color={ink}>{label}</Words>
        <Words as="small" bold color={ink}>{about}</Words>
      </View>
    </View>
  </Tap>;
}

/** The rest of the app, unfolded from the bar. */
export function More() {
  const nav = useNav();
  const host = useHost();
  const skin = useSkin();
  const calm = useCalm();
  const scale = useTextScale();
  const { bottom } = useSafeAreaInsets();
  const value = useUnfold(true);
  const [query, setQuery] = useState('');
  const [typing, setTyping] = useState(false);
  const beats = useRef([new Animated.Value(0), new Animated.Value(0)]).current;
  const found = lookup(query);
  const p = skin.papers;
  const go = (route: Route) => nav.go(route);
  const small: { label: string; icon: Glyph; shape: Shape; color: string; press(): void; fill?: boolean }[] = [
    { label: 'Favourites', icon: 'heart', shape: 'clover', color: p.chest.sheet, press: () => go({ screen: 'favourites' }), fill: true },
    { label: 'History', icon: 'history', shape: 'pebble', color: p.hips.sheet, press: () => go({ screen: 'history' }) },
    { label: 'Settings', icon: 'settings', shape: 'seed', color: p.middle.sheet, press: () => go({ screen: 'settings' }) },
    { label: 'Coach', icon: 'coach', shape: 'tab', color: p.arms.sheet, press: () => nav.open({ kind: 'coach' }) },
  ];
  const root = useRef<View>(null);
  useSheetFocus(root, nav.close);
  return <View ref={root} style={m.cover} accessibilityViewIsModal testID="more-menu">
    <Pressable accessibilityRole="button" accessibilityLabel="Close menu" onPress={nav.close} style={m.cover}>
      <Animated.View style={[m.cover, { backgroundColor: skin.veil, opacity: value.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1], extrapolate: 'clamp' }) }]} />
    </Pressable>
    <View pointerEvents="box-none" style={m.dock}>
      <Animated.View style={fold(value, 'bottom')}>
        <Torn edge="crest" color={skin.page} style={m.sheet} />
        <ScrollView keyboardShouldPersistTaps="handled" bounces={false} showsVerticalScrollIndicator={false} contentContainerStyle={m.body}>
          <View style={[m.field, m.ring, { backgroundColor: skin.quiet, borderColor: typing ? skin.action : skin.quiet }]}>
            <Icon name="search" color={skin.soft} size={22} />
            <TextInput value={query} onFocus={() => setTyping(true)} onBlur={() => setTyping(false)} onChangeText={setQuery} accessibilityLabel="Find anything" placeholder="Find anything" placeholderTextColor={skin.soft}
              autoCorrect={false} returnKeyType="search" onSubmitEditing={() => { if (found[0]) go(found[0].route); }}
              style={[m.input, { color: skin.ink, fontFamily: skin.book, fontSize: type.body.size * scale }]} />
            {!!query && <Round label="Clear" icon="close" size={20} onPress={() => setQuery('')} />}
          </View>
          {query.trim() ? <View style={m.results}>
            {found.map(hit => <Tap key={hit.key} label={`${hit.title}. ${hit.about}`} onPress={() => go(hit.route)}>
              <View style={m.result}>
                <View style={m.thumb}>
                  <Cutout flat shape={hit.item ? familyShape[hit.item.family] : 'leaf'} color={hit.item ? p[hit.item.family].sheet : p.back.pale} style={m.cover} />
                  {hit.item ? <Mover item={hit.item} playing={!calm} label="" /> : <Icon name={hit.icon} color={p.back.deep} />}
                </View>
                <View style={m.shrink}><Words as="label" lines={2}>{hit.title}</Words><Words as="small" soft lines={2}>{hit.about}</Words></View>
              </View>
            </Tap>)}
            {!found.length && <Words soft>Nothing by that name yet. Try a body part, like “back”, or something you have, like “chair”.</Words>}
          </View> : <>
            <Animated.View style={[m.pair, fold(value, 'bottom', 0.25, 1)]}>
              <Big side="left" label="Library" about={`${movements.length} movements`} color={skin.sun} ink={skin.ink} shape="sun" onPress={() => go({ screen: 'library' })}>
                <View style={m.people} pointerEvents="none">
                  <View style={[m.person, m.one]}><Mover item={movementById['goblet-squat']} playing={!calm} beat={beats[0]} label="" /></View>
                  <View style={[m.person, m.two]}><Mover item={movementById['overhead-press']} playing={!calm} beat={beats[1]} label="" /></View>
                </View>
              </Big>
              <Big side="right" label="Learn" about={`${articles.length} good reads`} color={p.back.sheet} ink={p.back.deep} shape="shell" onPress={() => go({ screen: 'learn' })}>
                <View style={m.books} pointerEvents="none">
                  <Cutout flat shape="leaf" color={p.middle.sheet} style={m.sprout} turn={-16} />
                  <Cutout flat shape="leaf" color={p.legs.sheet} style={m.sproutTwo} turn={26} />
                  <Cutout shape="page" color={skin.page} style={m.pageLeft} turn={5} />
                  <Cutout shape="page" color={skin.page} style={m.pageRight} turn={-5} />
                  <Cutout flat shape="pill" color={p.hips.sheet} style={m.lineA} turn={5} />
                  <Cutout flat shape="pill" color={p.back.sheet} style={m.lineB} turn={5} />
                  <Cutout flat shape="pill" color={p.back.sheet} style={m.lineC} turn={-5} />
                </View>
              </Big>
            </Animated.View>
            <View style={[m.small, scale > 1.2 && m.smallWrap]}>
              {small.map(item => <Tap key={item.label} label={item.label === 'Favourites' ? `Favourites, ${host.favourites.length} saved` : item.label} onPress={item.press} style={scale > 1.2 ? m.itemWide : m.item}>
                <View style={m.itemInner}>
                  <View style={m.mark}><Cutout shape={item.shape} color={item.color} style={m.cover} /><Icon name={item.icon} color={skin.ink} size={27} fill={item.fill} /></View>
                  <Words as="small" bold center>{item.label}</Words>
                </View>
              </Tap>)}
            </View>
          </>}
          <View style={[m.foot, { marginBottom: bottom }]} />
        </ScrollView>
      </Animated.View>
    </View>
  </View>;
}
