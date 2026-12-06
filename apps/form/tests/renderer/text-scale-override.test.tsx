// The gallery's text-size emulation. RN-web never scales text, so `TextScaleOverride` stands in for the system text
// scale: `Txt` and the v3 `StepTitle` scale their own type, and `useTextScale` reports the override. Without an
// override nothing may change: the same style object, native scaling left on. The existing snapshots (the
// `auth-variants` base entry) prove the rest of the tree.
import React, { type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { cleanup, render, screen } from '@testing-library/react-native';
import { Dimensions, StyleSheet } from 'react-native';
import { StepTitle } from '../../src/features/onboarding/v3/controls';
import { Txt } from '../../src/variants/a/primitives';
import { TextScaleOverride, maxMultiplier, typeStyles, useTextScale, useTypeStyle, type TypeRole } from '../../src/variants/a/theme';
import { tokens } from '../../src/variants/a/tokens';

/** The system text scale for these tests: Standard. Jest's own window default is 2 (Large). */
function systemFontScale(fontScale: number) {
  jest.spyOn(Dimensions, 'get').mockImplementation(() => ({ width: 402, height: 874, scale: 3, fontScale }) as ReturnType<typeof Dimensions.get>);
}

beforeEach(() => systemFontScale(1));
afterEach(async () => { await cleanup(); });

type Seen = { style: ReturnType<typeof useTypeStyle>; scale: ReturnType<typeof useTextScale> };
function Probe({ role, seen }: { role: TypeRole; seen: Seen[] }) {
  seen.push({ style: useTypeStyle(role), scale: useTextScale() });
  return null;
}
async function probe(role: TypeRole, wrap: (children: ReactNode) => ReactNode = children => children): Promise<Seen> {
  const seen: Seen[] = [];
  await render(<>{wrap(<Probe role={role} seen={seen} />)}</>);
  return seen[seen.length - 1];
}

const flat = (testID: string) => StyleSheet.flatten(screen.getByTestId(testID).props.style) as { fontSize: number; lineHeight: number };

describe('without an override', () => {
  test('every role answers with the same typeStyles object and leaves native scaling on', async () => {
    for (const role of Object.keys(tokens.type) as TypeRole[]) {
      const { style } = await probe(role);
      expect(style.style).toBe(typeStyles[role]);
      expect(style.noNativeScaling).toBe(false);
      await cleanup();
    }
  });

  test('Txt keeps the exact style and the default native text scaling', async () => {
    await render(<Txt role="body" testID="plain">Plain</Txt>);
    const element = screen.getByTestId('plain');
    // An override is the only thing that sets `allowFontScaling`; without one the prop is not there at all.
    expect('allowFontScaling' in element.props).toBe(false);
    expect(flat('plain').fontSize).toBe(tokens.type.body.fontSize);
    expect(flat('plain').lineHeight).toBe(tokens.type.body.lineHeight);
  });

  test('useTextScale reports the system scale', async () => {
    systemFontScale(2.35);
    const { scale } = await probe('body');
    expect(scale.fontScale).toBe(2.35);
    expect(scale.large).toBe(true);
  });
});

describe('with TextScaleOverride', () => {
  test('1.0 is its own size: native scaling is off even at Standard, and the scale does not follow the system', async () => {
    systemFontScale(2.35);
    const { style, scale } = await probe('body', children => <TextScaleOverride fontScale={1}>{children}</TextScaleOverride>);
    expect(scale.fontScale).toBe(1);
    expect(scale.large).toBe(false);
    expect(style.noNativeScaling).toBe(true);
    expect(style.style.fontSize).toBe(tokens.type.body.fontSize);
  });

  test('2.35 scales body ×2.35, caps display at ×1.5, turns native scaling off and switches to the large layout', async () => {
    await render(
      <TextScaleOverride fontScale={2.35}>
        <Txt role="body" testID="body">Body</Txt>
        <Txt role="display" testID="display">Display</Txt>
      </TextScaleOverride>,
    );
    expect(flat('body').fontSize).toBeCloseTo(tokens.type.body.fontSize * 2.35, 5);
    expect(flat('body').lineHeight).toBeCloseTo(tokens.type.body.lineHeight * 2.35, 5);
    expect(flat('display').fontSize).toBeCloseTo(tokens.type.display.fontSize * 1.5, 5);
    expect(flat('display').lineHeight).toBeCloseTo(tokens.type.display.lineHeight * 1.5, 5);
    expect(screen.getByTestId('body').props.allowFontScaling).toBe(false);
    expect(screen.getByTestId('display').props.allowFontScaling).toBe(false);
    await cleanup();

    const { scale } = await probe('body', children => <TextScaleOverride fontScale={2.35}>{children}</TextScaleOverride>);
    expect(scale.large).toBe(true);
    expect(scale.fontScale).toBe(2.35);
  });

  test('1.94 is the Standard layout with big text: not large, and scaleFor follows the cap', async () => {
    const { scale } = await probe('body', children => <TextScaleOverride fontScale={1.94}>{children}</TextScaleOverride>);
    expect(scale.large).toBe(false);
    expect(scale.scaleFor('body')).toBe(1.94);
    expect(scale.scaleFor('display')).toBe(maxMultiplier('display'));
    expect(scale.scaleFor('tab')).toBe(tokens.accessibility.referenceTextScale);
  });

  test('StepTitle follows the override, with the display cap, and is untouched without one', async () => {
    await render(<StepTitle text="Plain" testID="plain-title" />);
    expect(flat('plain-title').fontSize).toBe(tokens.type.pageTitle.fontSize);
    expect('allowFontScaling' in screen.getByTestId('plain-title').props).toBe(false);
    await cleanup();

    await render(
      <TextScaleOverride fontScale={2.35}>
        <StepTitle text="Page" testID="page-title" />
        <StepTitle text="Display" display testID="display-title" />
      </TextScaleOverride>,
    );
    expect(flat('page-title').fontSize).toBeCloseTo(tokens.type.pageTitle.fontSize * 1.5, 5);
    expect(flat('display-title').fontSize).toBeCloseTo(tokens.type.display.fontSize * 1.5, 5);
    expect(screen.getByTestId('page-title').props.allowFontScaling).toBe(false);
  });

  test('the innermost override wins, and null hands the subtree back to the system scale', async () => {
    systemFontScale(1.2);
    await render(
      <TextScaleOverride fontScale={1.94}>
        <Txt role="body" testID="outer">Outer</Txt>
        <TextScaleOverride fontScale={2.35}>
          <Txt role="body" testID="inner">Inner</Txt>
        </TextScaleOverride>
        <TextScaleOverride fontScale={null}>
          <Txt role="body" testID="system">System</Txt>
        </TextScaleOverride>
      </TextScaleOverride>,
    );
    expect(flat('outer').fontSize).toBeCloseTo(tokens.type.body.fontSize * 1.94, 5);
    expect(flat('inner').fontSize).toBeCloseTo(tokens.type.body.fontSize * 2.35, 5);
    expect(flat('system').fontSize).toBe(tokens.type.body.fontSize);
    expect('allowFontScaling' in screen.getByTestId('system').props).toBe(false);
  });
});
