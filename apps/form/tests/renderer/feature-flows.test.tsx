import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import * as Haptics from 'expo-haptics';
import { StyleSheet } from 'react-native';
import { findGalleryPage, galleryPages, GalleryPageView } from '../../src/gallery/registry';
import { contrastRatio } from '../../src/features/shared/contrast';
import { FoundationProvider } from '../../src/features/shared/foundation';
import { BodyFlow, BODY_STATES } from '../../src/features/feature-flows/body/BodyFlow';
import {
  CM_PER_UNIT, openingProgress, partStart, repReadout, REVIEW_LINE_X, reviewFrame, SAMPLE_SET, type RepReview,
} from '../../src/features/feature-flows/body/reviewModel';
import { overlaps, stageOverlays, type Box } from '../../src/features/feature-flows/body/stageLayout';
import { CommunityFlow, COMMUNITY_STATES } from '../../src/features/feature-flows/community/Community';
import { FLOWS } from '../../src/features/feature-flows/FeatureFlowsGallery';
import {
  FLOW_IDS, LIST, mergeQuery, parseSelection, resolveState, selectionQuery,
} from '../../src/features/feature-flows/galleryModel';
import { Dock, FlowColumn, T } from '../../src/features/feature-flows/kit';
import { MarginNote } from '../../src/features/feature-flows/margin/MarginNote';
import { Membership, MEMBERSHIP_STATES } from '../../src/features/feature-flows/membership/Membership';
import { flow, flowTextPairs, light, t } from '../../src/features/feature-flows/tokens';
import { INTENTS, intentById, logSet, readRequest, sampleApp, type IntentId } from '../../src/features/feature-flows/voice/model';
import { understand } from '../../src/features/feature-flows/voice/facts';
import { voice } from '../../src/features/feature-flows/voice/tokens';
import { VoiceCoach, VOICE_STATES } from '../../src/features/feature-flows/voice/VoiceCoach';
import { typeStyles } from '../../src/variants/a/theme';

const inColumn = (node: React.ReactNode, textScale?: number) => (
  <FoundationProvider reduceMotion><FlowColumn textScale={textScale}>{node}</FlowColumn></FoundationProvider>
);
const settle = async (ms: number) => { await act(async () => { jest.advanceTimersByTime(ms); }); };
type Json = { props?: { testID?: string }; children?: (Json | string)[] | null } | readonly Json[] | null;
/** Every testID in the rendered tree, in reading order. */
function testIdsInOrder(node: Json): string[] {
  if (!node) return [];
  if (Array.isArray(node)) return node.flatMap((child) => testIdsInOrder(child));
  const own = node as Exclude<Json, readonly Json[] | null>;
  const id = own.props?.testID;
  return [...(id ? [id] : []), ...(own.children ?? []).flatMap((child) => (typeof child === 'string' ? [] : testIdsInOrder(child)))];
}
const disabled = (id: string) => screen.getByTestId(id).props.accessibilityState?.disabled === true;

beforeEach(() => { jest.useFakeTimers(); });
afterEach(() => { jest.useRealTimers(); });

describe('feature-flows gallery page', () => {
  test('is registered after the existing pages and lists all four flows, each with its own screens', async () => {
    expect(galleryPages.map((page) => page.id)).toEqual(expect.arrayContaining(['foundation', 'figure', 'feature-flows']));
    expect(findGalleryPage('feature-flows')?.title).toBe('Feature flows');
    expect(FLOWS.map((item) => item.id)).toEqual([...FLOW_IDS]);
    expect(FLOWS.find((item) => item.id === 'body-form-review')?.screens).toHaveLength(BODY_STATES.length);
    expect(FLOWS.find((item) => item.id === 'voice-coach-v3')?.screens).toHaveLength(VOICE_STATES.length);
    expect(FLOWS.find((item) => item.id === 'community-v7')?.screens).toHaveLength(COMMUNITY_STATES.length);
    expect(FLOWS.find((item) => item.id === 'margin-note-membership')?.screens.map((item) => item.group))
      .toEqual(expect.arrayContaining(['Margin Note', 'Membership v2']));

    await render(<GalleryPageView id="feature-flows" onOpen={jest.fn()} />);
    expect(screen.getByTestId('feature-flows-list')).toBeTruthy();
    for (const id of FLOW_IDS) expect(screen.getByTestId(`feature-flow-${id}`)).toBeTruthy();
  });

  test('opens a flow, switches its screen and text size from the choices, and returns to the list', async () => {
    await render(<GalleryPageView id="feature-flows" onOpen={jest.fn()} />);
    await fireEvent.press(screen.getByTestId('feature-flow-margin-note-membership'));
    expect(screen.getByTestId('margin-screen-entry')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('feature-flows-choices'));
    await fireEvent.press(screen.getByTestId('feature-flows-screen-membership-unknown'));
    expect(screen.getByTestId('membership-unknown')).toBeTruthy();
    expect(screen.queryByTestId('feature-flows-drawer')).toBeNull();

    await fireEvent.press(screen.getByTestId('feature-flows-choices'));
    await fireEvent.press(screen.getByTestId('feature-flows-size-ax2'));
    expect(screen.getByTestId('membership-unknown')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('feature-flows-back'));
    expect(screen.getByTestId('feature-flows-list')).toBeTruthy();
  });

  test('every screen of every flow renders without a bar, at the system and the largest emulated text size', async () => {
    for (const item of FLOWS) {
      for (const screenSpec of item.screens) {
        for (const scale of [undefined, flow.textScale.large]) {
          const view = await render(inColumn(item.render(screenSpec.id), scale));
          expect(view.toJSON()).not.toBeNull();
          await view.unmount();
        }
      }
    }
  });

  test('selection round-trips through the query string and keeps unrelated keys', () => {
    const selection = parseSelection('?gallery=1&page=feature-flows&flow=Voice-Coach-V3&state=Listening&size=AX2&chrome=0');
    expect(selection).toEqual({ flow: 'voice-coach-v3', state: 'listening', size: 'ax2', chrome: false });
    expect(selectionQuery(selection)).toBe('?gallery=1&page=feature-flows&flow=voice-coach-v3&state=listening&size=ax2&chrome=0');
    expect(selectionQuery(LIST)).toBe('?gallery=1&page=feature-flows');
    expect(parseSelection('?flow=nope&size=huge')).toEqual(LIST);
    expect(parseSelection(null)).toEqual(LIST);
    expect(mergeQuery('?gallery=1&page=feature-flows&capture=3&flow=community-v7&state=group', { ...LIST, flow: 'body-form-review', state: 'trend' }))
      .toBe('?gallery=1&page=feature-flows&capture=3&flow=body-form-review&state=trend');
    expect(resolveState(BODY_STATES, 'trend')).toBe('trend');
    expect(resolveState(BODY_STATES, 'missing')).toBe('review');
    expect(resolveState(BODY_STATES, null)).toBe('review');
  });
});

