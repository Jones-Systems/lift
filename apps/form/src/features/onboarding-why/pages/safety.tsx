// Being careful. Calm pages: plain words, no jokes, and the live flow's safety wording kept as it is.
import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { AnswerCard, Chip, PaperButton, T, useBook } from '../kit';
import { AREAS, areasPhrase, toggleArea, type Worsening } from '../model';
import { geo, paint, sp } from '../tokens';
import { Question } from './questions';
import type { PageProps } from './index';

export function CarefulPage({ answers, update }: PageProps) {
  return (
    <>
      <Question title="Anything to be careful about?" note="Old injuries, sore spots or surgeries. This isn’t a diagnosis." />
      <View style={s.chips}>
        {AREAS.map((area, i) => <Chip key={area.key} index={i} label={area.label} on={answers.areas.includes(area.key)} testID={`why-area-${area.key}`} onPress={() => update(toggleArea(answers, area.key))} />)}
        <Chip index={1} label="Nothing right now" on={answers.areasNone} testID="why-area-none" onPress={() => update({ areasNone: !answers.areasNone, areas: [], worsening: null })} />
      </View>
    </>
  );
}

const CHECKS: readonly { id: Worsening; title: string }[] = [
  { id: 'no', title: 'No, it’s been like this a while' }, { id: 'yes', title: 'Yes' }, { id: 'unsure', title: 'Not sure' },
];

export function CheckPage({ answers, update }: PageProps) {
  const phrase = areasPhrase(answers.areas);
  return (
    <>
      <Question title="Is any of it new, severe or getting worse?" note={`${phrase ? `About your ${phrase}. ` : ''}If it is, we’ll suggest getting it checked first.`} />
      <View style={s.stack} accessibilityRole="radiogroup">
        {CHECKS.map((item, i) => <AnswerCard key={item.id} index={i} title={item.title} on={answers.worsening === item.id} testID={`why-check-${item.id}`} onPress={() => update({ worsening: item.id })} />)}
      </View>
    </>
  );
}

export function PausePage({ answers }: PageProps) {
  const [urgent, setUrgent] = useState(false);
  return (
    <>
      <Question title="Let’s get that checked first." />
      <T testID="why-pause-text">{`New, severe or worsening pain should be checked by a clinician before you train it. Until then, skip movements that load your ${areasPhrase(answers.areas) || 'sore area'}.`}</T>
      <T>You can still see your plan. We’ll leave those movements out, and it won’t offer to start until you tell us you’ve been seen.</T>
      <PaperButton kind="plain" label="When to get urgent care" onPress={() => setUrgent(true)} testID="why-urgent" />
      <UrgentCare visible={urgent} onClose={() => setUrgent(false)} />
    </>
  );
}

const RED_FLAGS = [
  'Chest pain or pressure, severe or unusual shortness of breath, or fainting',
  'Sudden weakness or numbness in your face, arm or leg, or trouble speaking',
  'New numbness around your groin or buttocks, or new bladder or bowel problems',
  'Severe or unexpected muscle pain, marked weakness, or dark tea- or cola-colored urine',
  'A limb that looks deformed, or is cold, pale or numb',
] as const;

function UrgentCare({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const book = useBook();
  if (!visible) return null;
  return (
    <Modal visible transparent animationType={book.reduce ? 'none' : 'slide'} onRequestClose={onClose}>
      <View style={s.modal}>
        <Pressable style={s.flex} accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} />
        <View style={s.sheet} testID="why-urgent-sheet" accessibilityViewIsModal>
          <ScrollView contentContainerStyle={s.stack}>
            <T role="display" accessibilityRole="header">Get help now</T>
            <T>Stop exercising and call 911 or go to an emergency department if you have any one of these:</T>
            {RED_FLAGS.map((flag) => <View key={flag} style={s.bullet}><View style={[s.bulletMark, { backgroundColor: paint.tomato }]} /><T style={s.flex}>{flag}</T></View>)}
            <T role="small" tone="soft">Form can’t assess symptoms. If you’re unsure, contact a clinician.</T>
          </ScrollView>
          <PaperButton label="Close" onPress={onClose} testID="why-urgent-close" />
        </View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  stack: { gap: sp.s10 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: sp.s8 },
  modal: { flex: 1, backgroundColor: paint.scrim, justifyContent: 'flex-end' },
  sheet: { backgroundColor: paint.white, borderTopLeftRadius: sp.s32, borderTopRightRadius: sp.s28, padding: geo.gutter, gap: sp.s12, maxHeight: geo.sheetMax, width: '100%', maxWidth: geo.maxWidth, alignSelf: 'center' },
  bullet: { flexDirection: 'row', gap: sp.s10 },
  bulletMark: { width: sp.s8, height: sp.s8, borderRadius: sp.s4, marginTop: sp.s8 },
});
