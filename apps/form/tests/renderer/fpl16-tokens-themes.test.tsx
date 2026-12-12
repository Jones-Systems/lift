// FPL-16 guardrails for the membership and Connected Health UI. `npm run check:tokens` scans src/variants only, so
// this applies its visual-literal rule (plus JSX size props and colour strings) to the lane's own files. It also keeps
// the static ratchet patterns out, measures every text/background pair the lane uses in all eleven themes, and renders
// both screens under each numbered variant to prove the styles resolve there. Synthetic data only.
import * as fs from 'node:fs';
import * as path from 'node:path';
import { describe, expect, jest, test } from '@jest/globals';
import ts from 'typescript';
import { contrastRatio } from '../../src/features/shared/contrast';
import { resolveTheme } from '../../src/features/shared/tokens';

const SRC = path.resolve(__dirname, '../../src');
const LANE_FILES = [
  'membership/presentation.ts', 'membership/familyPresentation.ts', 'membership/MembershipParts.tsx', 'membership/FamilySection.tsx',
  'membership/MembershipScreen.tsx', 'membership/renderer.tsx', 'membership/screens.ts',
  'wearables/presentation.ts', 'wearables/connection.ts', 'wearables/HealthParts.tsx', 'wearables/HealthScreen.tsx',
  'wearables/renderer.tsx', 'wearables/screens.ts',
].map(file => path.join(SRC, file));
const LANE_TESTS = ['fpl16-membership.test.tsx', 'fpl16-health.test.tsx', 'fpl16-tokens-themes.test.tsx'].map(file => path.join(__dirname, file));

// Same rule as scripts/check-token-styles.cjs, extended to JSX props that take sizes.
const VISUAL = /^(?:color|backgroundColor|border.*Color|fontFamily|fontSize|lineHeight|letterSpacing|padding.*|margin.*|gap|rowGap|columnGap|width|height|minWidth|minHeight|maxWidth|maxHeight|top|right|bottom|left|border.*Width|border.*Radius|shadowRadius|shadowColor|shadowOpacity|opacity|elevation)$/;
const JSX_VISUAL = /^(?:size|strokeWidth|distance)$/;
const INTRINSIC = new Set(['0', '100%', 'auto']);
const COLOUR = /#[0-9a-f]{3,8}\b|\brgba?\(|\bhsla?\(/i;

function numeric(node: ts.Expression): boolean {
  return ts.isNumericLiteral(node) || (ts.isPrefixUnaryExpression(node) && ts.isNumericLiteral(node.operand));
}

function literal(node: ts.Expression): boolean {
  return ts.isNumericLiteral(node) || ts.isStringLiteral(node) || (ts.isPrefixUnaryExpression(node) && ts.isNumericLiteral(node.operand));
}

