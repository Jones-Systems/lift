// What the container hands each screen: the draft, the memory-only notes and the writers. Screens are
// presentational; every rule about what Continue does lives in the container.
import type { Ref } from 'react';
import type { Text } from 'react-native';
import type { DraftAnswers, DraftNotes, DraftPreferences, OnboardingDraft } from '../../draft';
import type { Weekday } from '../../flow';

export type ScreenCtx = {
  draft: OnboardingDraft;
  notes: DraftNotes;
  /** The trimmed first name, or ''. */
  name: string;
  /** The device's current day, for dates and the first placement of the week. */
  today: Date;
  /** Set only on the layer that is entering, so VoiceOver focus lands on the right title. */
  titleRef?: Ref<Text>;
  setAnswers(patch: Partial<DraftAnswers>): void;
  setPrefs(patch: Partial<DraftPreferences>): void;
  setNotes(patch: Partial<DraftNotes>): void;
  setWeekdays(days: Weekday[]): void;
  /** Continue from the keyboard: the container checks the screen is complete first. */
  advance(): void;
  locale?: string;
};
