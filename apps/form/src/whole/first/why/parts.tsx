// The pieces every page is made of: the frame, a question with its reason, choices, and the line that answers back.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Image, Linking, Platform, Pressable, ScrollView, TextInput, View, type StyleProp, type TextInputProps, type ViewStyle } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { Button, Icon as AppIcon, IconButton, Txt as AppTxt, type IconName, type TxtProps } from '../../kit';
import { TextScaleOverride, useInputType } from '../../../variants/a/theme';
import { useLook } from '../../look';
import { Person } from './figure';
import { useFlow } from './flow';
import { kitArt } from './kitArt';
import { n, useC, useZ } from './tokens';
import { missing, progress } from './model';

export const useRoomy = () => useLook().roomy;
export const useCalm = () => useLook().calm;
/** The app's text, held to `maxFontSizeMultiplier` where it sits inside a shape. */
export function Txt({ maxFontSizeMultiplier: most, ...props }: TxtProps) {
  const { scale } = useLook();
  return typeof most === 'number' && scale > most ? <TextScaleOverride fontScale={most}><AppTxt {...props} /></TextScaleOverride> : <AppTxt {...props} maxFontSizeMultiplier={most ?? undefined} />;
}
export const Icon = ({ name, size = n.icon, color }: { name: IconName; size?: number; color?: string }) => <AppIcon name={name} box={size} color={color} />;
/** The app's buttons, by the names the pages use. */
export const Push = ({ tone, ...props }: { label: string; onPress?: () => void; tone?: 'quiet'; icon?: IconName; small?: boolean; disabled?: boolean; testID?: string; style?: StyleProp<ViewStyle> }) => <Button kind={tone ?? 'main'} {...props} />;
export const Link = ({ label, onPress, testID, style }: { label: string; onPress?: () => void; testID?: string; style?: StyleProp<ViewStyle> }) => { const z = useZ(); return <Button kind="plain" small label={label} onPress={onPress} testID={testID} style={[z.link, style]} />; };

