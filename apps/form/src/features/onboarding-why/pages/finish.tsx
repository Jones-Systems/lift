// Keeping the plan, and the gentle way in. Nothing here starts a workout by itself: opening it unfolds a sheet
// that names the workout and lists what is in it, and only "Yes, start it" goes further.
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AnswerCard, PaperButton, T, useBook } from '../kit';
import { buildPlan, DAY_KEYS, DAY_NAMES, defaults } from '../model';
import { MorningCard } from '../scenes/endingParts';
import { Sticker } from '../stickers';
import { cut, geo, move, paint, sp } from '../tokens';
import { setsLine, shownMoves } from './plan';
import { Question } from './questions';
import type { PageProps } from './index';

export function SavePage({ answers, update, go }: PageProps) {
  const [choice, setChoice] = useState<string | null>(null);
  // Arriving from "I already have an account" on the cover: there is no plan yet, so this page signs in instead.
  const returning = answers.goals.length === 0;
  const next = () => go(returning ? 'goal' : 'first');
  return (
    <>
      {returning ? <Question title="Welcome back." note="Sign in, and your plan and history come with you." />
        : <Question title="Keep your plan safe." note="Saving creates your account, so your plan and history follow you. Until then, your answers stay on this phone." />}
      {answers.areas.length && !returning ? (
        <AnswerCard multi title="Save what I need to be careful with, too" detail="form keeps it privately in your account to prepare and explain your training choices. It isn’t advertised with, sold or shared. It doesn’t provide medical clearance."
          on={answers.keepHealth} testID="why-consent" onPress={() => update({ keepHealth: !answers.keepHealth })} />
      ) : null}
      {choice ? <T accessibilityLiveRegion="polite" testID="why-save-note">{choice}</T> : null}
      <PaperButton label={choice ? (returning ? 'Make a new plan' : 'Continue') : 'Continue with Apple'} testID="why-apple"
        onPress={() => (choice ? next() : setChoice(`Sign in with Apple would open here. This is a preview, so ${returning ? 'no account was opened' : 'nothing was created'}.`))} />
      {choice ? null : <PaperButton kind="plain" label="Continue with email" testID="why-email"
        onPress={() => setChoice(returning ? 'Email sign-in would open here. This is a preview, so no account was opened.' : 'Email sign-up would open here. This is a preview, so nothing was created.')} />}
      {choice && returning ? null : <PaperButton kind="quiet" label="Not now" onPress={next} testID="why-later" />}
    </>
  );
}

type Ending = 'started' | 'later';

export function FirstPage({ answers, go, restart }: PageProps) {
  const book = useBook();
  const plan = useMemo(() => buildPlan(answers), [answers]);
  const moves = shownMoves(plan, answers);
  const [asking, setAsking] = useState(false);
  const [ending, setEnding] = useState<Ending | null>(null);
  const { width } = useWindowDimensions();
  const opener = moves[0];
  const chosen = defaults(answers).days;
  const firstDay = DAY_KEYS.find((day) => chosen.includes(day));
  if (ending) {
    const later = firstDay && !plan.onHold ? `Your first day is ${DAY_NAMES[firstDay]}, and nothing starts without you. ` : '';
    return (
      <>
        <MorningCard goals={answers.goals} width={Math.min(width, geo.maxWidth) - geo.gutter * 2} />
        <Question title={ending === 'started' ? 'Your workout would open here.' : 'See you soon.'} note={`${ending === 'later' ? later : ''}This is where the preview ends. Nothing was started, saved or sent.`} />
        <PaperButton kind="plain" label="Look at my plan again" onPress={() => go('plan')} testID="why-again" />
        <PaperButton kind="quiet" label="Start again from the beginning" onPress={restart} testID="why-restart" />
      </>
    );
  }
  return (
    <>
      <Question title="Ready when you are." note={plan.onHold ? 'Your plan is here to read. Starting waits until you’ve been seen.' : 'Nothing has started, and nothing will until you say so.'} />
      {opener && !plan.onHold && book.height > geo.shortFooter ? (
        <View style={[s.opener, cut.b, { borderColor: book.easy ? book.ink : paint.clear }]} testID="why-first-up">
          <View style={s.openerMark}><Sticker id={opener.sticker} size={OPENER} /></View>
          <View style={s.flex}><T role="small">{`${plan.minutes} minutes, starting with`}</T><T role="strong">{opener.name}</T></View>
        </View>
      ) : null}
      {plan.onHold ? null : <PaperButton label="Open my first workout" onPress={() => setAsking(true)} testID="why-open-workout" />}
      <PaperButton kind="plain" label="Read the plan again" onPress={() => go('plan')} testID="why-read-plan" />
      <PaperButton kind="quiet" label="Not today" onPress={() => setEnding('later')} testID="why-not-today" />
      <ConfirmSheet visible={asking} onClose={() => setAsking(false)} title={`Start ${plan.name}?`} note={`${plan.minutes} minutes, ${moves.length} movements. It begins when you say yes.`} onYes={() => { setAsking(false); setEnding('started'); }}>
        {moves.map((item) => (
          <View key={item.id} style={s.item}>
            <View style={s.itemMark}><Sticker id={item.sticker} size={sp.s40} /></View>
            <View style={s.flex}><T role="strong">{item.name}</T><T role="small" tone="soft">{setsLine(item)}</T></View>
          </View>
        ))}
      </ConfirmSheet>
    </>
  );
}