describe('feature-flow tokens', () => {
  test('every added text pair meets WCAG AA over the surface it sits on', () => {
    const failures = flowTextPairs
      .map((pair) => ({ ...pair, ratio: contrastRatio(pair.text, pair.background, light.color.paper) }))
      .filter((pair) => pair.ratio < t.accessibility.minimumTextContrast)
      .map((pair) => `${pair.name}: ${pair.ratio.toFixed(2)}`);
    expect(failures).toEqual([]);
  });
});

describe('Margin Note', () => {
  const type = async (id: string, text: string) => { await fireEvent.changeText(screen.getByTestId(id), text); };

  test('writes a note, marks a spot, reads it back with details off, sends and receives', async () => {
    await render(inColumn(<MarginNote state="entry" />, flow.textScale.standard));
    expect(screen.getByTestId('margin-privacy')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('margin-start'));

    expect(disabled('margin-to-review')).toBe(true);
    expect(screen.getByTestId('margin-to-review-reason')).toBeTruthy();
    await type('margin-title', 'Timer kept running');
    await type('margin-words', 'It carried on after I finished.');
    expect(disabled('margin-to-review')).toBe(false);
    await fireEvent.press(screen.getByTestId('margin-place-top'));
    expect(screen.getByTestId('margin-unpin')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('margin-to-review'));

    expect(screen.getByTestId('margin-review-title').props.children).toBe('Timer kept running');
    expect(screen.getByTestId('margin-review-words').props.children).toBe('It carried on after I finished.');
    expect(screen.getByTestId('margin-details-toggle-state').props.children).toBe('Off');
    await fireEvent.press(screen.getByTestId('margin-send'));
    expect(screen.getByTestId('margin-sending-button')).toBeTruthy();
    await settle(flow.margin.sendMs);
    expect(screen.getByTestId('margin-sent')).toBeTruthy();
    expect(screen.getByText(/doesn’t confirm a fix/)).toBeTruthy();
  });

  test('technical details are off until the person turns them on, and read back as included', async () => {
    await render(inColumn(<MarginNote state="review" />, flow.textScale.standard));
    await fireEvent(screen.getByTestId('margin-details-toggle-switch'), 'valueChange', true);
    expect(screen.getByTestId('margin-details-toggle-state').props.children).toBe('On');
    await fireEvent.press(screen.getByTestId('margin-send'));
    await settle(flow.margin.sendMs);
    expect(screen.getByTestId('margin-details-state').props.children).toBe('Included with this note.');
  });

  test('technical details start open at the system size and closed at large text, and always say whether they go with the note', async () => {
    const standard = await render(inColumn(<MarginNote state="review" />, flow.textScale.standard));
    expect(screen.getByTestId('margin-details-body')).toBeTruthy();
    expect(screen.getByTestId('margin-details-summary-state').props.children).toBe('Not included (4\u00a0items)');
    await standard.unmount();

    await render(inColumn(<MarginNote state="review" />, flow.textScale.ax2));
    expect(screen.queryByTestId('margin-details-body')).toBeNull();
    expect(screen.getByTestId('margin-details-summary-state').props.children).toBe('Not included (4\u00a0items)');
    expect(screen.getByTestId('margin-details-summary').props.accessibilityState.expanded).toBe(false);

    await fireEvent.press(screen.getByTestId('margin-details-summary'));
    expect(screen.getByTestId('margin-details-summary').props.accessibilityState.expanded).toBe(true);
    await fireEvent(screen.getByTestId('margin-details-toggle-switch'), 'valueChange', true);
    // Closed again by the person, it stays closed and the summary still says what goes with the note.
    await fireEvent.press(screen.getByTestId('margin-details-summary'));
    expect(screen.queryByTestId('margin-details-body')).toBeNull();
    expect(screen.getByTestId('margin-details-summary-state').props.children).toBe('Included (4\u00a0items)');
  });

  test('a send that could not be confirmed or an offline phone both recover in place and keep the note', async () => {
    const view = await render(inColumn(<MarginNote state="failed" />));
    expect(screen.getByTestId('margin-failed')).toBeTruthy();
    expect(screen.getByTestId('margin-review-words')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('margin-retry'));
    await settle(flow.margin.sendMs);
    expect(screen.getByTestId('margin-sent')).toBeTruthy();

    await view.rerender(inColumn(<MarginNote key="offline" state="offline" />));
    expect(screen.getByTestId('margin-offline')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('margin-offline-keep'));
    expect(screen.getByTestId('margin-send')).toBeTruthy();
  });
});

