// What the coach knows about you, in your own words, and the page where health and movement are confirmed. Both are made
// of the same rows, and you can keep talking or typing from here: "no, it's my left knee" works anywhere. Afterwards
// the app keeps it on its own page, What Coach knows about you.
import { useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { Button, IconButton, Rows, Txt } from '../../kit';
import { makeStyles, size, space } from '../../look';
import { passedRows, reworded, rowsOf, type Row } from './about';
import { settle, type Session } from './coach';
import { MOVES, MOVE_NAME, TOPICS, TOPIC_NAME, list, needsClearing, topicDone, topicsLeft, waiting, type Known, type Topic } from './model';
import { AboutRow, Changed, Clock, Part } from './parts';

export type Edited = (next: Session, said: string) => void;
type Common = { session: Session; top: number; onChange: Edited; /** What just changed, with its Undo. */ notice: string | null; onUndo: () => void };

function List({ rows, session, openId, setOpen, onChange }: { rows: readonly Row[]; session: Session; openId: string | null; setOpen: (id: string | null) => void; onChange: Edited }) {
  const pick = (row: Row, next: Known, done = false) => { onChange({ ...settle(session, next), past: session }, done ? `Removed: ${row.title.toLowerCase()}.` : 'Changed.'); if (done) setOpen(null); };
  return <Rows>{rows.map((row) => <AboutRow key={row.id} row={row} known={session.known} open={openId === row.id} onOpen={() => setOpen(row.id)} onClose={() => setOpen(null)}
    onWords={(words) => { const r = reworded(session, row, words); if (r.understood) onChange(r.session, 'Changed.'); return r.understood; }} onPick={(next) => pick(row, next)} onRemove={(next) => pick(row, next, true)} />)}</Rows>;
}
/** Everything known, by subject. */
export function AboutList({ session, focus, onChange, onFocusAt, asking }: { session: Session; /** The row to open with. */ focus?: string | null; onChange: Edited; onFocusAt?: (y: number) => void; /** The first conversation is still going on. */ asking?: boolean }) {
  const s = useStyles(), { known, units } = session, rows = [...rowsOf(known, units), ...passedRows(known)], [openId, setOpen] = useState<string | null>(rows.some((r) => r.id === focus) ? focus ?? null : null), jumped = useRef(false);
  const some = TOPICS.filter((x) => rows.some((r) => r.topic === x)), bare = TOPICS.filter((x) => !rows.some((r) => r.topic === x));
  return <View>
    {some.map((topic) => <View key={topic} onLayout={(e) => { if (!jumped.current && focus && rows.some((r) => r.id === focus && r.topic === topic)) { jumped.current = true; onFocusAt?.(e.nativeEvent.layout.y); } }}>
      <Part title={TOPIC_NAME[topic]} aside={asking && !topicDone(topic, known) ? 'More to ask' : undefined}><List rows={rows.filter((r) => r.topic === topic)} session={session} openId={openId} setOpen={setOpen} onChange={onChange} /></Part>
    </View>)}
    {bare.length && asking ? <Part title="Still to come"><Txt tone="soft">{`${list(bare.map((x) => TOPIC_NAME[x]))}.`}</Txt></Part> : null}
    <View style={s.end} />
  </View>;
}
export const ABOUT_LINE = 'This is what I’ve understood, and what it does to your plan. Your own words are marked. Tap anything to change it.';

export function AboutYou({ session, top, focus, notice, onUndo, onChange, onClose }: Common & { focus?: string | null; onClose: () => void }) {
  const s = useStyles(), { known } = session, scroll = useRef<ScrollView | null>(null), list0 = useRef(0), any = rowsOf(known, session.units).length + passedRows(known).length > 0;
  return <View style={s.fill}><ScrollView ref={scroll} style={s.fill} contentContainerStyle={[s.page, { paddingTop: top + space.s4 }]} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} testID="on20-about-page">
    <IconButton icon="chevron-left" label="Back to the conversation" onPress={onClose} testID="on20-about-close" />
    <Txt role="pageTitle" accessibilityRole="header" style={s.title}>{known.name ? `About you, ${known.name}` : 'About you'}</Txt>
    <Txt tone="soft">{any ? ABOUT_LINE : 'Nothing yet. As we talk, this page fills in with what you’ve told me.'}</Txt>
    {notice ? <Changed text={notice} onUndo={onUndo} /> : null}
    <View onLayout={(e) => { list0.current = e.nativeEvent.layout.y; }}><AboutList session={session} focus={focus} onChange={onChange} asking onFocusAt={(y) => setTimeout(() => scroll.current?.scrollTo({ y: list0.current + y, animated: false }), 0)} /></View>
    <Button kind="quiet" label={topicsLeft(known).length ? 'Carry on' : 'Back'} onPress={onClose} testID="on20-carry-on" />
  </ScrollView><Clock top={top} /></View>;
}

