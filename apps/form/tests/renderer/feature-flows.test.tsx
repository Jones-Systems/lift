import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { findGalleryPage, galleryPages, GalleryPageView } from '../../src/gallery/registry';
import { contrastRatio } from '../../src/features/shared/contrast';
import { FoundationProvider } from '../../src/features/shared/foundation';
import { BodyFlow, BODY_STATES } from '../../src/features/feature-flows/body/BodyFlow';
import { CommunityFlow, COMMUNITY_STATES } from '../../src/features/feature-flows/community/Community';
import { FLOWS } from '../../src/features/feature-flows/FeatureFlowsGallery';
import {
  FLOW_IDS, LIST, mergeQuery, parseSelection, resolveState, selectionQuery,
} from '../../src/features/feature-flows/galleryModel';
import { FlowColumn } from '../../src/features/feature-flows/kit';
import { MarginNote } from '../../src/features/feature-flows/margin/MarginNote';
import { Membership, MEMBERSHIP_STATES } from '../../src/features/feature-flows/membership/Membership';
import { flow, flowTextPairs, light, t } from '../../src/features/feature-flows/tokens';
import { VoiceCoach, VOICE_STATES } from '../../src/features/feature-flows/voice/VoiceCoach';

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
    await render(inColumn(<MarginNote state="entry" />));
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
    await render(inColumn(<MarginNote state="review" />));
    await fireEvent(screen.getByTestId('margin-details-toggle-switch'), 'valueChange', true);
    expect(screen.getByTestId('margin-details-toggle-state').props.children).toBe('On');
    await fireEvent.press(screen.getByTestId('margin-send'));
    await settle(flow.margin.sendMs);
    expect(screen.getByTestId('margin-details-state').props.children).toBe('Included with this note.');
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
  test('the dock is fixed in every state, and the disc is green only while the microphone is live', async () => {
    for (const { id } of VOICE_STATES) {
      const view = await render(inColumn(<VoiceCoach state={id} />));
      expect(screen.getByTestId('voice-dock')).toBeTruthy();
      expect(screen.queryByTestId('voice-disc-glow') !== null).toBe(id === 'listening');
      expect(screen.queryByTestId('voice-disc-halo', { includeHiddenElements: true }) !== null).toBe(id === 'listening');
      await view.unmount();
    }
  });

  test('asks by voice, thinks, then answers above the words it answers', async () => {
    await render(inColumn(<VoiceCoach state="ready" />));
    await fireEvent.press(screen.getByTestId('voice-disc'));
    expect(screen.getByTestId('voice-meter', { includeHiddenElements: true })).toBeTruthy();
    await fireEvent.press(screen.getByTestId('voice-disc'));
    expect(screen.getByTestId('voice-thinking')).toBeTruthy();
    await settle(flow.disc.answerMs);

    expect(screen.getByTestId('voice-answer')).toBeTruthy();
    expect(screen.getByTestId('voice-asked')).toBeTruthy();
    // Reading order is tree order: the answer comes before the words it answers.
    const order = testIdsInOrder(screen.toJSON());
    expect(order.indexOf('voice-answer')).toBeGreaterThanOrEqual(0);
    expect(order.indexOf('voice-answer')).toBeLessThan(order.indexOf('voice-asked'));
    expect(screen.getByTestId('voice-answer-headline').props.children).toMatch(/60 kg/);
  });

  test('typing is one tap away, including when the microphone is off', async () => {
    await render(inColumn(<VoiceCoach state="denied" />));
    expect(screen.getByTestId('voice-denied')).toBeTruthy();
    expect(disabled('voice-disc')).toBe(true);
    await fireEvent.press(screen.getByTestId('voice-type'));
    expect(screen.getByTestId('voice-composer')).toBeTruthy();
    expect(disabled('voice-send')).toBe(true);
    await fireEvent.changeText(screen.getByTestId('voice-input'), 'Should I rest longer?');
    expect(disabled('voice-send')).toBe(false);
    await fireEvent.press(screen.getByTestId('voice-send'));
    expect(screen.getByTestId('voice-thinking')).toBeTruthy();
  });

  test('stacks the typed composer under large text so the field keeps the full width', async () => {
    await render(inColumn(<VoiceCoach state="typed" />, flow.textScale.ax2));
    expect(screen.getByTestId('voice-composer')).toBeTruthy();
    expect(screen.getByTestId('voice-input').props.numberOfLines).toBe(flow.disc.composerRowsLarge);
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