describe('Membership v2', () => {
  test('free members see the plans labelled Preview, with Subscribe unavailable and the reason beside it', async () => {
    await render(inColumn(<Membership state="member" />));
    expect(screen.getByTestId('membership-preview-tag')).toBeTruthy();
    expect(screen.getByTestId('membership-preview-note')).toBeTruthy();
    expect(screen.getAllByText('Price shown at checkout · preview')).toHaveLength(2);
    expect(disabled('membership-subscribe')).toBe(true);
    expect(screen.getByTestId('membership-subscribe-reason')).toBeTruthy();
    expect(screen.getByTestId('membership-restore')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('membership-plan-monthly'));
    expect(screen.getByTestId('membership-plan-monthly').props.accessibilityState.checked).toBe(true);
  });

  test('an unconfirmed status hides plan choice, offers Retry, and recovers to the active card', async () => {
    await render(inColumn(<Membership state="unknown" />));
    expect(screen.getByTestId('membership-unknown')).toBeTruthy();
    expect(screen.getByTestId('membership-plans-hidden')).toBeTruthy();
    expect(screen.queryByTestId('membership-plans')).toBeNull();
    expect(screen.getByTestId('membership-status-tag')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('membership-retry'));
    expect(screen.getByTestId('membership-status-line').props.children).toBe('Checking your membership…');
    await settle(flow.member.checkMs);
    expect(screen.getByTestId('membership-active')).toBeTruthy();
    expect(screen.getByTestId('membership-plan-name').props.children).toBe('Form Plus');
    expect(screen.queryByTestId('membership-unknown')).toBeNull();
  });

  test('restore reports nothing found without a purchase, and a code needs six characters and redeems nothing in preview', async () => {
    await render(inColumn(<Membership state="member" />));
    await fireEvent.press(screen.getByTestId('membership-restore'));
    await settle(flow.member.checkMs);
    expect(screen.getByTestId('membership-restore-none')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('membership-restore-redeem'));
    expect(disabled('membership-redeem-send')).toBe(true);
    await fireEvent.changeText(screen.getByTestId('membership-code'), 'form-12');
    expect(screen.getByTestId('membership-code').props.value).toBe('FORM-12');
    expect(disabled('membership-redeem-send')).toBe(false);
    await fireEvent.press(screen.getByTestId('membership-redeem-send'));
    expect(screen.getByTestId('membership-code-result')).toBeTruthy();
    expect(MEMBERSHIP_STATES.map((item) => item.id)).toContain('redeem');
  });
});

