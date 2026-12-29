import React, { useRef, useState } from 'react';
import { Animated, Pressable, ScrollView, TextInput, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { civil, dayText } from '../../journeys/dates';
import { lookup, type Found } from '../data/lookup';
import { movementById, movements } from '../data/movements';
import { usePast } from '../data/record';
import { shelf } from '../data/shelf';
import { Mover } from '../figure/Mover';
import { useHost, useNav } from '../nav';
import { Round } from '../paper/controls';
import { Ground } from '../paper/Ground';
import { Icon, type Glyph } from '../paper/Icon';
import { fold, Tap, useUnfold } from '../paper/motion';
import { Person } from '../paper/Person';
import { useSheetFocus } from '../paper/sheetFocus';
import { useCalm, useSkin, useTextScale, Words } from '../theme';
import { type } from '../theme.tokens';
import type { Route } from '../contract';
import { carryOn } from './learnFlow';
import { placeIn } from './learnList';
import { left, Track } from './learnParts';
import { m } from './more.tokens';

/** The way into the library: one person moving, on the same deep ground as the library itself. */
function Library({ onPress }: { onPress(): void }) {
  const calm = useCalm();
  const { height } = useWindowDimensions();
  const about = `${movements.length} movements`;
  return <Tap label={`Movement library. ${about}`} onPress={onPress} lift={0.5} testID="more-library">
    <View style={[m.library, height > 740 ? m.libraryTall : height < 700 && m.libraryShort]}><Ground tone="deep">
      <View pointerEvents="none" style={m.person}><Mover item={movementById['goblet-squat']} playing={!calm} label="" /></View>
      <View style={m.libraryWords}><Words as="title">Movement library</Words><Words soft>{about}</Words></View>
    </Ground></View>
  </Tap>;
}
/** Two ways in: the whole learning center, and straight back to the article someone had started. */
function Learning({ go }: { go(route: Route): void }) {
  const skin = useSkin();
  const { reading } = useHost();
  const { height } = useWindowDimensions();
  const begun = shelf.filter(a => placeIn(a, reading)).sort((a, b) => reading[b.slug].at - reading[a.slug].at)[0];
  const fresh = shelf.filter(a => !reading[a.slug]?.done).length;
  const about = fresh === shelf.length ? `${shelf.length} short articles to read or hear` : fresh ? `${fresh} of ${shelf.length} articles still to read` : `All ${shelf.length} articles read`;
  return <View style={[m.learn, { backgroundColor: skin.surface }]}>
    <Tap label={`Learning center. ${about}`} onPress={() => go({ screen: 'learn' })} lift={0.5} testID="more-learn">
      <View style={m.learnHead}><Words as="title">Learning center</Words>{!(begun && height < 700) && <Words soft>{about}</Words>}</View>
    </Tap>
    {begun && <Tap label={`Continue reading ${begun.title}`} onPress={() => { carryOn(begun.slug); go({ screen: 'article', id: begun.slug }); }} lift={0.5} testID="more-continue">
      <View style={[m.begun, { backgroundColor: skin.quiet }]}>
        <View style={m.shrink}><Words as="small" soft>Continue, {left(begun.minutes, reading[begun.slug].at)} min left</Words><Words as="label" lines={2}>{begun.title}</Words>
          <Track at={reading[begun.slug].at} on={skin.action} off={skin.line} style={m.learnTrack} /></View>
        <Icon name="next" color={skin.action} size={20} />
      </View>
    </Tap>}
  </View>;
}
function Hit({ hit, press }: { hit: Found; press(): void }) {
  const skin = useSkin();
  const calm = useCalm();
  return <Tap label={`${hit.title}. ${hit.about}`} onPress={press} lift={0.4}>
    <View style={m.result}>
      {hit.item ? <Person item={hit.item} playing={!calm} style={m.thumb} />
        : <View style={[m.thumb, { backgroundColor: skin.quiet }]}><Icon name={hit.icon} color={skin.action} /></View>}
      <View style={m.shrink}><Words as="label" lines={2}>{hit.title}</Words><Words as="small" soft lines={2}>{hit.about}</Words></View>
    </View>
  </Tap>;
}

/** The rest of the app, over the page, from the bar. */
export function More() {
  const nav = useNav();
  const host = useHost();
  const skin = useSkin();
  const scale = useTextScale();
  const { bottom } = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const value = useUnfold(true);
  const [query, setQuery] = useState('');
  const [typing, setTyping] = useState(false);
  const last = usePast()[0];
  const words = query.trim();
  const found = lookup(query);
  const go = (route: Route) => nav.go(route);
  const coach = () => nav.open({ kind: 'coach', about: words || undefined });
  const saved = host.favourites.length;
  const rest: { label: string; about: string; icon: Glyph; press(): void }[] = [
    { label: 'Favourites', about: saved ? `${saved} saved` : 'None saved yet', icon: 'heart', press: () => go({ screen: 'favourites' }) },
    { label: 'History', about: last ? `Last: ${last.date === civil() ? 'today' : dayText(last.date, { weekday: width < 380 ? 'short' : 'long' })}, ${last.minutes} min` : 'Nothing yet', icon: 'history', press: () => go({ screen: 'history' }) },
    { label: 'Settings', about: 'Text, rest, units', icon: 'settings', press: () => go({ screen: 'settings' }) },
    { label: 'Ask the coach', about: 'For any question', icon: 'coach', press: coach },
  ];
  const root = useRef<View>(null);
  useSheetFocus(root, nav.close);
  return <View ref={root} style={m.cover} accessibilityViewIsModal testID="more-menu">
    <Pressable accessibilityRole="button" accessibilityLabel="Close menu" onPress={nav.close} style={m.cover}>
      <Animated.View style={[m.cover, { backgroundColor: skin.veil, opacity: value.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1], extrapolate: 'clamp' }) }]} />
    </Pressable>
    <View pointerEvents="box-none" style={m.dock}>
      <Animated.View style={[m.sheet, { backgroundColor: skin.page }, fold(value, 'bottom', 0, 1, 90)]}>
        <ScrollView keyboardShouldPersistTaps="handled" bounces={false} showsVerticalScrollIndicator={false} contentContainerStyle={m.body}>
          <View style={[m.field, m.ring, { backgroundColor: skin.surface, borderColor: typing ? skin.action : skin.line }]}>
            <Icon name="search" color={skin.soft} size={22} />
            <TextInput value={query} onFocus={() => setTyping(true)} onBlur={() => setTyping(false)} onChangeText={setQuery} accessibilityLabel="Find anything" placeholder="Find anything" placeholderTextColor={skin.soft}
              autoCorrect={false} returnKeyType="search" onSubmitEditing={() => { if (found[0]) go(found[0].route); else if (words) coach(); }}
              style={[m.input, { color: skin.ink, fontFamily: skin.book, fontSize: type.body.size * scale }]} />
            {!!query && <Round label="Clear" icon="close" size={20} color={skin.surface} onPress={() => setQuery('')} />}
          </View>
          {words ? <View style={m.results}>
            {found.map(hit => <Hit key={hit.key} hit={hit} press={() => go(hit.route)} />)}
            {!found.length && <View style={m.none}><Words as="heading">Nothing matches “{words}”</Words><Words soft live>Try a body part, like “back”, or something you have, like “chair”.</Words></View>}
            <Hit hit={{ key: 'coach', title: 'Ask the coach', about: `About “${words}”`, icon: 'coach', route: { screen: 'today' } }} press={coach} />
          </View> : <>
            <Animated.View style={fold(value, 'bottom', 0.1, 1, 44)}><Library onPress={() => go({ screen: 'library' })} /></Animated.View>
            <Animated.View style={fold(value, 'bottom', 0.2, 1, 66)}><Learning go={go} /></Animated.View>
            <Animated.View style={[m.rest, fold(value, 'bottom', 0.3, 1, 88)]}>
              {rest.map(item => <Tap key={item.label} label={`${item.label}, ${item.about}`} onPress={item.press} lift={0.6} style={scale > 1.2 ? m.itemWide : m.item}>
                <View style={m.itemInner}>
                  <Icon name={item.icon} color={skin.action} size={26} />
                  <View style={m.shrink}><Words as="label">{item.label}</Words><Words as="small" soft>{item.about}</Words></View>
                </View>
              </Tap>)}
            </Animated.View>
          </>}
          <View style={[m.foot, { marginBottom: Math.max(bottom, 8) }]} />
        </ScrollView>
      </Animated.View>
    </View>
  </View>;
}
