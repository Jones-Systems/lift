// Small parts shared by the screens of this area.
import { useState, type ReactNode } from 'react';
import { Image, View, useWindowDimensions } from 'react-native';
import { useForm } from '../../core/store';
import { Arrive, Button, Icon, Row, Rows, SheetBody, Stack, Tap, Txt, type IconName } from '../../kit';
import { makeStyles, size, space, useLook } from '../../look';
import type { Way } from './facts';
import { sizes, WIDE } from './tokens';

/* ---------------- questions people have ---------------- */

export type Question = { id: string; q: string; a: string; action?: string; onAction?: () => void };
/** Real questions. One opens at a time, right under its own words. */
export function Questions({ list }: { list: readonly Question[] }) {
  const [open, setOpen] = useState<string | null>(null), styles = useStyles();
  return <Rows>{list.map((x) => <View key={x.id}><Row testID={`ask-${x.id}`} title={x.q} open={open === x.id} onPress={() => setOpen(open === x.id ? null : x.id)} />
    {open === x.id ? <Arrive fast rise={-6} style={styles.answer}><Txt tone="soft">{x.a}</Txt>{x.action ? <Button small kind="quiet" testID={`ask-${x.id}-go`} label={x.action} onPress={x.onAction} style={styles.start} /> : null}</Arrive> : null}</View>)}</Rows>;
}
/** A short list with a mark at the start of each line. */
export function Points({ list, icon = 'check' }: { list: readonly string[]; icon?: IconName }) {
  const styles = useStyles();
  return <Stack gap="s8">{list.map((x) => <View key={x} style={styles.point}><Icon name={icon} tone="action" box={size.iconSmall} /><Txt style={styles.grow}>{x}</Txt></View>)}</Stack>;
}
/** Numbered steps to follow somewhere else, such as the phone's settings. */
export function Steps({ list }: { list: readonly string[] }) {
  const styles = useStyles();
  return <Stack gap="s12">{list.map((x, i) => <View key={x} accessible accessibilityLabel={`Step ${i + 1}, ${x}`} style={styles.point}><View style={styles.step}><Txt role="meta" digits>{`${i + 1}`}</Txt></View><Txt style={styles.grow}>{x}</Txt></View>)}</Stack>;
}
/** What happens on which day, on one line of time. */
export function Days({ list }: { list: readonly { when: string; what: string; now?: boolean }[] }) {
  const styles = useStyles();
  return <View>{list.map((x, i) => <View key={x.when} accessible accessibilityLabel={`${x.when}. ${x.what}`} style={styles.day}>
    {i < list.length - 1 ? <View style={styles.stem} /> : null}<View style={[styles.dot, x.now && styles.dotNow]} /><View style={styles.grow}><Txt role="bodyStrong">{x.when}</Txt><Txt tone="soft">{x.what}</Txt></View></View>)}</View>;
}

/** A sheet's words and buttons. The buttons stay in view, unless large text on a small phone would leave no room for the words. */
export function SheetPage({ children, footer, testID }: { children: ReactNode; footer?: ReactNode; testID?: string }) {
  const { roomy, short } = useLook(), flow = roomy && short;
  return <SheetBody testID={testID} footer={flow ? undefined : footer}>{children}{flow ? footer : null}</SheetBody>;
}

/* ---------------- the phone's own questions ---------------- */

/** Stands where the phone, Apple or another company shows its own question. Form never draws a copy of those. */
export function PhoneAsks({ who, asks, yes, no, onYes, onNo }: { who: string; asks: string; yes: string; no: string; onYes: () => void; onNo: () => void }) {
  const styles = useStyles();
  return <Arrive fast style={styles.phone}><Txt role="caption" tone="soft">{`Sample. ${who} shows its own question here.`}</Txt><Txt role="bodyStrong">{asks}</Txt>
    <Stack gap="s8"><Button small kind="quiet" testID="phone-yes" label={yes} onPress={onYes} style={styles.onPhone} /><Button small kind="quiet" testID="phone-no" label={no} onPress={onNo} style={styles.onPhone} /></Stack></Arrive>;
}

/* ---------------- signing in ---------------- */

const pictures = {
  apple: [require('./assets/apple-362.png'), require('./assets/apple-280.png')],
  google: [require('./assets/google-362.png'), require('./assets/google-280.png')],
  facebook: [require('./assets/facebook-362.png'), require('./assets/facebook-280.png')],
} as const;
const names = { apple: 'Continue with Apple', google: 'Continue with Google', facebook: 'Continue with Facebook' } as const;
/** Each company's own button, unchanged, and email for anyone who would rather not use them. */
export function SignIn() {
  const { go } = useForm(), { width } = useWindowDimensions(), styles = useStyles(), narrow = width - size.gutter * 2 < WIDE;
  return <Stack gap="s12">{(['apple', 'google', 'facebook'] as const).map((way) => <Tap key={way} testID={`sign-in-${way}`} label={names[way]} onPress={() => go('sign-in', { way })}><Image accessible={false} source={pictures[way][narrow ? 1 : 0]} resizeMode="contain" style={styles.signIn} /></Tap>)}
    <Button kind="plain" testID="sign-in-email" label="Use email instead" onPress={() => go('sign-in', { way: 'email' satisfies Way })} /></Stack>;
}
/** A soft panel in the app's one calm color. */
export const Calm = ({ children, testID }: { children: ReactNode; testID?: string }) => <View testID={testID} style={useStyles().calm}>{children}</View>;

const useStyles = makeStyles(({ c }) => ({
  grow: { flex: 1, minWidth: 0 }, start: { alignSelf: 'flex-start' }, answer: { paddingHorizontal: space.s16, paddingBottom: space.s16, gap: space.s12 }, point: { flexDirection: 'row', gap: space.s12, alignItems: 'center' },
  step: { ...sizes.step, backgroundColor: c.chosen, alignItems: 'center', justifyContent: 'center' },
  day: { flexDirection: 'row', gap: space.s12, paddingBottom: space.s16 }, dot: { ...sizes.dot, marginTop: space.s4, backgroundColor: c.stageDeep }, dotNow: { backgroundColor: c.action }, stem: { position: 'absolute', ...sizes.stem, backgroundColor: c.stageDeep },
  phone: { gap: space.s12, padding: space.s16, borderRadius: size.card, backgroundColor: c.quiet, borderWidth: size.line, borderColor: c.line }, onPhone: { backgroundColor: c.panel },
  signIn: { width: '100%', ...sizes.signIn }, calm: { backgroundColor: c.stage, borderRadius: size.radius, padding: space.s20, gap: space.s12 },
}));