function visualLiterals(file: string): string[] {
  const source = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const issues: string[] = [];
  const report = (node: ts.Node, name: string, value: ts.Expression) => {
    const text = value.getText(source).replace(/^['"]|['"]$/g, '');
    if (INTRINSIC.has(text) || (name === 'opacity' && text === '1')) return;
    const { line } = source.getLineAndCharacterOfPosition(node.getStart(source));
    issues.push(`${path.relative(SRC, file)}:${line + 1} ${name}: ${value.getText(source)}`);
  };
  const inspect = (node: ts.Node) => {
    if (ts.isPropertyAssignment(node)) {
      const name = node.name.getText(source).replace(/^['"]|['"]$/g, '');
      if (VISUAL.test(name) && literal(node.initializer)) report(node, name, node.initializer);
    } else if (ts.isJsxAttribute(node) && node.initializer) {
      const name = node.name.getText(source);
      const value = ts.isJsxExpression(node.initializer) ? node.initializer.expression : node.initializer;
      // Size props also take named token sizes ("notice"), so only numbers count there.
      if (value && ((VISUAL.test(name) && literal(value)) || (JSX_VISUAL.test(name) && numeric(value)))) report(node, name, value);
    } else if ((ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) && COLOUR.test(node.text)) {
      const { line } = source.getLineAndCharacterOfPosition(node.getStart(source));
      issues.push(`${path.relative(SRC, file)}:${line + 1} colour literal ${node.getText(source)}`);
    }
    ts.forEachChild(node, inspect);
  };
  inspect(source);
  return issues;
}

// Built from parts so this file never contains the patterns it looks for.
const RATCHET: [label: string, pattern: RegExp][] = [
  ['as-any', new RegExp(`\\bas\\s+${'any'}\\b`)],
  ['ts-ignore', new RegExp(`@ts-${'ignore'}`)],
  ['ts-nocheck', new RegExp(`@ts-${'nocheck'}`)],
  ['empty catch', new RegExp(`catch\\s*(?:\\([^)]*\\))?\\s*\\{\\s*\\}|\\.${'catch'}\\(\\s*\\(\\)\\s*=>\\s*\\{\\s*\\}\\s*\\)`)],
  ['skip/only', new RegExp(`\\b(?:test|it|describe)\\.(?:${'skip'}|${'only'})\\b|\\bx(?:test|it|describe)\\(`)],
];

describe('lane source guardrails', () => {
  test('styles in the lane files come from tokens only', () => {
    expect(LANE_FILES.flatMap(visualLiterals)).toEqual([]);
  });

  test('no static ratchet patterns in the lane files or tests', () => {
    const hits = [...LANE_FILES, ...LANE_TESTS].flatMap(file => {
      const text = fs.readFileSync(file, 'utf8');
      return RATCHET.filter(([, pattern]) => pattern.test(text)).map(([label]) => `${path.basename(file)}: ${label}`);
    });
    expect(hits).toEqual([]);
  });

  test('the scan catches the literals it is meant to catch', () => {
    const probe = 'probe.tsx';
    const sample = 'const s = { padding: 12, gap: t.space.s8, color: "#ffffff" };\nconst x = <><Icon size={16} name="info" /><BusyIndicator size="notice" /></>;\n';
    const source = ts.createSourceFile(probe, sample, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
    const found: string[] = [];
    const walk = (node: ts.Node) => {
      if (ts.isPropertyAssignment(node) && VISUAL.test(node.name.getText(source)) && literal(node.initializer)) found.push(node.name.getText(source));
      if (ts.isJsxAttribute(node) && node.initializer && ts.isJsxExpression(node.initializer) && node.initializer.expression
        && JSX_VISUAL.test(node.name.getText(source)) && numeric(node.initializer.expression)) found.push(node.name.getText(source));
      ts.forEachChild(node, walk);
    };
    walk(source);
    expect(found).toEqual(['padding', 'color', 'size']);
  });
});

const THEME_IDS = ['', '01', '02', '03', '04', '05', '06', '07', '08', '09', '10'];

type Pair = [label: string, foreground: string, background: string];

/** Every text colour the lane draws, on every background it draws it on, for one theme. */
function lanePairs(id: string): { base: string; pairs: Pair[] } {
  const { t, light, variant } = resolveTheme(id || undefined);
  const color = t.color;
  const action = variant?.color.actionText ?? color.action;
  const card = variant ? [variant.surfaces.card.fill, ...light.gradient.surface.map(([, stop]) => stop)] : [light.color.surface];
  const page = variant ? [variant.color.canvas, ...light.gradient.page.map(([, stop]) => stop)] : [light.color.paper, light.color.paperDeep];
  const panel = variant ? variant.surfaces.panel.fill : color.atmosphere;
  const sheet = variant ? variant.surfaces.sheet.fill : light.color.surface;
  const pairs: Pair[] = [];
  const on = (where: string, backgrounds: string[], roles: [string, string][]) => {
    for (const background of backgrounds) for (const [role, fg] of roles) pairs.push([`${role} on ${where} ${background}`, fg, background]);
  };
  const neutral: [string, string][] = [['ink', color.ink], ['secondary', color.secondary]];
  const tones: [string, string][] = [['success', color.success], ['warning', color.warning], ['error', color.error]];
  // Status cards and the inbound invitation: neutral text on selection; tone text on its own tone surface.
  on('selection', [color.selection], neutral);
  pairs.push(['success on successSurface', color.success, color.successSurface], ['warning on warningSurface', color.warning, color.warningSurface],
    ['error on errorSurface', color.error, color.errorSurface]);
  // Light cards: sync status, rationale, summary, receipts, entitlement, and plan cards.
  on('card', card, [...neutral, ...tones]);
  // The page: titles, section headers, reasons, family access line, Nav back.
  on('page', page, [...neutral, ...tones, ['action', action]]);
  on('panel', [panel], neutral);
  on('sheet', [sheet], neutral);
  return { base: variant ? variant.color.canvas : light.color.paper, pairs };
}

describe('contrast in every theme', () => {
  test.each(THEME_IDS)('theme "%s": every lane text pair meets WCAG AA', id => {
    const { base, pairs } = lanePairs(id);
    const failures = pairs.flatMap(([label, fg, bg]) => {
      const ratio = contrastRatio(fg, bg, base);
      return ratio < 4.5 ? [`${label}: ${ratio.toFixed(2)}`] : [];
    });
    expect(failures).toEqual([]);
  });
});

describe('renders under each numbered variant', () => {
  test.each(THEME_IDS.filter(Boolean))('variant %s', async id => {
    const previous = process.env.EXPO_PUBLIC_FORM_VARIANT;
    process.env.EXPO_PUBLIC_FORM_VARIANT = id;
    try {
      await jest.isolateModulesAsync(async () => {
        const React = require('react') as typeof import('react');
        const { StyleSheet } = require('react-native') as typeof import('react-native');
        const rntl = require('@testing-library/react-native/pure') as typeof import('@testing-library/react-native');
        const tokens = require('../../src/features/shared/tokens') as typeof import('../../src/features/shared/tokens');
        const { MotionProvider } = require('../../src/features/shared/motionProvider') as typeof import('../../src/features/shared/motionProvider');
        const { HealthConnectionController } = require('../../src/wearables/connection') as typeof import('../../src/wearables/connection');
        const { HealthScreen } = require('../../src/wearables/HealthScreen') as typeof import('../../src/wearables/HealthScreen');
        const { createMembershipConsumer } = require('../../src/membership/membershipConsumer') as typeof import('../../src/membership/membershipConsumer');
        const { MembershipScreen } = require('../../src/membership/MembershipScreen') as typeof import('../../src/membership/MembershipScreen');
        expect(tokens.variantTheme?.id).toBe(id);

        const now = Date.UTC(2026, 11, 11, 12);
        const controller = new HealthConnectionController({
          native: { availability: async () => 'available', requestRead: async () => 'prompted', cancelAll: async () => undefined },
          types: ['workouts', 'steps'], connection: { connectionId: 'connection-a', generation: 1 },
          importer: {
            refresh: async input => (input.type === 'steps' ? { status: 'unknown', pages: 1 } : { status: 'complete', pages: 1 }),
            retryUnknown: async () => ({ status: 'complete', pages: 1 }), disconnect: async () => ({ disconnected: true, purged: true }),
          },
          importInput: type => ({ connectionId: 'connection-a', generation: 1, type, from: '2026-11-11', to: '2026-12-11', cursor: null }),
          lastSyncedAt: now - 48 * 60 * 60 * 1000, newKey: () => 'key', now: () => now, isCurrentSession: () => true,
        });
        await controller.load();
        await controller.sync();

        const account = { accountId: 'member-a', appAccountToken: '11111111-1111-4111-8111-111111111111' };
        const session = {
          account, generation: 'g', isCurrent: () => true, redeem: async () => ({}),
          readEntitlements: async () => ({ ...account, grants: [], active: [], purchases: { status: 'unconfigured' as const, environment: 'Sandbox' as const,
            chargesEnabled: false as const, verification: 'apple_jws_offline' as const, onlineCertificateRevocation: false as const } }),
          deliver: async () => ({ status: 'unknown' as const, code: 'synthetic' }),
        };
        const consumer = createMembershipConsumer({
          scope: { accountId: account.accountId, generation: 'g', isCurrent: () => true },
          membership: {
            captureSession: () => session, configuration: () => ({ purchases: 'configured', promos: false }),
            native: {
              products: async () => ({ products: [{ id: 'synthetic.monthly', displayName: 'Synthetic', description: '', displayPrice: 'fixture price',
                price: '1.00', currencyCode: 'USD', type: 'autoRenewable' }], missingProductIds: [] }),
              purchase: async productId => ({ status: 'pending', productId }),
              restore: async () => ({ transactions: [], truncated: false }),
              currentEntitlements: async () => ({ transactions: [], truncated: false }),
            },
            newIdempotencyKey: () => 'key', openManageSubscriptions: async () => undefined,
          },
        });
        await consumer.load();
        await consumer.purchase('synthetic.monthly');

        const background = (testID: string) => StyleSheet.flatten(rntl.screen.getByTestId(testID).props.style).backgroundColor;
        try {
          await rntl.render(React.createElement(MotionProvider, { reduceMotion: true,
            children: React.createElement(HealthScreen, { controller, onBack: () => undefined, now: () => now }) }));
          expect(background('health-status')).toBe(tokens.t.color.warningSurface);
          expect(rntl.screen.getByTestId('health-freshness-label').props.children).toBe('Data may be out of date');
          expect(rntl.screen.getByTestId('health-summary')).toBeTruthy();
          await rntl.cleanup();

          await rntl.render(React.createElement(MotionProvider, { reduceMotion: true,
            children: React.createElement(MembershipScreen, { consumer, accountId: account.accountId, onBack: () => undefined }) }));
          expect(rntl.screen.getByTestId('membership-status-title').props.children).toBe('Waiting for approval');
          expect(background('membership-status')).toBe(tokens.t.color.warningSurface);
          expect(rntl.screen.getByTestId('membership-plan-synthetic.monthly')).toBeTruthy();
        } finally { await rntl.cleanup(); }
      });
    } finally {
      if (previous === undefined) delete process.env.EXPO_PUBLIC_FORM_VARIANT;
      else process.env.EXPO_PUBLIC_FORM_VARIANT = previous;
    }
  }, 60_000);
});
