// FPL-02 Sheet: it honours the app's Reduce Motion, keeps save/confirm actions pinned above the keyboard and home
// indicator (scrolling with the content only at accessibility text sizes), and closes from the Close button, the
// accessibility escape gesture and, on web, a tap on the scrim.
import React from 'react';
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react-native';
import { Dimensions, Keyboard, Platform, StyleSheet, Text, type ViewStyle } from 'react-native';
import { MotionProvider } from '../../src/features/shared/motionProvider';
import { L, t } from '../../src/features/shared/tokens';
import { Sheet, type SheetProps } from '../../src/features/shared/ui';
import { TextScaleOverride } from '../../src/variants/a/theme';

// A pass-through KeyboardAvoidingView, so the offset the sheet hands it can be read off the rendered tree.
jest.mock('react-native/Libraries/Components/Keyboard/KeyboardAvoidingView', () => {
  const { createElement } = jest.requireActual<typeof import('react')>('react');
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return { __esModule: true, default: (props: Record<string, unknown>) => createElement(View, props) };
});

const WINDOW = { width: 402, height: 874, scale: 3, fontScale: 1 };

type Options = Partial<SheetProps> & { reduceMotion?: boolean; fontScale?: number };
function sheet({ reduceMotion = false, fontScale = 1, ...props }: Options = {}) {
  return (
    <MotionProvider reduceMotion={reduceMotion}>
      <TextScaleOverride fontScale={fontScale}>
        <Sheet visible title="Edit set" onClose={() => undefined} testID="edit" closeTestID="edit-close"
          actions={<Text testID="edit-save">Save</Text>} {...props}>
          <Text testID="edit-body">Reps and load</Text>
        </Sheet>
      </TextScaleOverride>
    </MotionProvider>
  );
}

const flat = (style: unknown) => StyleSheet.flatten(style as ViewStyle) as ViewStyle;
type Host = NonNullable<typeof screen.root>;
/** The host Modal around the sheet body. */
function modal(): Record<string, unknown> {
  let node: Host | null = screen.getByTestId('edit').parent as Host | null;
  while (node && node.type !== 'Modal') node = node.parent as Host | null;
  if (!node) throw new Error('No Modal around the sheet');
  return node.props;
}
const scroller = () => screen.getByTestId('edit-scroll');

let keyboard: Record<string, () => void>;
beforeEach(() => {
  jest.spyOn(Dimensions, 'get').mockImplementation(() => WINDOW as ReturnType<typeof Dimensions.get>);
  keyboard = {};
  jest.spyOn(Keyboard, 'isVisible').mockReturnValue(false);
  jest.spyOn(Keyboard, 'addListener').mockImplementation(((event: string, listener: () => void) => {
    keyboard[event] = listener;
    return { remove: () => { delete keyboard[event]; } };
  }) as unknown as typeof Keyboard.addListener);
});
afterEach(async () => { await cleanup(); });

describe('Sheet presentation', () => {
  test('slides up as a form sheet, or a page sheet when large', async () => {
    const view = await render(sheet());
    expect(modal()).toMatchObject({ animationType: 'slide', presentationStyle: 'formSheet' });
    await view.rerender(sheet({ large: true }));
    expect(modal().presentationStyle).toBe('pageSheet');
  });

  test('crossfades instead of sliding when the app asks for reduced motion', async () => {
    await render(sheet({ reduceMotion: true }));
    expect(modal().animationType).toBe('fade');
  });

  test('a closed sheet mounts no body', async () => {
    await render(sheet({ visible: false }));
    expect(screen.queryByTestId('edit')).toBeNull();
    expect(keyboard).toEqual({});
  });

  test('the test ID covers the whole modal body, which traps assistive focus and closes on escape', async () => {
    const onClose = jest.fn();
    await render(sheet({ onClose }));
    const root = screen.getByTestId('edit');
    expect(root.props.accessibilityViewIsModal).toBe(true);
    expect(within(root).getByTestId('edit-body')).toBeTruthy();
    expect(within(root).getByTestId('edit-save')).toBeTruthy();
    expect(within(root).getByRole('header', { name: 'Edit set' })).toBeTruthy();
    await fireEvent(root, 'accessibilityEscape');
    expect(onClose).toHaveBeenCalledTimes(1);
    await fireEvent.press(screen.getByTestId('edit-close'));
    expect(onClose).toHaveBeenCalledTimes(2);
    expect(screen.getByTestId('edit-close').props.accessibilityLabel).toBe('Close');
  });
});