/** The last question before anything begins. It swings up from the bottom edge and always offers "Not yet" beside "Yes". */
function ConfirmSheet({ visible, onClose, onYes, title, note, children }: { visible: boolean; onClose: () => void; onYes: () => void; title: string; note: string; children: ReactNode }) {
  if (!visible) return null;
  return (
    <Modal visible transparent animationType="none" onRequestClose={onClose}>
      <Sheet onClose={onClose} onYes={onYes} title={title} note={note}>{children}</Sheet>
    </Modal>
  );
}
function Sheet({ onClose, onYes, title, note, children }: { onClose: () => void; onYes: () => void; title: string; note: string; children: ReactNode }) {
  const book = useBook();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const v = useSharedValue(book.reduce ? 1 : 0);
  useEffect(() => { v.value = book.reduce ? 1 : withSpring(1, move.flap); }, [book.reduce, v]);
  const swing = useAnimatedStyle(() => ({ transform: [{ perspective: move.perspective }, { rotateX: `${(1 - v.value) * -80}deg` }] }));
  // With very large words on a short phone the buttons travel with the list, so the list is never squeezed away.
  const loose = book.large && height < geo.shortWindow;
  const short = height < geo.shortFooter && !book.large;
  const buttons = (
    <View style={short ? s.sheetRow : s.sheetButtons}>
      <View style={short ? s.flex : null}><PaperButton label="Yes, start it" onPress={onYes} testID="why-start" /></View>
      <PaperButton kind="quiet" label="Not yet" onPress={onClose} testID="why-not-yet" />
    </View>
  );
  return (
    <View style={s.modal}>
      <Pressable style={s.flex} accessibilityRole="button" accessibilityLabel="Not yet" onPress={onClose} />
      <Reanimated.View style={[s.sheet, { paddingBottom: insets.bottom + sp.s10, borderColor: book.ink, borderWidth: book.easy ? geo.stroke : 0 }, swing]} testID="why-confirm" accessibilityViewIsModal>
        <ScrollView style={s.sheetScroll} contentContainerStyle={s.sheetList} bounces={false}>
          <T role="display" accessibilityRole="header">{title}</T>
          <T tone="soft">{note}</T>
          {children}
          {loose ? buttons : null}
        </ScrollView>
        {loose ? null : buttons}
      </Reanimated.View>
    </View>
  );
}

const OPENER = 60;

const s = StyleSheet.create({
  flex: { flex: 1 },
  opener: { flexDirection: 'row', alignItems: 'center', gap: sp.s14, paddingHorizontal: sp.s16, paddingVertical: sp.s10, marginTop: sp.s4, backgroundColor: paint.plans, borderWidth: geo.hair, boxShadow: '0 1px 2px #193d3824' },
  openerMark: { marginTop: -sp.s20, marginLeft: -sp.s4 },
  item: { flexDirection: 'row', alignItems: 'center', gap: sp.s12, minHeight: geo.tap },
  itemMark: { width: sp.s48, alignItems: 'center' },
  modal: { flex: 1, backgroundColor: paint.scrim, justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: paint.white, borderTopLeftRadius: sp.s28, borderTopRightRadius: sp.s40, paddingHorizontal: geo.gutter, paddingTop: sp.s24, gap: sp.s12, maxHeight: geo.sheetMax,
    width: '100%', maxWidth: geo.maxWidth, alignSelf: 'center', transformOrigin: 'bottom', boxShadow: '0 -4px 0 #193d3814, 0 -14px 34px #193d3833',
  },
  sheetScroll: { flexGrow: 0, flexShrink: 1 },
  sheetList: { gap: sp.s6 },
  sheetRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: sp.s4, paddingTop: sp.s4 },
  sheetButtons: { gap: sp.s4, paddingTop: sp.s4 },
});