describe('Voice coaching v3', () => {
  /** Runs a sample conversation forward: thinking, every step of the change, and its finish. */
  const settleChange = async (steps: number) => {
    await settle(voice.pace.think);
    for (let step = 0; step < steps; step += 1) await settle(voice.pace.step);
    await settle(voice.pace.land + voice.pace.finish);
  };

  test('the coach is on every page and in every state, green only while the microphone is live', async () => {
    for (const { id } of VOICE_STATES) {
      if (id === 'places') continue;
      const view = await render(inColumn(<VoiceCoach state={id} />));
      expect(within(screen.getByTestId('voice-dock')).getByTestId('voice-disc')).toBeTruthy();
      expect(screen.queryByTestId('voice-disc-glow', { includeHiddenElements: true }) !== null).toBe(id === 'listening');
      expect(screen.queryByTestId('voice-disc-halo', { includeHiddenElements: true }) !== null).toBe(id === 'listening');
      await view.unmount();
    }
  });

  test('typing is always offered while the coach is open', async () => {
    for (const id of ['listening', 'thinking', 'doing', 'done', 'pause', 'typed', 'denied', 'offline'] as const) {
      const view = await render(inColumn(<VoiceCoach state={id} />));
      expect(screen.getByTestId('voice-input')).toBeTruthy();
      await view.unmount();
    }
  });

  test('hears a request, thinks, changes the page in steps, then offers undo', async () => {
    await render(inColumn(<VoiceCoach state="workout" />));
    await fireEvent.press(screen.getByTestId('voice-disc'));
    expect(screen.getByTestId('voice-listening')).toBeTruthy();
    await settle(voice.pace.firstWord + voice.pace.word * 3);
    expect(screen.getByTestId('voice-partial')).toBeTruthy();
    // A tap while listening means "I’m done".
    await fireEvent.press(screen.getByTestId('voice-disc'));
    expect(screen.getByTestId('voice-thinking')).toBeTruthy();
    await settle(voice.pace.think);
    expect(screen.getByTestId('voice-doing')).toBeTruthy();
    await settleChange(2);
    expect(screen.getByTestId('voice-done')).toBeTruthy();
    expect(screen.getByTestId('voice-answer-headline').props.children).toMatch(/hip hinges/);
    await fireEvent.press(screen.getByTestId('voice-undo'));
    expect(screen.getByTestId('voice-undone')).toBeTruthy();
  });

  test('undo is still there after the coach has closed', async () => {
    await render(inColumn(<VoiceCoach state="done" />));
    await fireEvent.press(screen.getByTestId('voice-keep'));
    expect(screen.queryByTestId('voice-done')).toBeNull();
    // The change goes back in full view: the coach does not rise over it, and the note says what is back.
    await fireEvent.press(screen.getByTestId('voice-note-undo'));
    expect(screen.queryByTestId('voice-close')).toBeNull();
    expect(screen.queryByTestId('voice-note')).toBeNull();
    expect(screen.getByTestId('voice-note-back')).toBeTruthy();
    expect(screen.getByLabelText(/^Set 3, Dumbbell squat/)).toBeTruthy();
  });

  const ask = async (words: string) => {
    await fireEvent.changeText(screen.getByTestId('voice-input'), words);
    await fireEvent.press(screen.getByTestId('voice-disc'));
  };

  test('asking for something else part-way finishes the first change, and each one can still be undone', async () => {
    await render(inColumn(<VoiceCoach state="workout" />));
    await fireEvent.press(screen.getByTestId('voice-disc'));
    await ask('swap');
    await settle(voice.pace.think);
    expect(screen.getByTestId('voice-doing')).toBeTruthy();
    await ask('longer rest');
    expect(screen.getByLabelText(/^Set 3, Hip hinge/)).toBeTruthy();
    expect(screen.getByLabelText(/^Set 4, Hip hinge/)).toBeTruthy();
    await settleChange(1);
    await fireEvent.press(screen.getByTestId('voice-undo'));
    expect(screen.getByLabelText(/^Set 4, Hip hinge/)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('voice-close'));
    await fireEvent.press(screen.getByTestId('voice-note-undo'));
    expect(screen.getByLabelText(/^Set 3, Dumbbell squat/)).toBeTruthy();
    expect(screen.getByLabelText(/^Set 4, Dumbbell squat/)).toBeTruthy();
  });

  test('the cross part-way through a change stops it and puts everything back', async () => {
    await render(inColumn(<VoiceCoach state="doing" />));
    expect(screen.getByLabelText(/^Set 3, Hip hinge/)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('voice-close'));
    expect(screen.queryByTestId('voice-close')).toBeNull();
    expect(screen.getByLabelText(/^Set 3, Dumbbell squat/)).toBeTruthy();
    expect(screen.queryByTestId('voice-note')).toBeNull();
  });

  test('a misheard request goes back into the text box, and what it changed goes back too', async () => {
    await render(inColumn(<VoiceCoach state="done" />));
    await fireEvent.press(screen.getByTestId('voice-question'));
    expect(screen.getByTestId('voice-input').props.value).toMatch(/last two sets/);
    expect(screen.getByLabelText(/^Set 4, Dumbbell squat/)).toBeTruthy();
  });

  test('a running workout is still there after asking about another page', async () => {
    await render(inColumn(<VoiceCoach state="workout" />));
    await fireEvent.press(screen.getByTestId('voice-disc'));
    await ask('Move Friday to Saturday');
    await settleChange(1);
    expect(screen.queryByTestId('voice-seat-log')).toBeNull();
    await fireEvent.press(screen.getByTestId('voice-keep'));
    expect(screen.getByTestId('voice-seat-log')).toBeTruthy();
    expect(screen.getByTestId('voice-note')).toBeTruthy();
  });

  test('with the microphone off, typing still reaches the coach', async () => {
    await render(inColumn(<VoiceCoach state="denied" />));
    expect(screen.getByTestId('voice-denied')).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('voice-input'), 'Should I add weight?');
    expect(screen.getByTestId('voice-disc').props.accessibilityLabel).toBe('Send to your coach');
    await fireEvent.press(screen.getByTestId('voice-disc'));
    expect(screen.getByTestId('voice-thinking')).toBeTruthy();
    await settle(voice.pace.think);
    expect(screen.getByTestId('voice-answer')).toBeTruthy();
    expect(screen.getByTestId('voice-answer-headline').props.children).toMatch(/16 kg/);
  });

  test('a request for another page goes there first', async () => {
    await render(inColumn(<VoiceCoach state="today" />));
    await fireEvent.press(screen.getByTestId('voice-disc'));
    await fireEvent.changeText(screen.getByTestId('voice-input'), 'Move Friday to Saturday');
    await fireEvent.press(screen.getByTestId('voice-disc'));
    await settleChange(1);
    expect(screen.getByTestId('voice-answer-headline').props.children).toMatch(/Saturday/);
    await fireEvent.press(screen.getByTestId('voice-keep'));
    expect(screen.getByTestId('voice-tab-plan').props.accessibilityState).toEqual({ selected: true });
  });

  test('each change can be undone, and a set logged since the change stays logged', () => {
    const before = sampleApp('workout', true);
    const reply = intentById('swap-sets').reply(before);
    const swapped = reply.steps.reduce((app, step) => step.apply(app), before);
    const moves = (app: typeof before) => app.workout.blocks[0].sets.map((item) => item.move);
    expect(moves(swapped)).toEqual(['dumbbell-squat', 'dumbbell-squat', 'hip-hinge', 'hip-hinge']);
    expect(swapped.workout.blocks[0].sets[2].kg).toBeNull();
    const logged = logSet(swapped, swapped.workout.blocks[0].sets[2].id);
    const undone = reply.undo!(logged, before);
    expect(moves(undone)).toEqual(['dumbbell-squat', 'dumbbell-squat', 'hip-hinge', 'dumbbell-squat']);
    expect(undone.workout.blocks[0].sets[2].done).toBe(true);

    for (const { id, page } of INTENTS) {
      const app = sampleApp(page ?? 'workout', page === 'workout' || page === null);
      const made = intentById(id).reply(app);
      if (made.steps.length) expect(made.undo!(made.steps.reduce((now, step) => step.apply(now), app), app)).toEqual(app);
    }
  });

  test('reads requests in the person’s own words, and feeling unwell always comes first', () => {
    expect(readRequest('can we swap these out', 'workout').id).toBe('swap-sets');
    expect(readRequest('I’m not feeling well, swap this', 'workout').id).toBe('unwell');
    expect(readRequest('I don’t really feel up to doing these last two sets', 'workout').id).toBe('swap-sets');
    expect(readRequest('should I go heavier?', 'workout').id).toBe('add-weight');
    expect(readRequest('my knee hurts, can we swap this', 'workout').id).toBe('sore');
    expect(readRequest('my chest hurts', 'workout').id).toBe('help');
    expect(readRequest('only 20 minutes today', 'today').id).toBe('shorter');
    expect(readRequest('sing me a song', 'plan').id).toBe('unknown');
  });

  test('what hurts decides what changes, and advice comes before any change', () => {
    const app = sampleApp('workout', true);
    const said = readRequest('My back hurts', 'workout', app).reply(app);
    expect(said.calm).toBe(true);
    expect(said.steps).toHaveLength(0);
    expect(said.offers).toEqual(['ease:back', 'stop-here']);
    const eased = intentById('ease:back').reply(app).steps.reduce((now, step) => step.apply(now), app);
    const todo = eased.workout.blocks.flatMap((block) => block.sets).filter((set) => !set.done).map((set) => set.move);
    expect(todo.some((move) => ['hip-hinge', 'romanian-deadlift', 'bent-over-row', 'dumbbell-squat'].includes(move))).toBe(false);
    expect(readRequest('something hurts', 'workout', app).reply(app).offers).toEqual(['hurt:knee', 'hurt:back', 'hurt:shoulder', 'hurt:hip', 'hurt-elsewhere', 'stop-here']);
    for (const id of ['ease:knee', 'ease:back', 'ease:shoulder', 'skip', 'heavier', 'fewer:push-up', 'leave:bent-over-row'] as const) {
      for (const active of [true, false]) {
        const before = sampleApp('workout', active);
        const reply = intentById(id).reply(before);
        expect(reply.steps.length).toBeGreaterThan(0);
        expect(reply.undo!(reply.steps.reduce((now, step) => step.apply(now), before), before)).toEqual(before);
      }
    }
  });

  test('common requests are understood, and nothing from another page is guessed mid-workout', () => {
    const app = sampleApp('workout', true);
    const read = (words: string) => readRequest(words, 'workout', app);
    expect(read('Can I swap this for something easier on my knees').id).toBe('ease:knee');
    expect(read('Skip this exercise').id).toBe('skip');
    expect(read('Make it a bit harder').id).toBe('heavier');
    expect(read('no rows today').id).toBe('leave:bent-over-row');
    expect(read('Swap push-ups for something else').reply(app).offers).toEqual(['fewer:push-up', 'leave:push-up']);
    expect(read('show me my last workout').id).toBe('open-history');
    expect(readRequest('I’m away on Friday', 'plan').reply(app).offers).toContain('move:fri>sat');
  });

  test('chest pain goes straight to calling for help, and look-alike words never do', () => {
    const app = sampleApp('workout', true);
    const read = (words: string) => understand(words, 'workout', app, []);
    for (const words of ['I have chest pain', 'I can’t breathe properly', 'My arm has gone numb']) expect(read(words).reply(app).urgent).toBe(true);
    expect(read('I feel dizzy').reply(app).lead).toBe('help');
    for (const words of ['Why did my numbers go down?', 'My husband is unwell so I need to cancel this week']) expect(read(words).reply(app).urgent ?? read(words).reply(app).lead).toBeUndefined();
  });

  test('everyday sentences reach the right day and the right answer', () => {
    const ask = (words: string, page: 'today' | 'plan' | 'workout' | 'progress', offered: readonly IntentId[] = []) => understand(words, page, sampleApp(page, page === 'workout'), offered).id;
    expect(ask('It’s my hip', 'workout', ['hurt:knee', 'hurt:back'])).toBe('sore');
    expect(ask('My wrist', 'workout', ['hurt:knee', 'hurt:back'])).toBe('hurt-elsewhere');
    for (const words of ['Is it ok to exercise with high blood pressure?', 'I fell over yesterday', 'My arthritis is playing up']) expect(ask(words, 'today')).toBe('health');
    for (const words of ['Skip today', 'Cancel today’s workout', 'I’d rather rest today', 'I can’t make it today']) expect(ask(words, 'today')).toBe('rest-today');
    expect(ask('Can I move this to tomorrow?', 'today')).toBe('move:wed>thu');
    expect(ask('Do this on Saturday', 'today')).toBe('move:wed>sat');
    expect(ask('No push-ups today', 'today')).toBe('leave:push-up');
    expect(ask('Can’t face it', 'workout')).toBe('tired');
    expect(ask('Pause', 'workout')).toBe('pause');
    expect(ask('Thank you', 'plan')).toBe('thanks');
    expect(ask('Yes please', 'today', ['shorter'])).toBe('shorter');
    // Another day is never changed by changing today.
    const plan = sampleApp('plan', false);
    expect(understand('Make Friday shorter', 'plan', plan, []).reply(plan)).toMatchObject({ steps: [], offers: ['open:fri'] });
    expect(understand('Give me an easier week', 'plan', plan, []).reply(plan).steps).toHaveLength(0);
    expect(understand('Take Friday off', 'plan', plan, []).reply(plan).offers).toContain('move:fri>sat');
  });

  test('only today’s own workout can be brought back to today, so the Workout page is always true', () => {
    const app = sampleApp('plan', false);
    const freed = intentById('rest-today').reply(app).steps.reduce((now, step) => step.apply(now), app);
    expect(intentById('move:fri>wed').reply(freed)).toMatchObject({ steps: [], offers: ['move:thu>wed'] });
    const back = intentById('move:thu>wed').reply(freed);
    expect(back.steps.reduce((now, step) => step.apply(now), freed)).toEqual(app);
  });

  test('plain gym sentences do what a tap would do, and can be put back', async () => {
    const app = sampleApp('workout', true);
    const done = (words: string) => {
      const reply = understand(words, 'workout', app, []).reply(app);
      const next = reply.steps.reduce((now, step) => step.apply(now), app);
      expect(reply.undo!(next, app)).toEqual(app);
      return next.workout.blocks[0].sets;
    };
    expect(done('I only managed six')[2]).toMatchObject({ reps: 6, done: true });
    expect(done('Add one more set')).toHaveLength(5);
    expect(done('two more sets')).toHaveLength(6);
    expect(done('one less set')).toHaveLength(3);
    expect(done('make it 12 kilos').slice(2).map((set) => set.kg)).toEqual([12, 12]);
    // A big jump is asked about, never made, and another day is never changed from here.
    for (const words of ['make it 50 kg', 'add a set on Friday', 'start my workout', 'one set left?']) expect(understand(words, 'workout', app, []).reply(app).steps).toHaveLength(0);
    for (const words of ['I can’t feel my left arm', 'I have chest pain']) expect(understand(words, 'today', app, []).reply(app).urgent).toBe(true);
    // Saying a set is done starts its rest, just as tapping does.
    await render(inColumn(<VoiceCoach state="workout" />));
    await fireEvent.press(screen.getByTestId('voice-disc'));
    await ask('I finished that set');
    await settleChange(1);
    await fireEvent.press(screen.getByTestId('voice-keep'));
    expect(screen.getByTestId('voice-seat-ready')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('voice-note-undo'));
    expect(screen.getByTestId('voice-seat-log')).toBeTruthy();
  });

  test('questions about training are answered with the numbers on Progress', () => {
    const app = sampleApp('progress', false);
    const said = (words: string) => understand(words, 'progress', app, []).reply(app).headline;
    expect(said('How many workouts have I done this year?')).toBe('64 workouts and 38,072 kg so far.');
    expect(said('What did I do last week?')).toBe('Last week: 3 workouts, 2,896 kg.');
    expect(said('Am I getting stronger?')).toBe('Yes, you are.');
    expect(said('Show me September')).toBe('September: 8,640 kg.');
  });

  test('today’s workout can move to another day and come back', () => {
    const app = sampleApp('today', false);
    for (const id of ['rest-today', 'move:wed>sat'] as const) {
      const reply = intentById(id).reply(app);
      const moved = reply.steps.reduce((now, step) => step.apply(now), app);
      expect(moved.week.find((day) => day.today)!.item).toBeNull();
      expect(reply.undo!(moved, app)).toEqual(app);
    }
  });

  test('a tapped suggestion is never quoted back as something the person said', async () => {
    await render(inColumn(<VoiceCoach state="pause" />));
    expect(screen.getByTestId('voice-carry-on')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('voice-suggestion-2'));
    await settle(voice.pace.think);
    expect(screen.getByTestId('voice-answer-headline').props.children).toBe('Where does it hurt?');
    expect(screen.queryByTestId('voice-question')).toBeNull();
  });

  test('once something hurts, a plain swap keeps clear of it', async () => {
    await render(inColumn(<VoiceCoach state="workout" />));
    await fireEvent.press(screen.getByTestId('voice-disc'));
    await ask('My back hurts');
    await settle(voice.pace.think);
    await ask('swap');
    await settle(voice.pace.think);
    await settleChange(4);
    expect(screen.getByLabelText(/^Set 3, Calf raise/)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('voice-undo'));
    expect(screen.getByLabelText(/^Set 3, Dumbbell squat/)).toBeTruthy();
  });

  test('another look at the charts offers the way back, not Put back', async () => {
    await render(inColumn(<VoiceCoach state="progress" />));
    await fireEvent.press(screen.getByTestId('voice-disc'));
    await fireEvent.changeText(screen.getByTestId('voice-input'), 'Just show my squats');
    await fireEvent.press(screen.getByTestId('voice-disc'));
    await settle(voice.pace.think);
    await settle(voice.pace.step + voice.pace.land + voice.pace.finish);
    expect(screen.queryByTestId('voice-keep')).toBeNull();
    expect(screen.getByText('Show everything again')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('voice-close'));
    expect(screen.queryByTestId('voice-note')).toBeNull();
  });

  test('shows both places for the coach, and opens the one that is tapped', async () => {
    await render(inColumn(<VoiceCoach state="places" />));
    expect(screen.getByTestId('voice-place-corner')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('voice-place-bar'));
    expect(screen.queryByTestId('voice-places')).toBeNull();
    expect(screen.getByTestId('voice-dock')).toBeTruthy();
  });
});

