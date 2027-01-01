// What the coach knows about you, in your own words, and the page where health and movement are confirmed. Both are made
// of the same rows, and you can keep talking or typing from here: "no, it's my left knee" works anywhere.
import { useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { t } from '../../variants/a/theme';
import { k, skin } from '../../variants/d/tokens';
import { Link, NoticePill, Push, Rise, RoundButton, Txt } from '../../variants/d/ui';
import { passedRows, reworded, rowsOf, type Row } from './about';
import { settle, type Session } from './coach';
import { MOVES, MOVE_NAME, TOPICS, TOPIC_NAME, list, needsClearing, topicDone, topicsLeft, waiting, type Known, type Topic } from './model';
import { AboutRow, Part } from './parts';
import { c } from './tokens';

export type Edited = (next: Session, said: string) => void;
type Common = { session: Session; top: number; onChange: Edited; /** What just changed, with its Undo. */ notice: string | null; onUndo: () => void };

function Rows({ rows, session, openId, setOpen, onChange }: { rows: readonly Row[]; session: Session; openId: string | null; setOpen: (id: string | null) => void; onChange: Edited }) {
  const pick = (row: Row, next: Known, done = false) => { onChange({ ...settle(session, next), past: session }, done ? `Removed: ${row.title.toLowerCase()}.` : 'Changed.'); if (done) setOpen(null); };
  return <>{rows.map((row, i) => (
    <AboutRow key={row.id} row={row} known={session.known} open={openId === row.id} last={i === rows.length - 1} onOpen={() => setOpen(row.id)} onClose={() => setOpen(null)}
      onWords={(words) => { const r = reworded(session, row, words); if (r.understood) onChange(r.session, 'Changed.'); return r.understood; }}
      onPick={(next) => pick(row, next)} onRemove={(next) => pick(row, next, true)} />
  ))}</>;
}

export function AboutYou({ session, top, focus, inApp, notice, onUndo, onChange, onClose }: Common & { /** The row to open with. */ focus?: string | null; /** Opened from the app's Coach tab, after the first plan. */ inApp?: boolean; onClose: () => void }) {
  const { known, units } = session, rows = [...rowsOf(known, units), ...passedRows(known)], [openId, setOpen] = useState<string | null>(rows.some((r) => r.id === focus) ? focus ?? null : null);
  const scroll = useRef<ScrollView | null>(null), jumped = useRef(false), left = topicsLeft(known), some = TOPICS.filter((x) => rows.some((r) => r.topic === x)), bare = TOPICS.filter((x) => !rows.some((r) => r.topic === x));
  return (
    <ScrollView ref={scroll} style={s.fill} contentContainerStyle={[s.page, { paddingTop: top + t.space.s4 }]} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} testID="on20-about-page">
      <View style={s.head}><RoundButton tone="quiet" icon="chevron-left" label={inApp ? 'Back to your coach' : 'Back to the conversation'} onPress={onClose} testID="on20-about-close" /></View>
      <Txt role="pageTitle" accessibilityRole="header">{known.name ? `About you, ${known.name}` : 'About you'}</Txt>
      <Txt role="body" style={s.soft}>{rows.length ? 'This is what I’ve understood, and what it does to your plan. Your own words are marked. Tap anything to change it.' : 'Nothing yet. As we talk, this page fills in with what you’ve told me.'}</Txt>
      {notice ? <Rise key={notice} style={s.gap}><NoticePill text={notice} undo onUndo={onUndo} testID="on20-changed" /></Rise> : null}
      {some.map((topic) => (
        <View key={topic} onLayout={(e) => { if (!jumped.current && focus && rows.some((r) => r.id === focus && r.topic === topic)) { jumped.current = true; scroll.current?.scrollTo({ y: e.nativeEvent.layout.y, animated: false }); } }}>
          <Part title={TOPIC_NAME[topic]} aside={topicDone(topic, known) ? undefined : 'More to ask'}><Rows rows={rows.filter((r) => r.topic === topic)} session={session} openId={openId} setOpen={setOpen} onChange={onChange} /></Part>
        </View>
      ))}
      {bare.length && !inApp ? <Part title="Still to come"><Txt role="body" style={[s.soft, s.gapSmall]}>{`${list(bare.map((x) => TOPIC_NAME[x]))}.`}</Txt></Part> : null}
      {!inApp ? <Push tone="quiet" label={left.length ? 'Carry on' : 'Back'} onPress={onClose} style={s.end} testID="on20-carry-on" /> : null}
    </ScrollView>
  );
}

