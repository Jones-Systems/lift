// Work around, the check and the pause. The injury answer lives in the draft ({areas, worsening, skipped}); its
// note lives in memory only. Nothing here reacts with the figure.
import { useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { Notice, Txt } from '../../../../variants/a/primitives';
import { PlainAction, Sheet, TextAnswer } from '../../../shared/ui';
import { t } from '../../../shared/tokens';
import { AREAS, TEXT_LIMITS, areasPhrase } from '../../model';
import { toggleArea } from '../choices';
import { ScreenHead } from '../../../../coreLab/live/onboarding/Head';
import { AreaChip, ChoiceCard } from '../../../../coreLab/live/onboarding/Choices';
import { ScreenBody, WrapRow } from '../controls';
import { COPY } from '../copy';
import type { ScreenCtx } from './context';

export function WorkAroundScreen({ ctx }: { ctx: ScreenCtx }) {
  const injury = ctx.draft.answers.injury;
  const areas = injury?.areas ?? [];
  const [noteOpen, setNoteOpen] = useState(!!ctx.notes.injury);
  return (
    <>
      <ScreenHead title={COPY.workAround.title} sub={COPY.workAround.sub} titleRef={ctx.titleRef} />
      <ScreenBody>
        <WrapRow>
          {AREAS.map(area => (
            <AreaChip key={area.key} testID={`a-area-${area.key}`} label={area.label} selected={areas.includes(area.key)}
              onPress={() => {
                const result = toggleArea(areas, area.key);
                if (result.changed) ctx.setAnswers({ injury: { areas: result.areas, worsening: injury?.worsening ?? null, skipped: false } });
                return { changed: result.changed };
              }} />
          ))}
        </WrapRow>
        <PlainAction label={COPY.workAround.note} captureId="a-injury-add-note" chevron={null} expanded={noteOpen} onPress={() => setNoteOpen(value => !value)} />
        {noteOpen ? (
          <TextAnswer testID="a-injury-note" label={COPY.workAround.noteLabel} value={ctx.notes.injury ?? ''} multiline
            placeholder={COPY.workAround.notePlaceholder} onChangeText={note => ctx.setNotes({ injury: note })} maxLength={TEXT_LIMITS.injuryNote} />
        ) : null}
      </ScreenBody>
    </>
  );
}

export function CheckScreen({ ctx }: { ctx: ScreenCtx }) {
  const injury = ctx.draft.answers.injury;
  const phrase = areasPhrase(injury?.areas ?? []);
  const choices = [
    { value: 'no', label: COPY.check.no, testID: 'a-check-no' },
    { value: 'yes', label: COPY.check.yes, testID: 'a-check-yes' },
    { value: 'unsure', label: COPY.check.unsure, testID: 'a-check-unsure' },
  ] as const;
  return (
    <>
      <ScreenHead title={COPY.check.title} sub={COPY.check.sub(phrase)} titleRef={ctx.titleRef} />
      <ScreenBody>
        {choices.map(choice => (
          <ChoiceCard key={choice.value} testID={choice.testID} title={choice.label} selected={injury?.worsening === choice.value}
            onPress={() => {
              if (injury?.worsening === choice.value) return { changed: false };
              ctx.setAnswers({ injury: { areas: injury?.areas ?? [], worsening: choice.value, skipped: false } });
              return { changed: true };
            }} />
        ))}
      </ScreenBody>
    </>
  );
}

export function PauseScreen({ ctx }: { ctx: ScreenCtx }) {
  const [urgent, setUrgent] = useState(false);
  const phrase = areasPhrase(ctx.draft.answers.injury?.areas ?? []);
  return (
    <>
      <ScreenHead title={COPY.pause.title} titleRef={ctx.titleRef} />
      <ScreenBody>
        <Notice kind="warning" captureId="a-pause-notice" text={COPY.pause.notice(phrase)} />
        <Txt role="body">{COPY.pause.stays}</Txt>
        <PlainAction label={COPY.pause.urgent} captureId="a-urgent-care" onPress={() => setUrgent(true)} />
      </ScreenBody>
      <UrgentCareSheet visible={urgent} onClose={() => setUrgent(false)} />
    </>
  );
}

function UrgentCareSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  return (
    <Sheet visible={visible} large title={COPY.pause.urgentTitle} onClose={onClose} closeTestID="a-urgent-close" testID="a-urgent-sheet">
      <Txt role="body">{COPY.pause.urgentIntro}</Txt>
      <View style={s.list}>
        {COPY.pause.urgentFlags.map(flag => (
          <View key={flag} style={s.bullet}>
            <Txt role="body" accessibilityElementsHidden importantForAccessibility="no">•</Txt>
            <Txt role="body" style={s.flex}>{flag}</Txt>
          </View>
        ))}
      </View>
      <Txt role="meta" tone="secondary">{COPY.pause.urgentNote}</Txt>
    </Sheet>
  );
}

const s = StyleSheet.create({
  list: { gap: t.space.s8 },
  bullet: { flexDirection: 'row', gap: t.space.s8 },
  flex: { flex: 1 },
});