export const Mic = ({ size = n.icon, color = useC().ink }: { size?: number; color?: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" style={useZ().still}><Rect x="8.5" y="2.5" width="7" height="12" rx="3.5" fill={color} /><Path d="M5 11.5a7 7 0 0 0 14 0M12 18.5V21.5M8.500 21.500H15.500" stroke={color} strokeWidth={2} strokeLinecap="round" fill="none" /></Svg>
);

/** The page: how far along, the question, and a foot that answers back before you go on. */
export function Frame({ title, why, children, says, picture, thing, next = 'Next', onNext, quiet, scroll = true, bare = false, ready, tone }: {
  title: string; /** A sentence or two: why it is asked, and what it changes. */ why?: string; children: ReactNode;
  /** What the app makes of the answer just given. */ says?: string | null; /** The person beside it, doing this movement. */ picture?: string | null; /** Or a piece of equipment. */ thing?: string | null;
  next?: string; onNext?: () => void; /** A quiet way past the question. */ quiet?: { label: string; onPress: () => void }; scroll?: boolean; /** No way to talk on this page. */ bare?: boolean; ready?: boolean; /** Quiet when going on is not the main thing here. */ tone?: 'quiet';
}) {
  const z = useZ(), flow = useFlow(), roomy = useRoomy(), wait = ready === undefined ? missing(flow.page, flow.a) : ready ? null : next, list = useRef<ScrollView | null>(null);
  useEffect(() => { list.current?.scrollTo({ y: 0, animated: false }); }, [flow.page]);
  const talk = bare ? null : <Pressable testID="on6-talk" accessibilityRole="button" accessibilityLabel="Talk or type your answer" onPress={flow.talk} style={({ pressed }) => [z.say, pressed && z.pressed]}><Mic /><Txt role="bodyStrong">Talk or type</Txt></Pressable>;
  const head = <View style={scroll ? z.head : z.goalHead}><Txt role="sectionTitle" accessibilityRole="header" testID="on6-title">{title}</Txt>{why ? <Txt role="body" style={z.soft}>{why}</Txt> : null}{roomy ? talk : null}</View>;
  const foot = (
    <View style={[z.foot, { paddingBottom: flow.bottom + 8 }]} testID="on6-foot">
      {says ? <Says key={says} text={says} picture={picture} thing={thing} /> : null}
      <View style={[z.footRow, roomy && z.footRowTall]}>
        {roomy ? null : talk}
        <Push tone={tone} label={wait ?? next} disabled={!!wait} onPress={onNext ?? flow.next} style={roomy ? undefined : z.fill} testID="on6-next" />
      </View>
      {quiet ? <Link label={quiet.label} onPress={quiet.onPress} testID="on6-quiet" /> : null}
    </View>
  );
  return (
    <View style={z.fill} testID={`on6-page-${flow.page}`}>
      <Top />
      {scroll ? <ScrollView ref={list} style={z.fill} contentContainerStyle={z.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>{head}{children}{roomy ? <View style={z.apart} /> : null}</ScrollView> : <>{head}{children}</>}
      {foot}
    </View>
  );
}
function Top() {
  const z = useZ(), { page, back, top, open } = useFlow(), at = progress(page);
  return (
    <View style={{ paddingTop: top }}>
      <View style={z.top}>
        <IconButton bare icon="chevron-left" label="Back" onPress={back} testID="on6-back" />
        <View style={z.track} accessible accessibilityRole="progressbar" accessibilityLabel="How far along you are" accessibilityValue={{ min: 0, max: 100, now: Math.round(at * 100) }}><View style={[z.trackOn, { width: `${at * 100}%` }]} /></View>
        <Pressable testID="on6-size" accessibilityRole="button" accessibilityLabel="Text size" onPress={() => open({ title: 'Text size', body: null })} style={({ pressed }) => [z.topButton, pressed && z.pressed]}><Txt role="bodyStrong" maxFontSizeMultiplier={1.2}>Aa</Txt></Pressable>
      </View>
    </View>
  );
}
/** One or two sentences that follow from the answer, with a picture of what they mean. */
function Says({ text, picture, thing }: { text: string; picture?: string | null; thing?: string | null }) {
  const z = useZ(), calm = useCalm(), on = useRef(new Animated.Value(calm ? 1 : 0)).current, roomy = useRoomy();
  useEffect(() => { if (!calm) Animated.timing(on, { toValue: 1, duration: 260, useNativeDriver: Platform.OS !== 'web' }).start(); }, [calm, on]);
  return (
    <Animated.View style={[z.back, { opacity: on, transform: [{ translateY: on.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) }] }]} accessibilityLiveRegion="polite" testID="on6-says">
      {roomy ? null : picture ? <Person move={picture} style={z.backPic} /> : thing && kitArt[thing] ? <View style={z.backPic}><Image source={kitArt[thing]} style={z.backThing} accessible={false} /></View> : null}
      <Txt role="body" style={z.backText} maxFontSizeMultiplier={1.5}>{text}</Txt>
    </Animated.View>
  );
}

export function Tick({ on }: { on: boolean }) { const z = useZ(), c = useC(); return <View style={[z.tick, on && z.tickOn]}>{on ? <Icon name="check" size={16} color={c.on} /> : null}</View>; }
export function Choice({ label, detail, on, onPress, many, testID, style }: { label: string; detail?: string; on: boolean; onPress: () => void; /** More than one may be chosen. */ many?: boolean; testID?: string; style?: StyleProp<ViewStyle> }) {
  const z = useZ();
  return (
    <Pressable testID={testID} accessibilityRole={many ? 'checkbox' : 'radio'} accessibilityState={{ checked: on }} onPress={onPress} style={({ pressed }) => [z.choice, on && z.chosen, pressed && z.pressed, style]}>
      <View style={z.fill}><Txt role="bodyStrong">{label}</Txt>{detail ? <Txt role="body" style={z.soft}>{detail}</Txt> : null}</View><Tick on={on} />
    </Pressable>
  );
}
export function Chip({ label, on, onPress, many, testID }: { label: string; on: boolean; onPress: () => void; many?: boolean; testID?: string }) {
  const z = useZ();
  return <Pressable testID={testID} accessibilityRole={many ? 'checkbox' : 'radio'} accessibilityState={{ checked: on }} onPress={onPress} style={({ pressed }) => [z.pill, on && z.pillOn, pressed && z.pressed]}><Txt role="bodyStrong" style={on ? z.onGreen : null}>{label}</Txt></Pressable>;
}
/** A real question people have, and its short answer in place. The source is named and can be opened. */
export function Ask({ ask, children, source, testID }: { ask: string; children: string; source?: { name: string; url: string }; testID?: string }) {
  const z = useZ(), c = useC(), [open, setOpen] = useState(false);
  return (
    <View>
      <Pressable testID={testID} accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen(!open)} style={({ pressed }) => [z.ask, pressed && z.pressed]}><Txt role="bodyStrong" style={z.askText}>{ask}</Txt><Icon name={open ? 'chevron-up' : 'chevron-down'} size={n.icon} color={c.green} /></Pressable>
      {open ? <View style={z.answer}><Txt role="body">{children}</Txt>{source ? <Pressable accessibilityRole="link" onPress={() => { void Linking.openURL(source.url); }} style={z.ask}><Txt role="body" style={z.askText}>{source.name}</Txt></Pressable> : null}</View> : null}
    </View>
  );
}
export function Field({ tall, ...props }: TextInputProps & { tall?: boolean }) {
  const z = useZ(), c = useC(), type = useInputType('body');
  return <View style={z.field}><TextInput {...type.scaling} placeholderTextColor={c.soft} {...props} multiline={tall} style={[type.style, z.input, tall && z.tallInput]} /></View>;
}
export function Switch({ on, onPress, label, testID }: { on: boolean; onPress: () => void; label: string; testID?: string }) {
  const z = useZ();
  return <Pressable testID={testID} accessibilityRole="switch" accessibilityLabel={label} accessibilityState={{ checked: on }} onPress={onPress} hitSlop={10} style={[z.switch, on && z.switchOn]}><View style={[z.knob, on && z.knobOn]} /></Pressable>;
}