/** Before any plan: everything about health and movement, shown back and confirmed by hand. */
export function Review({ session, top, notice, onUndo, onChange, onBack, onConfirm, onUrgent }: Common & { onBack: () => void; onConfirm: () => void; onUrgent: () => void }) {
  const { known, units } = session, rows = [...rowsOf(known, units), ...passedRows(known)], [openId, setOpen] = useState<string | null>(null), of = (x: Topic) => rows.filter((r) => r.topic === x);
  const unsaid = MOVES.filter((m) => !known.limits[m]), stuck = known.unclear.length > 0, open = known.sore.some((x) => x.worse === null) || (needsClearing(known) && known.cleared === null), hold = needsClearing(known), care = waiting(known).length > 0;
  return (
    <ScrollView style={s.fill} contentContainerStyle={[s.page, { paddingTop: top + t.space.s4 }]} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} testID="on20-review-page">
      <View style={s.head}><RoundButton tone="quiet" icon="chevron-left" label="Back to the conversation" onPress={onBack} testID="on20-review-back" /></View>
      <Txt role="pageTitle" accessibilityRole="header">Is this right?</Txt>
      <Txt role="body" style={s.soft}>Your plan is built around these two things, so please check them. Tap anything to change it, or just tell me.</Txt>
      {notice ? <Rise key={notice} style={s.gap}><NoticePill text={notice} undo onUndo={onUndo} testID="on20-changed" /></Rise> : null}
      <Part title={TOPIC_NAME.health}>
        {of('health').length ? <Rows rows={of('health')} session={session} openId={openId} setOpen={setOpen} onChange={onChange} /> : <Txt role="body" style={[s.soft, s.gapSmall]}>You haven’t told me anything about your health, so I can’t allow for it. If you have a condition, pain or an injury, ask a doctor or nurse before you start.</Txt>}
      </Part>
      <Part title={TOPIC_NAME.moves}>
        <Rows rows={of('moves')} session={session} openId={openId} setOpen={setOpen} onChange={onChange} />
        {unsaid.length ? <Txt role="body" style={[s.soft, s.gapSmall]}>{`Not said: ${list(unsaid.map((m) => MOVE_NAME[m].toLowerCase()))}. I’ll be careful with ${unsaid.length > 1 ? 'these' : 'this'}.`}</Txt> : null}
      </Part>
      <View style={s.end}>
        {hold || care ? <Txt role="body" style={s.hold}>{hold ? 'I’ll make your plan now, and it will wait until your doctor or nurse has agreed.' : 'The movements that need checking first will stay out of your plan until you tell me they’re fine.'}</Txt> : null}
        {stuck || open ? <Txt role="body" accessibilityLiveRegion="polite" style={s.hold}>{stuck ? 'There’s something above I didn’t understand. Please say it another way, or remove it, so I’m not guessing.' : 'One of these still needs an answer. Tap it to choose.'}</Txt> : null}
        <Push label="Yes, this is right" disabled={stuck || open} onPress={onConfirm} testID="on20-confirm" />
        <Link label="There’s something else to tell you" onPress={onBack} style={s.centre} testID="on20-more" />
        <Link label="When to get help now" onPress={onUrgent} style={s.centre} />
        <Txt role="meta" style={[s.soft, s.note]}>form is not a doctor and can’t check symptoms.</Txt>
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 }, page: { paddingHorizontal: k.gutter, paddingBottom: t.space.s32, gap: t.space.s4 }, soft: { color: skin.soft }, head: { flexDirection: 'row', minHeight: c.backTop, alignItems: 'center' }, gap: { marginTop: t.space.s12 }, gapSmall: { marginTop: t.space.s8 }, end: { marginTop: t.space.s24, gap: t.space.s8 }, centre: { alignSelf: 'center' }, hold: { color: skin.ink }, note: { textAlign: 'center' },
});
