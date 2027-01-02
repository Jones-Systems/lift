// The questions between the pictures. Each fills the page with its own color: a large question, then large answers near the thumb.
import type { ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { Arrive, Button, Chip, Chips, Icon, Tap, Txt } from '../../whole/kit';
import type { Place } from '../../whole/core/care';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { useSpot } from '../../whole/place';
import { places } from '../before';
import { field, unsure } from '../tokens';
import { stood } from './moves';
import { Bar, Shot, type Top } from './parts';
import { at } from './tokens';

export type Reply = { testID: string; label: string; sub?: string; /** `main` is the one most people want; `unsure` can't be told. */ look?: 'main' | 'unsure' | 'stop'; onPress: () => void };
/** One question and its answers. Tapping an answer moves on. */
export function Ask({ testID, step = '', tone, title, line, replies, across, tall, person, children, ...top }: Top & {
  testID: string; step?: string; tone: keyof typeof field; title: string; line?: string; replies: readonly Reply[]; /** Answers of a word or two stand beside each other. */ across?: boolean; /** The answers share the page: read from a step away. */ tall?: boolean; /** Someone stands beside the question. */ person?: string; children?: ReactNode;
}) {
  const styles = useStyles(), spot = useSpot(), { roomy, short } = useLook(), beside = person && !roomy && !short;
  return <View testID={testID} style={[styles.page, { backgroundColor: field[tone] }]}>
    <ScrollView testID={`${testID}-scroll`} contentContainerStyle={[styles.scroll, { paddingTop: spot.top + size.target + space.s16, paddingBottom: spot.bottom + space.s8 }]}>
      <Arrive key={step} style={styles.fillUp}>
        <View style={[!tall && styles.top, beside && styles.beside]}><View style={[styles.words, beside && styles.half]}><Txt role={beside ? 'pageTitle' : 'display'} accessibilityRole="header">{title}</Txt>{line ? <Txt>{line}</Txt> : null}</View>{beside ? <View style={styles.person}><Shot bare id={person} phase={0.001} /></View> : null}</View>
        {children}
        <View style={[styles.replies, tall && styles.fillUp, across && !roomy && styles.across]}>{replies.map((r) => <Tap key={r.testID} testID={r.testID} label={[r.label, r.sub].filter(Boolean).join('. ')} onPress={r.onPress} style={[styles.reply, tall && styles.fillUp, across && !roomy && styles.narrow, r.look === 'main' && styles.main, r.look === 'stop' && styles.stop, r.look === 'unsure' && unsure]}>
          <Txt role={tall ? 'pageTitle' : 'sectionTitle'} tone={r.look === 'main' ? 'onAction' : r.look === 'stop' ? 'stop' : 'ink'} style={across && !roomy ? styles.center : undefined}>{r.label}</Txt>{r.sub ? <Txt role="meta" tone={r.look === 'main' ? 'onAction' : 'soft'}>{r.sub}</Txt> : null}</Tap>)}</View>
      </Arrive>
    </ScrollView><Bar {...top} /></View>;
}
/** Where it hurts: someone standing, with the parts from top to bottom beside them. No color goes on the body. */
export function Spots({ testID, title, line, on, onPick, many, name, next, footer, ...top }: Top & { testID: string; title: string; line?: string; on: readonly Place[]; onPick: (id: Place) => void; /** More than one. */ many?: boolean; /** Starts every test name. */ name: string; next: ReactNode; footer?: ReactNode }) {
  const styles = useStyles(), spot = useSpot(), { roomy, short } = useLook(), plain = roomy || short, role = many ? 'checkbox' as const : 'radio' as const;
  return <View testID={testID} style={[styles.page, { backgroundColor: field.room }]}>
    <ScrollView testID={`${testID}-scroll`} contentContainerStyle={[styles.scroll, { paddingTop: spot.top + size.target + space.s12, paddingBottom: space.s12 }]}>
      <Arrive style={styles.fill}><View style={styles.words}><Txt role="pageTitle" accessibilityRole="header">{title}</Txt>{line ? <Txt>{line}</Txt> : null}</View>
        {plain ? <Chips label={title}>{places.map((x) => <Chip key={x.id} role={role} testID={`${name}-${x.id}`} label={x.name} on={on.includes(x.id)} onPress={() => onPick(x.id)} />)}</Chips>
          : <View style={styles.body}><View style={styles.stand}><Shot bare id={stood('aside')} phase={0.001} label="Someone standing" /></View>
            <View style={styles.list}>{places.map((x) => { const yes = on.includes(x.id); return <Tap key={x.id} role={role} testID={`${name}-${x.id}`} label={x.name} chosen={yes} onPress={() => onPick(x.id)} style={[styles.part, yes && styles.main]}><Txt role="bodyStrong" tone={yes ? 'onAction' : 'ink'} style={styles.fill}>{x.name}</Txt>{yes ? <Icon name="check" tone="onAction" box={size.iconSmall} /> : null}</Tap>; })}</View></View>}
        {footer}</Arrive>
    </ScrollView><View style={[styles.foot, { paddingBottom: spot.bottom }]}>{next}</View><Bar {...top} /></View>;
}
/** In view for as long as someone is moving, at every text size. */
export const Hurts = ({ onPress }: { onPress: () => void }) => <Button kind="plain" small testID="way-hurt" label="Something hurts" onPress={onPress} style={at.way} />;
/** It hurts, they can't, or they'd rather not. With large text the first is pinned by the screen, and these two follow the words. */
export function Ways({ onHurt, onCant, onSkip }: { onHurt: () => void; onCant: () => void; onSkip: () => void }) {
  const styles = useStyles(), { roomy } = useLook();
  return <View style={styles.ways}>{roomy ? null : <Hurts onPress={onHurt} />}<Button kind="plain" small testID="way-cant" label="I can’t" onPress={onCant} style={at.way} /><Button kind="plain" small testID="way-skip" label="Skip" spoken="I’d rather not do this one. Skip it" onPress={onSkip} style={at.way} /></View>;
}
const useStyles = makeStyles(({ c }) => ({
  page: { flex: 1 }, fill: { flex: 1 }, fillUp: { flexGrow: 1 }, scroll: { flexGrow: 1, paddingHorizontal: size.gutter }, top: { flexGrow: 1 }, beside: { flexDirection: 'row' }, half: { flex: 1.15, justifyContent: 'center' }, person: { flex: 1, marginRight: -size.gutter, minHeight: at.person }, words: { gap: space.s12, paddingBottom: space.s16 },
  replies: { gap: space.s8 }, across: { flexDirection: 'row' }, reply: { ...at.reply, backgroundColor: c.panel, justifyContent: 'center' }, narrow: { ...at.halfWide, ...at.replyNarrow }, main: { backgroundColor: c.action }, stop: { backgroundColor: c.stopSoft }, center: { textAlign: 'center' as const },
  body: { flexDirection: 'row', flexGrow: 1 }, stand: { flex: 1, marginLeft: -size.gutter, minHeight: at.person }, list: { flex: 1.2, gap: space.s4, justifyContent: 'center' }, part: { ...at.part, backgroundColor: c.panel, flexDirection: 'row', alignItems: 'center' }, foot: { paddingHorizontal: size.gutter, paddingTop: space.s8, gap: space.s4 }, ways: { flexDirection: 'row', justifyContent: 'space-between' },
}));