/** Before any plan: everything about health and movement, shown back and confirmed by hand. */
export function Review({ session, top, notice, onUndo, onChange, onBack, onConfirm, onUrgent }: Common & { onBack: () => void; onConfirm: () => void; onUrgent: () => void }) {
  const s = useStyles(), { known, units } = session, rows = [...rowsOf(known, units), ...passedRows(known)], [openId, setOpen] = useState<string | null>(null), of = (x: Topic) => rows.filter((r) => r.topic === x), lists = { session, openId, setOpen, onChange };
  const unsaid = MOVES.filter((m) => !known.limits[m]), stuck = known.unclear.length > 0, open = known.sore.some((x) => x.worse === null) || (needsClearing(known) && known.cleared === null), hold = needsClearing(known), care = waiting(known).length > 0;
  return <View style={s.fill}><ScrollView style={s.fill} contentContainerStyle={[s.page, { paddingTop: top + space.s4 }]} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} testID="on20-review-page">
    <IconButton icon="chevron-left" label="Back to the conversation" onPress={onBack} testID="on20-review-back" />
    <Txt role="pageTitle" accessibilityRole="header" style={s.title}>Is this right?</Txt>
    <Txt tone="soft">Your plan is built around these two things, so please check them. Tap anything to change it, or just tell me.</Txt>
    {notice ? <Changed text={notice} onUndo={onUndo} /> : null}
    <Part title={TOPIC_NAME.health}>{of('health').length ? <List rows={of('health')} {...lists} /> : <Txt tone="soft">You haven’t told me anything about your health, so I can’t allow for it. If you have a condition, pain or an injury, ask a doctor or nurse before you start.</Txt>}</Part>
    <Part title={TOPIC_NAME.moves}>{of('moves').length ? <List rows={of('moves')} {...lists} /> : null}{unsaid.length ? <Txt tone="soft">{`Not said: ${list(unsaid.map((m) => MOVE_NAME[m].toLowerCase()))}. I’ll be careful with ${unsaid.length > 1 ? 'these' : 'this'}.`}</Txt> : null}</Part>
    <View style={s.ends}>
      {hold || care ? <Txt tone="care">{hold ? 'I’ll make your plan now, and it will wait until your doctor or nurse has agreed.' : 'The movements that need checking first will stay out of your plan until you tell me they’re fine.'}</Txt> : null}
      {stuck || open ? <Txt tone="care" accessibilityLiveRegion="polite">{stuck ? 'There’s something above I didn’t understand. Please say it another way, or remove it, so I’m not guessing.' : 'One of these still needs an answer. Tap it to choose.'}</Txt> : null}
      <Button label="Yes, this is right" disabled={stuck || open} onPress={onConfirm} testID="on20-confirm" />
      <Button small kind="plain" label="When to get help now" onPress={onUrgent} />
      <Txt role="meta" tone="soft" style={s.note}>Form is not a doctor and can’t check symptoms.</Txt>
    </View>
  </ScrollView><Clock top={top} /></View>;
}
const useStyles = makeStyles(() => ({ fill: { flex: 1 }, page: { paddingHorizontal: size.gutter, paddingBottom: space.s24, gap: space.s4 }, title: { marginTop: space.s4 }, end: { minHeight: space.s24 }, ends: { marginTop: space.s24, gap: space.s12 }, note: { textAlign: 'center' } }));