describe('Dock and large text', () => {
  const fontSize = (id: string) => StyleSheet.flatten(screen.getByTestId(id).props.style).fontSize as number;

  test('text in the fixed dock stops at the display cap while page text keeps growing', async () => {
    await render(inColumn(<><T testID="page-text">Page</T><Dock><T testID="dock-text">Dock</T></Dock></>, flow.textScale.large));
    expect(fontSize('dock-text')).toBeLessThanOrEqual((typeStyles.body.fontSize ?? 0) * flow.dock.textMaxScale + 0.01);
    expect(fontSize('page-text')).toBeGreaterThan(fontSize('dock-text'));
  });

  test('the community save dock is one compact Save over a text Discard at large text', async () => {
    await render(inColumn(<CommunityFlow state="sharing" />, flow.textScale.ax2));
    await fireEvent(screen.getByTestId('community-share-participation-switch'), 'valueChange', true);
    expect(screen.getByTestId('community-save-bar')).toBeTruthy();
    expect(screen.getByTestId('community-save')).toBeTruthy();
    expect(screen.getByTestId('community-discard')).toBeTruthy();
  });
});

describe('Community v7', () => {
  test('starts with the audience mirror and every choice Off', async () => {
    await render(inColumn(<CommunityFlow state="sharing" />));
    expect(screen.getByTestId('community-mirror')).toBeTruthy();
    expect(screen.getByTestId('community-mirror-empty')).toBeTruthy();
    for (const id of ['participation', 'workout', 'workoutMinutes', 'planAdherence', 'streakDays']) {
      expect(screen.getByTestId(`community-share-${id}-state`).props.children).toBe('Off');
    }
    expect(screen.queryByTestId('community-save')).toBeNull();
  });

  test('a changed choice is labelled not saved yet, previews on the mirror, and saves only after Save', async () => {
    await render(inColumn(<CommunityFlow state="sharing" />));
    await fireEvent(screen.getByTestId('community-share-participation-switch'), 'valueChange', true);
    expect(screen.getByTestId('community-share-participation-proposed')).toBeTruthy();
    expect(screen.getByTestId('community-mirror-tag')).toBeTruthy();
    expect(screen.getByText('Preview · not saved yet')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('community-save'));
    await settle(flow.mirror.saveMs);
    expect(screen.getByTestId('community-saved')).toBeTruthy();
    expect(screen.getByTestId('community-share-participation-saved')).toBeTruthy();
    expect(screen.getByText('Showing now')).toBeTruthy();
  });

  test('a failed save keeps the choices and offers Retry beside Discard', async () => {
    await render(inColumn(<CommunityFlow state="save-error" />));
    expect(screen.getByTestId('community-save-error')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('community-retry'));
    await settle(flow.mirror.saveMs);
    expect(screen.getByTestId('community-saved')).toBeTruthy();
  });

  test('the group view checks in with one choice and one button', async () => {
    await render(inColumn(<CommunityFlow state="group" />));
    expect(disabled('community-checkin-share')).toBe(true);
    await fireEvent.press(screen.getByTestId('community-checkin-at_my_pace'));
    expect(disabled('community-checkin-share')).toBe(false);
    await fireEvent.press(screen.getByTestId('community-checkin-share'));
    expect(screen.getByTestId('community-checked-in')).toBeTruthy();
  });
});

