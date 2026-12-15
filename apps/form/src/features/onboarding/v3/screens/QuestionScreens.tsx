// The six question screens before Body: name, goals, experience, equipment, days and length. Each reads the
// draft through `ScreenCtx` and writes only through its setters; a control reports whether a press changed
// anything (`PressOutcome`) so the selection haptic fires on a real change only.
import { tokens as v3 } from '../../../shared/editions.tokens';
import { useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import { useLiveDesign } from '../../../../coreLab/live/context';
import { Txt } from '../../../../variants/a/primitives';
import { PlainAction, TextAnswer } from '../../../shared/ui';
import { weekdayOf } from '../../flow';
import { DAYS, EQUIPMENT, EXPERIENCE, GOALS, MINUTES, TEXT_LIMITS } from '../../model';
import { spreadWeekdays } from '../../flow';
import { BODYWEIGHT, goalEcho, toggleEquipment, toggleGoal } from '../choices';
import { ScreenHead } from '../../../../coreLab/live/onboarding/Head';
import { ChoiceCard, OptionTile } from '../../../../coreLab/live/onboarding/Choices';
import { RefusalFlash, ScreenBody, WrapRow, useRefusal, type PressOutcome } from '../controls';
import { COPY } from '../copy';
import type { ScreenCtx } from './context';

export function NameScreen({ ctx }: { ctx: ScreenCtx }) {
  return (
    <>
      <ScreenHead title={COPY.name.title} titleRef={ctx.titleRef} />
      <ScreenBody>
        <TextAnswer testID="a-name-field" value={ctx.draft.answers.name ?? ''} onChangeText={name => ctx.setAnswers({ name })}
          placeholder={COPY.name.placeholder} textContentType="givenName" autoComplete="name-given" autoCapitalize="words"
          maxLength={TEXT_LIMITS.name} onSubmitEditing={ctx.advance} />
        <Txt role="meta" tone="secondary">{COPY.name.caption}</Txt>
      </ScreenBody>
    </>
  );
}

export function GoalsScreen({ ctx }: { ctx: ScreenCtx }) {
  const theme = useLiveDesign()?.theme;
  const gate = useRefusal();
  const goals = ctx.draft.answers.goals ?? [];
  const [last, setLast] = useState<string | null>(null);
  const [capped, setCapped] = useState(false);
  const press = (key: string): PressOutcome => {
    const result = toggleGoal(goals, key);
    if (result.refused) {
      setCapped(true);
      AccessibilityInfo.announceForAccessibility(COPY.goals.cap);
      return { changed: false, refused: true };
    }
    if (result.changed) {
      ctx.setAnswers({ goals: result.goals });
      setCapped(false);
      setLast(result.goals.includes(key) ? key : null);
    }
    return { changed: result.changed };
  };
  const shortTitle = (key: string) => theme && key === 'less-pain' ? 'Move with less pain' : undefined;
  const echo = last && goals.includes(last) ? shortTitle(last) ?? goalEcho(last) : null;
  const count = (
    <RefusalFlash trigger={gate.count} style={theme && { maxWidth: '100%' }}>
      <Txt role="meta" tone="secondary" testID="a-goal-count" accessibilityLiveRegion="polite"
        style={theme && { fontFamily: theme.bold, color: theme.action, fontVariant: ['tabular-nums'] }}>
        {COPY.goals.count(goals.length)}
      </Txt>
    </RefusalFlash>
  );
  return (
    <>
      <ScreenHead title={ctx.name ? COPY.goals.title(ctx.name) : COPY.goals.titleNoName} sub={COPY.goals.sub}
        aside={theme && count} titleRef={ctx.titleRef} />
      <ScreenBody style={theme && { gap: v3.space.s8 }}>
        {GOALS.map((goal, index) => (
          <ChoiceCard key={goal.key} multi compact testID={`a-goal-${index + 1}`}
            title={shortTitle(goal.key) ?? goal.title} detail={goal.detail}
            selected={goals.includes(goal.key)} onPress={() => press(goal.key)} />
        ))}
        {!theme && count}
        {echo ? <Txt role="meta" tone="secondary" testID="a-goal-echo"
          style={theme && { fontFamily: theme.body, color: theme.muted }}>{COPY.goals.echo(echo)}</Txt> : null}
        {capped ? <Txt role="meta" tone="warning" testID="a-goal-cap">{COPY.goals.cap}</Txt> : null}
      </ScreenBody>
    </>
  );
}

export function ExperienceScreen({ ctx }: { ctx: ScreenCtx }) {
  const background = ctx.draft.answers.trainingBackground;
  const [open, setOpen] = useState(!!ctx.notes.trainingContext);
  return (
    <>
      <ScreenHead title={COPY.experience.title} titleRef={ctx.titleRef} />
      <ScreenBody>
        {EXPERIENCE.map(option => (
          <ChoiceCard key={option.value} testID={`a-exp-${option.value}`} title={option.title} detail={option.detail}
            selected={background === option.value}
            onPress={() => {
              if (background === option.value) return { changed: false };
              ctx.setAnswers({ trainingBackground: option.value });
              return { changed: true };
            }} />
        ))}
        <PlainAction label={COPY.experience.details} captureId="a-exp-details" chevron={null} expanded={open} onPress={() => setOpen(value => !value)} />
        {open ? (
          <>
            <TextAnswer testID="a-exp-notes" label={COPY.experience.detailsLabel} value={ctx.notes.trainingContext ?? ''} multiline
              onChangeText={trainingContext => ctx.setNotes({ trainingContext })} maxLength={TEXT_LIMITS.trainingContext} />
            <Txt role="meta" tone="secondary">{COPY.experience.detailsCaption}</Txt>
          </>
        ) : null}
      </ScreenBody>
    </>
  );
}

export function EquipmentScreen({ ctx }: { ctx: ScreenCtx }) {
  const selected = ctx.draft.preferences.equipment ?? [];
  return (
    <>
      <ScreenHead title={COPY.equipment.title} titleRef={ctx.titleRef} />
      <ScreenBody>
        {EQUIPMENT.map(item => (
          <ChoiceCard key={item.key} multi testID={`a-equipment-${item.key}`} title={item.label} selected={selected.includes(item.key)}
            onPress={() => {
              const result = toggleEquipment(selected, item.key);
              if (result.changed) ctx.setPrefs({ equipment: result.equipment });
              return { changed: result.changed };
            }} />
        ))}
        {selected.includes(BODYWEIGHT) ? <Txt role="meta" tone="secondary" testID="a-equipment-exclusive">{COPY.equipment.exclusive}</Txt> : null}
      </ScreenBody>
    </>
  );
}

export function DaysScreen({ ctx }: { ctx: ScreenCtx }) {
  const chosen = ctx.draft.preferences.trainingDaysPerWeek;
  return (
    <>
      <ScreenHead title={COPY.days.title} titleRef={ctx.titleRef} />
      <ScreenBody>
        <WrapRow>
          {DAYS.map(count => (
            <OptionTile key={count} testID={`a-days-${count}`} label={COPY.days.option(count)} accessibilityLabel={COPY.days.optionLabel(count)}
              selected={chosen === count}
              onPress={() => {
                if (chosen === count) return { changed: false };
                ctx.setPrefs({ trainingDaysPerWeek: count });
                ctx.setWeekdays(spreadWeekdays(count, weekdayOf(ctx.today)));
                return { changed: true };
              }} />
          ))}
        </WrapRow>
      </ScreenBody>
    </>
  );
}

export function LengthScreen({ ctx }: { ctx: ScreenCtx }) {
  const chosen = ctx.draft.preferences.sessionMinutes;
  return (
    <>
      <ScreenHead title={COPY.length.title} titleRef={ctx.titleRef} />
      <ScreenBody>
        <WrapRow>
          {MINUTES.map(minutes => (
            <OptionTile key={minutes} testID={`a-minutes-${minutes}`} label={COPY.length.option(minutes)} selected={chosen === minutes}
              onPress={() => {
                if (chosen === minutes) return { changed: false };
                ctx.setPrefs({ sessionMinutes: minutes });
                return { changed: true };
              }} />
          ))}
        </WrapRow>
      </ScreenBody>
    </>
  );
}