describe('Sheet actions', () => {
  test('pins the actions below the scrolling content at standard text', async () => {
    await render(sheet());
    const footer = screen.getByTestId('edit-footer');
    expect(within(footer).getByTestId('edit-save')).toBeTruthy();
    expect(within(scroller()).queryByTestId('edit-save')).toBeNull();
    expect(within(scroller()).getByTestId('edit-body')).toBeTruthy();
  });

  test('lets the actions scroll with the content at accessibility text sizes', async () => {
    await render(sheet({ fontScale: 2 }));
    expect(screen.queryByTestId('edit-footer')).toBeNull();
    expect(within(scroller()).getByTestId('edit-save')).toBeTruthy();
  });

  test('anchored and inline placements override the text-size default', async () => {
    const view = await render(sheet({ fontScale: 2, actionsPlacement: 'anchored' }));
    expect(within(screen.getByTestId('edit-footer')).getByTestId('edit-save')).toBeTruthy();
    await view.rerender(sheet({ actionsPlacement: 'inline' }));
    expect(screen.queryByTestId('edit-footer')).toBeNull();
    expect(within(scroller()).getByTestId('edit-save')).toBeTruthy();
  });

  test('the footer slot is always pinned, under the actions', async () => {
    await render(sheet({ fontScale: 2, footer: <Text testID="edit-note">Saved to this workout only</Text> }));
    const footer = screen.getByTestId('edit-footer');
    expect(within(footer).getByTestId('edit-note')).toBeTruthy();
    // At this size the actions still scroll; only the note stays put.
    expect(within(footer).queryByTestId('edit-save')).toBeNull();
  });

  test('a sheet without actions or footer has no pinned bar', async () => {
    await render(sheet({ actions: undefined }));
    expect(screen.queryByTestId('edit-footer')).toBeNull();
  });
});

describe('Sheet keyboard', () => {
  test('measures the keyboard against the presented sheet, not the window', async () => {
    await render(sheet());
    expect(screen.getByTestId('edit').props).toMatchObject({ behavior: 'padding', keyboardVerticalOffset: 0 });
    await fireEvent(screen.getByTestId('edit'), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 402, height: 780 } } });
    expect(screen.getByTestId('edit').props.keyboardVerticalOffset).toBe(WINDOW.height - 780);
  });

  test('tucks the pinned actions against the keyboard while it is up and back above the home indicator after', async () => {
    await render(sheet());
    const resting = flat(screen.getByTestId('edit-footer').props.style).paddingBottom;
    expect(resting).toBeGreaterThanOrEqual(L.footer.paddingBottom);
    expect(keyboard.keyboardWillShow).toBeDefined();
    await act(async () => keyboard.keyboardWillShow());
    expect(flat(screen.getByTestId('edit-footer').props.style).paddingBottom).toBe(L.footer.paddingTop);
    await act(async () => keyboard.keyboardWillHide());
    expect(flat(screen.getByTestId('edit-footer').props.style).paddingBottom).toBe(resting);
  });
});

describe('Sheet scroll edges', () => {
  test('a hairline appears under the header once content scrolls beneath it', async () => {
    await render(sheet());
    const header = () => flat(screen.getByTestId('edit-header').props.style);
    expect(header().borderColor).toBe(t.color.transparent);
    await fireEvent(scroller(), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 402, height: 300 } } });
    await fireEvent(scroller(), 'contentSizeChange', 402, 900);
    // Content runs on below the pinned actions, so their bar shows its edge.
    expect(flat(screen.getByTestId('edit-footer').props.style).borderColor).toBe(t.color.line);
    await fireEvent.scroll(scroller(), { nativeEvent: { contentOffset: { x: 0, y: 600 }, contentSize: { width: 402, height: 900 }, layoutMeasurement: { width: 402, height: 300 } } });
    expect(flat(screen.getByTestId('edit-footer').props.style).borderColor).toBe(t.color.transparent);
    expect(header().borderColor).toBe(t.color.line);
  });
});

describe('Sheet on web', () => {
  const os = Platform.OS;
  beforeEach(() => { Object.defineProperty(Platform, 'OS', { value: 'web', configurable: true }); });
  afterEach(() => { Object.defineProperty(Platform, 'OS', { value: os, configurable: true }); });

  test('fades in over the theme scrim, which closes the sheet when tapped', async () => {
    const onClose = jest.fn();
    await render(sheet({ onClose }));
    expect(modal()).toMatchObject({ transparent: true, animationType: 'fade' });
    const scrim = screen.getByTestId('edit-scrim', { includeHiddenElements: true });
    expect(flat(scrim.props.style).backgroundColor).toBe(t.color.scrim);
    expect(scrim.props.accessibilityElementsHidden).toBe(true);
    await fireEvent.press(scrim);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(flat(screen.getByTestId('edit').props.style).maxHeight).toBe(WINDOW.height - L.sheet.largeTop);
  });
});