describe('Body: form review and measurements', () => {
  test('form review draws the stage as one labelled image and moves between reps', async () => {
    await render(inColumn(<BodyFlow state="review" />));
    expect(screen.getByTestId('review-stage').props.accessibilityRole).toBe('image');
    expect(screen.getByTestId('review-rep-title').props.children).toBe('Rep 4 of 5');
    await fireEvent.press(screen.getByTestId('review-rep-2'));
    expect(screen.getByTestId('review-rep-title').props.children).toBe('Rep 2 of 5');
    expect(screen.getByTestId('review-readouts')).toBeTruthy();
  });

  test('with Reduce Motion the play button steps to the next moment, wraps at the end, and says so', async () => {
    await render(inColumn(<BodyFlow state="review" />));
    expect(screen.getByTestId('review-reduce-note')).toBeTruthy();
    expect(screen.getByTestId('review-play').props.accessibilityLabel).toBe('Next moment of this rep');
    // Rep 4 opens halfway up; the next moment is the top, then the loop starts again from the first.
    expect(screen.getByTestId('review-part-up').props.accessibilityState.selected).toBe(true);
    await fireEvent.press(screen.getByTestId('review-play'));
    expect(screen.getByTestId('review-stage').props.accessibilityLabel).toMatch(/standing up/);
    await fireEvent.press(screen.getByTestId('review-play'));
    expect(screen.getByTestId('review-part-down').props.accessibilityState.selected).toBe(true);
    expect(screen.getByTestId('review-stage').props.accessibilityLabel).toMatch(/lowering/);
  });

  test('the clock counts the rep in real seconds and the strip reads four values for the moment on the stage', async () => {
    await render(inColumn(<BodyFlow state="review" />));
    const rep = (SAMPLE_SET.reps as readonly RepReview[])[3];
    const total = rep.seconds.down + rep.seconds.pause + rep.seconds.up;
    await fireEvent.press(screen.getByTestId('review-part-down'));
    expect(screen.getByTestId('review-clock').props.children).toBe('0.0 s');
    await fireEvent.press(screen.getByTestId('review-part-up'));
    expect(screen.getByTestId('review-clock').props.children).toBe(`${((partStart(rep, 'up') + 0.0001) * total).toFixed(1)} s`);
    expect(screen.getByText(`of ${total.toFixed(1)} s`)).toBeTruthy();
    for (const reading of [/^Knee \d+°$/, /^Hip \d+°$/, /^Back lean \d+°$/, /^(Bar (ahead|behind) \d+\.\d cm|Bar On line)$/]) {
      expect(screen.getByLabelText(reading)).toBeTruthy();
    }
    // Reduce Motion never plays, so there is nothing to slow down.
    expect(screen.queryByTestId('review-slow')).toBeNull();
  });

  test('half speed is a switch, and scrubbing into the next part of the rep ticks once', async () => {
    const tick = jest.spyOn(Haptics, 'selectionAsync').mockResolvedValue(undefined);
    try {
      await render(<FoundationProvider reduceMotion={false}><FlowColumn><BodyFlow state="review" /></FlowColumn></FoundationProvider>);
      expect(screen.getByTestId('review-slow').props.accessibilityRole).toBe('switch');
      expect(screen.getByTestId('review-slow').props.accessibilityState.checked).toBe(false);
      await fireEvent.press(screen.getByTestId('review-slow'));
      expect(screen.getByTestId('review-slow').props.accessibilityState.checked).toBe(true);

      // Rep 4 opens halfway up: a nudge forward stays in the same part, a long nudge back crosses into the pause.
      const track = screen.getByTestId('review-track');
      tick.mockClear();
      await fireEvent(track, 'accessibilityAction', { nativeEvent: { actionName: 'increment' } });
      expect(tick).not.toHaveBeenCalled();
      for (let step = 0; step < 4 && screen.getByTestId('review-part-up').props.accessibilityState.selected; step += 1) {
        await fireEvent(track, 'accessibilityAction', { nativeEvent: { actionName: 'decrement' } });
      }
      expect(screen.getByTestId('review-part-up').props.accessibilityState.selected).toBe(false);
      expect(tick).toHaveBeenCalledTimes(1);
    } finally {
      tick.mockRestore();
    }
  });

  test('an empty review explains how to film a set', async () => {
    await render(inColumn(<BodyFlow state="review-empty" />));
    expect(screen.getByTestId('review-empty')).toBeTruthy();
    expect(screen.queryByTestId('review-stage')).toBeNull();
  });

  test('saving a measurement stays unavailable until the person agrees to save, and says why', async () => {
    await render(inColumn(<BodyFlow state="first-entry" />));
    expect(disabled('measure-save')).toBe(true);
    expect(screen.getByTestId('measure-save-reason')).toBeTruthy();
    await fireEvent(screen.getByTestId('measure-consent-toggle-switch'), 'valueChange', true);
    expect(disabled('measure-save')).toBe(false);
  });

  test('deleting an entry asks first, names exactly what is removed, and keeps it on Keep', async () => {
    await render(inColumn(<BodyFlow state="delete" />));
    expect(screen.getByTestId('measure-delete')).toBeTruthy();
    expect(screen.getByText('Delete this entry?')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('measure-delete-cancel'));
    expect(screen.queryByTestId('measure-delete')).toBeNull();
    expect(screen.getByTestId('measure-history')).toBeTruthy();
  });
});

