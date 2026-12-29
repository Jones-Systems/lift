import React, { useEffect, useRef } from 'react';
import { ScrollView, TextInput, View, type TextInputProps } from 'react-native';
import { haptic } from '../../features/shared/motion';
import { Icon } from '../paper/Icon';
import { Tap } from '../paper/motion';
import { type as faces } from '../theme.tokens';
import { familyName } from '../paper/areas';
import { Toned, useCalm, useSkin, useTextScale, Words } from '../theme';
import { l, size } from './library.tokens';
import { areas, onSun, type Area } from './libraryLayout';
import { Light, useSpots } from './libraryLight';

const typing: TextInputProps = { autoCorrect: false, autoCapitalize: 'none', returnKeyType: 'search', clearButtonMode: 'never' };
type FieldProps = {
  field: React.RefObject<TextInput | null>; value: string; onChangeText(text: string): void; onFocus(): void; onClear(): void;
  /** Someone is searching, so offer a way out. */ busy: boolean; prompt: string;
};
/** The one light thing on the deep ground, so it is the first thing people find. */
export function SearchField(props: FieldProps) {
  const { sun } = useSkin();
  return <Toned tone="light"><Field {...props} edge={sun} /></Toned>;
}
function Field({ field, value, onChangeText, onFocus, onClear, busy, prompt, edge }: FieldProps & { edge: string }) {
  const skin = useSkin();
  const scale = useTextScale();
  return <View style={[l.field, { backgroundColor: skin.page, borderColor: busy ? edge : skin.page }]}>
    <Icon name="search" color={skin.soft} size={size.icon} />
    <TextInput ref={field} {...typing} accessibilityLabel="Search movements" placeholder={prompt} placeholderTextColor={skin.soft} value={value} testID="search"
      onChangeText={onChangeText} onFocus={onFocus} selectionColor={skin.action}
      style={[l.input, { color: skin.ink, fontFamily: skin.book, fontSize: faces.body.size * scale }]} />
    {busy && <Tap label="Clear search" onPress={onClear} testID="clear-search"><View style={l.inField}><Icon name="close" color={skin.ink} size={20} /></View></Tap>}
  </View>;
}

/** A tool beside the search field. The warm light comes on while it is changing what you see. */
export function Tool({ label, icon, onPress, open, count = 0, testID }: {
  label: string; icon: 'back' | 'sliders' | 'body'; onPress(): void; /** Its panel is open. */ open?: boolean; count?: number; testID?: string;
}) {
  const skin = useSkin();
  return <Tap label={label} onPress={onPress} state={open === undefined ? undefined : { expanded: open }} testID={testID}>
    <View style={[l.tool, { backgroundColor: icon === 'back' ? undefined : skin.quiet }]}>
      <Icon name={icon} color={skin.ink} size={24} />
      {count > 0 && <View style={[l.count, { backgroundColor: skin.sun }]}><Words as="small" bold color={onSun(skin)}>{count}</Words></View>}
    </View>
  </Tap>;
}

/** Browse by area of the body: plain words in a row, each with how many there are. */
export function Areas({ chosen, counts, choose }: { chosen: Area; counts: Record<Area, number>; choose(next: Area): void }) {
  const skin = useSkin();
  const calm = useCalm();
  const { spots, measure } = useSpots();
  const row = useRef<ScrollView>(null);
  const view = useRef({ at: 0, width: 0 }), shown = useRef(false);
  const spot = spots[chosen];
  // Brings the chosen area fully into view, however someone got here.
  useEffect(() => {
    const { at, width } = view.current;
    if (!spot || !width) return;
    if (spot.x < at + 20 || spot.x + spot.w > at + width - 20) row.current?.scrollTo({ x: Math.max(0, spot.x - (width - spot.w) / 2), animated: shown.current && !calm });
    shown.current = true;
  }, [spot, calm]);
  return <ScrollView ref={row} horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={l.areas} accessibilityRole="tablist"
    scrollEventThrottle={32} onScroll={({ nativeEvent }) => { view.current.at = nativeEvent.contentOffset.x; }} onLayout={({ nativeEvent }) => { view.current.width = nativeEvent.layout.width; }}>
    {areas.map(area => <View key={area} onLayout={measure(area)}>
      <Tap label={`${titles[area]}, ${counts[area]}`} role="tab" lift={0} state={{ selected: area === chosen }} testID={'pick-' + area} onPress={() => { if (area !== chosen) haptic('selection'); choose(area); }}>
        <View style={l.area}><Words as="label">{titles[area]}</Words><Words as="small" soft>{counts[area]}</Words></View>
      </Tap>
    </View>)}
    <Light spot={spot} spots={spots} style={l.light} lit={key => <View style={l.area}>
      <Words as="label" color={onSun(skin)}>{titles[key as Area]}</Words><Words as="small" color={onSun(skin)}>{counts[key as Area]}</Words>
    </View>} />
  </ScrollView>;
}

export const ideas = ['chair', 'back', 'bodyweight', 'balance', 'getting up', 'gentle', 'groceries'];
/** Something to tap when the field is open and empty, or when a search came up empty. */
export function Ideas({ choose }: { choose(text: string): void }) {
  const skin = useSkin();
  return <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="always" contentContainerStyle={l.ideas}>
    <Words as="small" soft>Try</Words>
    {ideas.map((text, i) => <Tap key={text} label={`Search for ${text}`} onPress={() => choose(text)} testID={'idea-' + i}>
      <View style={[l.toggle, { backgroundColor: skin.quiet }]}><Words as="label">{text}</Words></View></Tap>)}
  </ScrollView>;
}