describe('Form review stage readings', () => {
  const reps = SAMPLE_SET.reps as readonly RepReview[];
  // Stage units per screen point: a stage 375, 320, 288, 256 and 228 pt wide (the viewBox is 320 units wide).
  const scales = [0.85, 1, 1.11, 1.25, 1.4];
  const platePx = (rep: RepReview, progress: number): Box => {
    const frame = reviewFrame(rep, progress);
    return { x: frame.bar[0] + flow.stage.rigShift - flow.stage.plateRadius, y: frame.bar[1] - flow.stage.plateRadius, w: 2 * flow.stage.plateRadius, h: 2 * flow.stage.plateRadius };
  };

  test('every reading stays on the stage, clear of every other reading and of the bar plate, at every moment and width', () => {
    const failures: string[] = [];
    for (const unitsPerPt of scales) {
      for (const rep of reps) {
        for (let step = 0; step <= 50; step += 1) {
          const progress = step / 50;
          const frame = reviewFrame(rep, progress);
          const overlays = stageOverlays(rep, frame, progress, unitsPerPt);
          const named: [string, Box][] = [
            ['phase', overlays.phase.box], ['depth', overlays.depth.box], ['knee', overlays.knee.box], ['hip', overlays.hip.box],
            ['plate', platePx(rep, progress)],
          ];
          if (overlays.drift) named.push(['drift', overlays.drift.pill.box]);
          const where = `rep ${rep.id} at ${progress} (${unitsPerPt} units/pt)`;
          for (const [name, box] of named) {
            if (box.x < 0 || box.y < 0 || box.x + box.w > flow.stage.boxWidth || box.y + box.h > flow.stage.boxHeight) failures.push(`${name} leaves the stage: ${where}`);
          }
          for (let a = 0; a < named.length; a += 1) {
            for (let b = a + 1; b < named.length; b += 1) {
              if (overlaps(named[a][1], named[b][1])) failures.push(`${named[a][0]} covers ${named[b][0]}: ${where}`);
            }
          }
        }
      }
    }
    expect(failures).toEqual([]);
  });

  test('readings keep one size in screen points whatever width the stage is shown at', () => {
    const rep = reps[3];
    const progress = openingProgress(rep);
    const frame = reviewFrame(rep, progress);
    for (const unitsPerPt of scales) {
      const overlays = stageOverlays(rep, frame, progress, unitsPerPt);
      const heightInPoints = (box: Box) => box.h / unitsPerPt;
      expect(overlays.knee.size / unitsPerPt).toBeCloseTo(flow.stage.calloutPt, 5);
      expect(heightInPoints(overlays.knee.box)).toBeCloseTo(flow.stage.pillHeightEm * flow.stage.calloutPt, 5);
      expect(heightInPoints(overlays.hip.box)).toBeCloseTo(flow.stage.pillHeightEm * flow.stage.calloutPt, 5);
      expect(overlays.drift).not.toBeNull();
      expect(heightInPoints(overlays.drift!.pill.box)).toBeCloseTo(flow.stage.pillHeightEm * flow.stage.calloutPt, 5);
      expect(overlays.phase.size / unitsPerPt).toBeCloseTo(flow.stage.hudPt, 5);
      expect(overlays.depth.size / unitsPerPt).toBeCloseTo(flow.stage.hudPt, 5);
      expect(overlays.stroke / unitsPerPt).toBeCloseTo(flow.stage.pillStrokePt, 5);
    }
  });

  test('the drift dimension runs from the mid-foot line to the bar, reads the same distance as the bar path, and is gone on the line', () => {
    const rep = reps[3];
    const drifting = openingProgress(rep);
    const frame = reviewFrame(rep, drifting);
    const overlays = stageOverlays(rep, frame, drifting, 1);
    const offsetCm = (frame.bar[0] - REVIEW_LINE_X) * CM_PER_UNIT;
    expect(offsetCm).toBeGreaterThan(flow.stage.dimMinCm);
    expect(overlays.drift?.pill.text).toBe(`${offsetCm.toFixed(1)} cm`);
    expect(overlays.drift?.x1).toBe(REVIEW_LINE_X + flow.stage.rigShift);
    expect(overlays.drift?.x2).toBeCloseTo(frame.bar[0] + flow.stage.rigShift, 5);
    // It sits above the plate it measures, never over it.
    expect(overlays.drift!.y).toBeLessThan(frame.bar[1] - flow.stage.plateRadius);

    for (const progress of [0, partStart(rep, 'pause') + 0.0001, 1]) {
      expect(stageOverlays(rep, reviewFrame(rep, progress), progress, 1).drift).toBeNull();
    }
    // A steady rep never leaves the line by more than a centimetre or so: nothing to dimension for most of it.
    const quiet = reps[0];
    expect(stageOverlays(quiet, reviewFrame(quiet, 0), 0, 1).drift).toBeNull();
  });

  test('the badges name the moment of the rep and where the hip is against the knee line, and agree with the depth readout', () => {
    const rep = reps[3];
    const start = stageOverlays(rep, reviewFrame(rep, 0), 0, 1);
    expect(start.phase.text).toBe('Down · 0.0 s');
    expect(start.depth.text).toMatch(/^Hip \d+ cm above$/);
    for (const item of [reps[3], reps[4], reps[0]]) {
      const bottomAt = partStart(item, 'pause') + 0.0001;
      const bottom = stageOverlays(item, reviewFrame(item, bottomAt), bottomAt, 1);
      expect(bottom.phase.text).toMatch(/^Pause · /);
      const { depth } = repReadout(item);
      // Level reads "Hip level"; otherwise the side the badge names is the side the Depth readout names.
      expect(bottom.depth.text).toMatch(depth === 'level' ? /^Hip level$/ : new RegExp(`^Hip \\d+ cm ${depth}$`));
    }
    // Rep 5 stopped a little high: its badge must never say the hip is below the knee line.
    const high = partStart(reps[4], 'pause') + 0.0001;
    expect(stageOverlays(reps[4], reviewFrame(reps[4], high), high, 1).depth.text).toMatch(/above$/);
  });
});
