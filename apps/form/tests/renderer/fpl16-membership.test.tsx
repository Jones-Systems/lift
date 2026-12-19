// FPL-16 membership and family UI over the real consumer and controllers with synthetic ports: plan cards, purchase
// and restore recovery (Check again reuses the original receipt and never buys again), visible reasons for unavailable
// actions, the entitlement card, billing facts, and family invite/accept/revoke with confirm sheets, receipts and
// unknown-outcome reconciliation. All data is synthetic. Nothing here exercises StoreKit, VoiceOver or a device.
import React from 'react';
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import * as Haptics from 'expo-haptics';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import type { Entitlements } from '../../src/api/domain';
import { MotionProvider } from '../../src/features/shared/motionProvider';
import type { FamilyInvitation, FamilyOutcome, FamilyRequest, FamilySession, FamilySnapshot } from '../../src/membership/family.types';
import { createMembershipConsumer, type MembershipConsumerOptions } from '../../src/membership/membershipConsumer';
import { MembershipScreen } from '../../src/membership/MembershipScreen';
import type { MembershipSession } from '../../src/membership/types';
import type { StoreKitDeliveryOutcome, StoreKitDeliveryRequest, StoreKitProduct, StoreKitProof, StoreKitPurchaseResult } from '../../src/native/storeKit.types';

const ACCOUNT = { accountId: 'member-a', appAccountToken: '11111111-1111-4111-8111-111111111111' };
const PRODUCT: StoreKitProduct = { id: 'synthetic.monthly', displayName: 'Synthetic monthly', description: 'Fixture plan',
  displayPrice: 'fixture price', price: '1.00', currencyCode: 'USD', type: 'autoRenewable' };
const PROOF: StoreKitProof = { transactionId: '100', originalTransactionId: '100', productId: PRODUCT.id,
  productType: 'autoRenewable', appAccountToken: ACCOUNT.appAccountToken, purchaseDateMs: 1, expirationDateMs: null,
  revocationDateMs: null, localVerification: 'verified', productAllowed: true, jwsRepresentation: 'synthetic.receipt', source: 'purchase' };

const entitlement = (active: string[] = []): Entitlements => ({ ...ACCOUNT, active,
  // The controller accepts only server-shaped `form_plus` Apple grants: eight keys, including a numeric sourceId.
  grants: active.map(id => ({ id: `grant-${id}`, entitlement: id, source: 'apple', sourceId: PROOF.transactionId,
    grantedAt: '2026-01-01T00:00:00Z', expiresAt: '2026-02-01T00:00:00Z', environment: 'Sandbox', active: true })),
  purchases: { status: 'unconfigured', environment: 'Sandbox', chargesEnabled: false, verification: 'apple_jws_offline', onlineCertificateRevocation: false } });

const ownedFamily = (): FamilySnapshot => ({ kind: 'commercial_family', familyId: 'family-a', revision: '2', ownerAccountId: ACCOUNT.accountId,
  totalSeats: 5, members: [{ accountId: ACCOUNT.accountId, role: 'owner' }, { accountId: 'friend-b-0042', role: 'member' }],
  pendingInvitations: [{ invitationId: 'sent-1', inviteeAccountId: 'friend-c-0077' }], entitlement: { accountId: ACCOUNT.accountId, status: 'active' } });

type Call = { kind: string; args: unknown[] };

function fixture() {
  const calls: Call[] = [];
  const log = (kind: string, ...args: unknown[]) => { calls.push({ kind, args }); };
  const server = { current: true, configured: true, promos: false, entitlements: entitlement(), family: null as FamilySnapshot | null,
    invitations: [] as FamilyInvitation[], familyOutcome: { status: 'applied', receiptId: 'family-receipt' } as FamilyOutcome };
  const session: MembershipSession = {
    account: { ...ACCOUNT }, generation: 'generation-a', isCurrent: () => server.current,
    readEntitlements: async () => { log('read'); return server.entitlements; },
    redeem: async (code, key) => { log('redeem', code, key); return {}; },
    deliver: async (request: StoreKitDeliveryRequest, proof: StoreKitProof): Promise<StoreKitDeliveryOutcome> => {
      log('deliver', request, proof);
      return { status: 'finished', transactionId: proof.transactionId, serverDeliveryId: 'server-receipt' };
    },
  };
  const respond = <T,>(value: T) => ({ accountId: ACCOUNT.accountId, generation: 'generation-a', value });
  const familySession: FamilySession = {
    accountId: ACCOUNT.accountId, generation: 'generation-a', isCurrent: () => server.current,
    read: async () => { log('family-read'); return respond(server.family); },
    invitations: async () => { log('invitations'); return respond(server.invitations); },
    command: async (request: FamilyRequest) => { log('family-command', request); return respond(server.familyOutcome); },
    reconcile: async (request: FamilyRequest) => { log('family-reconcile', request); return respond(server.familyOutcome); },
  };
  const native = {
    products: async () => { log('products'); return { products: [PRODUCT], missingProductIds: [] }; },
    purchase: async (id: string, token: string): Promise<StoreKitPurchaseResult> => {
      log('purchase', id, token); return { status: 'transaction', transaction: { ...PROOF } };
    },
    restore: async () => { log('restore'); return { transactions: [] as StoreKitProof[], truncated: false }; },
    currentEntitlements: async () => { log('current'); return { transactions: [] as StoreKitProof[], truncated: false }; },
  };
  const options: MembershipConsumerOptions = {
    scope: { accountId: ACCOUNT.accountId, generation: 'generation-a', isCurrent: () => server.current },
    membership: {
      captureSession: () => session,
      configuration: () => ({ purchases: server.configured ? 'configured' : 'unavailable', promos: server.promos }),
      native, newIdempotencyKey: () => 'promo-key', openManageSubscriptions: async () => { log('manage'); },
    },
    family: { captureSession: () => familySession, newIdempotencyKey: () => 'family-key' },
  };
  return { calls, server, session, native, familySession, options, count: (kind: string) => calls.filter(call => call.kind === kind).length };
}
type Fixture = ReturnType<typeof fixture>;

async function show(f: Fixture) {
  const consumer = createMembershipConsumer(f.options);
  const onBack = jest.fn();
  await render(
    <MotionProvider reduceMotion>
      <MembershipScreen consumer={consumer} accountId={ACCOUNT.accountId} onBack={onBack} formatDate={iso => iso.slice(0, 10)} />
    </MotionProvider>,
  );
  await act(async () => { await consumer.load(); await consumer.loadFamily(); });
  return { consumer, onBack };
}

const statusTitle = () => screen.getByTestId('membership-status-title');
const notified = () => jest.mocked(Haptics.notificationAsync).mock.calls.map(call => call[0]);

beforeEach(() => {
  jest.spyOn(Haptics, 'notificationAsync').mockResolvedValue(undefined);
  jest.spyOn(Haptics, 'impactAsync').mockResolvedValue(undefined);
  jest.spyOn(Haptics, 'selectionAsync').mockResolvedValue(undefined);
});
afterEach(async () => { await cleanup(); });

describe('membership plans and billing', () => {
  test('a single plan is preselected with Apple price text, and billing facts state the sandbox and renewal terms', async () => {
    const f = fixture();
    await show(f);
    expect(statusTitle()).toHaveTextContent('Choose a plan');
    const plan = screen.getByTestId(`membership-plan-${PRODUCT.id}`);
    expect(plan.props.accessibilityState).toMatchObject({ checked: true, disabled: false });
    expect(screen.getByTestId(`membership-plan-${PRODUCT.id}-price`)).toHaveTextContent('fixture price');
    expect(screen.getByText('Subscribe for fixture price')).toBeTruthy();
    expect(screen.getByTestId('membership-billing-charges')).toHaveTextContent(/charges are off/);
    expect(screen.getByTestId('membership-billing-renewal')).toHaveTextContent(/24 hours before renewal/);
    expect(screen.queryByTestId('membership-check-again')).toBeNull();
    expect(f.count('purchase')).toBe(0);
  });

  test('purchases unavailable keeps the controls visible, disabled, with the reason beside them', async () => {
    const f = fixture();
    f.server.configured = false;
    await show(f);
    expect(statusTitle()).toHaveTextContent('Purchases unavailable');
    expect(screen.getByTestId('membership-status-reference')).toHaveTextContent(/purchases_unavailable/);
    expect(screen.getByTestId('membership-purchase')).toBeDisabled();
    expect(screen.getByTestId('membership-purchase-reason')).toHaveTextContent(/in this build/);
    expect(screen.getByTestId('membership-restore')).toBeDisabled();
    expect(screen.getByTestId('membership-restore-reason')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('membership-restore'));
    expect(f.count('restore')).toBe(0);
  });
});

describe('purchase and restore recovery', () => {
  test('an ambiguous purchase blocks new purchases; Check again reconciles with the original receipt and never buys again', async () => {
    const f = fixture();
    f.native.purchase = async (id, token) => { f.calls.push({ kind: 'purchase', args: [id, token] }); throw new Error('synthetic timeout'); };
    await show(f);
    await fireEvent.press(screen.getByTestId('membership-purchase'));
    await waitFor(() => expect(statusTitle()).toHaveTextContent('Not confirmed yet'));
    expect(screen.getByTestId('membership-status')).toHaveTextContent(/never starts a new charge/);
    expect(screen.getByTestId('membership-status-reference')).toHaveTextContent(/purchase_effect_unknown/);
    expect(screen.getByTestId('membership-purchase')).toBeDisabled();
    expect(screen.getByTestId('membership-purchase-reason')).toHaveTextContent('Finish checking your last purchase first.');
    expect(screen.getByTestId('membership-restore')).toBeDisabled();
    expect(notified()).toEqual([Haptics.NotificationFeedbackType.Warning]);

    await fireEvent.press(screen.getByTestId('membership-purchase'));
    f.server.entitlements = entitlement(['form_plus']);
    await fireEvent.press(screen.getByTestId('membership-check-again'));
    await waitFor(() => expect(screen.getByTestId('membership-entitlement')).toBeTruthy());
    expect(f.count('purchase')).toBe(1);
    expect(f.count('current')).toBe(1);
    expect(screen.getByTestId('membership-grant-grant-form_plus')).toHaveTextContent(/Access through 2026-02-01/);
    expect(screen.queryByTestId('membership-status')).toBeNull();
    expect(screen.queryByTestId('membership-purchase')).toBeNull();
    expect(notified()).toEqual([Haptics.NotificationFeedbackType.Warning, Haptics.NotificationFeedbackType.Success]);
  });

  test('an unconfirmed delivery retains the receipt and Check again re-sends that exact delivery', async () => {
    const f = fixture();
    let attempts = 0;
    f.session.deliver = async (request, proof) => {
      f.calls.push({ kind: 'deliver', args: [request, proof] });
      attempts += 1;
      return attempts === 1 ? { status: 'unknown', code: 'synthetic_timeout' }
        : { status: 'finished', transactionId: proof.transactionId, serverDeliveryId: 'server-receipt' };
    };
    await show(f);
    await fireEvent.press(screen.getByTestId('membership-purchase'));
    await waitFor(() => expect(statusTitle()).toHaveTextContent('Not confirmed yet'));
    expect(screen.getByTestId('membership-status')).toHaveTextContent(/finishes it with the original receipt/);
    f.server.entitlements = entitlement(['form_plus']);
    await fireEvent.press(screen.getByTestId('membership-check-again'));
    await waitFor(() => expect(screen.getByTestId('membership-entitlement')).toBeTruthy());
    const deliveries = f.calls.filter(call => call.kind === 'deliver');
    expect(deliveries).toHaveLength(2);
    expect(deliveries[1].args).toEqual(deliveries[0].args);
    expect(f.count('purchase')).toBe(1);
  });

  test('Ask to Buy stays pending through Check again without replaying the purchase', async () => {
    const f = fixture();
    f.native.purchase = async (id, token) => { f.calls.push({ kind: 'purchase', args: [id, token] }); return { status: 'pending', productId: id }; };
    await show(f);
    await fireEvent.press(screen.getByTestId('membership-purchase'));
    await waitFor(() => expect(statusTitle()).toHaveTextContent('Waiting for approval'));
    expect(screen.getByTestId('membership-purchase-reason')).toHaveTextContent('Finish checking your last purchase first.');
    await fireEvent.press(screen.getByTestId('membership-check-again'));
    await waitFor(() => expect(f.count('current')).toBe(1));
    await waitFor(() => expect(statusTitle()).toHaveTextContent('Waiting for approval'));
    expect(f.count('purchase')).toBe(1);
  });

  test('restore reports nothing found, then an unconfirmed restore offers Check again on the same receipts', async () => {
    const f = fixture();
    await show(f);
    await fireEvent.press(screen.getByTestId('membership-restore'));
    await waitFor(() => expect(statusTitle()).toHaveTextContent('Nothing to restore'));
    expect(screen.getByTestId('membership-status')).toHaveTextContent(/Nothing was charged/);

    f.native.restore = async () => { f.calls.push({ kind: 'restore', args: [] }); throw new Error('synthetic restore timeout'); };
    await fireEvent.press(screen.getByTestId('membership-restore'));
    await waitFor(() => expect(screen.getByTestId('membership-status-reference')).toHaveTextContent(/restore_effect_unknown/));
    expect(screen.getByTestId('membership-status')).toHaveTextContent(/nothing new is bought/);
    expect(screen.getByTestId('membership-check-again')).toBeEnabled();
    expect(screen.getByTestId('membership-restore')).toBeDisabled();
    expect(f.count('purchase')).toBe(0);
  });

  test('a promo code is redeemed with the issued key and cleared once confirmed', async () => {
    const f = fixture();
    f.server.promos = true;
    await show(f);
    expect(screen.getByTestId('membership-redeem')).toBeDisabled();
    expect(screen.getByTestId('membership-redeem-reason')).toHaveTextContent('Enter a code first.');
    await fireEvent.changeText(screen.getByTestId('membership-code-input'), ' SYNTH ');
    f.server.entitlements = entitlement(['form_plus']);
    await fireEvent.press(screen.getByTestId('membership-redeem'));
    await waitFor(() => expect(screen.getByTestId('membership-entitlement')).toBeTruthy());
    expect(f.calls.find(call => call.kind === 'redeem')?.args).toEqual(['SYNTH', 'promo-key']);
  });
});

describe('family invitations', () => {
  test('an owner sees seats, sends an invitation and gets a receipt; duplicates and blanks show their reason', async () => {
    const f = fixture();
    f.server.family = ownedFamily();
    await show(f);
    expect(screen.getByTestId('family-seats')).toHaveProp('accessibilityLabel', '2 of 5 seats in use, 1 invited');
    expect(within(screen.getByTestId(`family-member-${ACCOUNT.accountId}`)).getByText('You')).toBeTruthy();
    expect(screen.getByTestId('family-invite-send')).toBeDisabled();
    expect(screen.getByTestId('family-invite-send-reason')).toHaveTextContent('Enter their Form account ID first.');
    await fireEvent.changeText(screen.getByTestId('family-invite-input-input'), 'friend-c-0077');
    expect(screen.getByTestId('family-invite-send-reason')).toHaveTextContent('That account already has an invitation.');

    await fireEvent.changeText(screen.getByTestId('family-invite-input-input'), ' friend-d-0099 ');
    f.server.family = { ...ownedFamily(), revision: '3',
      pendingInvitations: [...ownedFamily().pendingInvitations, { invitationId: 'sent-2', inviteeAccountId: 'friend-d-0099' }] };
    await fireEvent.press(screen.getByTestId('family-invite-send'));
    await waitFor(() => expect(screen.getByTestId('family-receipt')).toHaveTextContent(/Invitation sent/));
    const command = f.calls.find(call => call.kind === 'family-command')?.args[0] as FamilyRequest;
    expect(command.command).toEqual({ type: 'invite', inviteeAccountId: 'friend-d-0099', familyId: 'family-a', expectedRevision: '2' });
    expect(screen.getByTestId('family-invite-sent-2')).toBeTruthy();
    expect(screen.getByTestId('family-invite-input-input').props.value).toBe('');
  });

  test('revoking asks first; Keep as is sends nothing and Cancel invitation sends one revoke', async () => {
    const f = fixture();
    f.server.family = ownedFamily();
    await show(f);
    await fireEvent.press(screen.getByTestId('family-revoke-sent-1'));
    expect(screen.getByText('Cancel this invitation?')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('family-confirm-keep'));
    expect(screen.queryByTestId('family-confirm')).toBeNull();
    expect(f.count('family-command')).toBe(0);

    await fireEvent.press(screen.getByTestId('family-revoke-sent-1'));
    f.server.family = { ...ownedFamily(), revision: '3', pendingInvitations: [] };
    await fireEvent.press(screen.getByTestId('family-confirm-action'));
    await waitFor(() => expect(screen.getByTestId('family-receipt')).toHaveTextContent('Invitation cancelled.'));
    expect(f.count('family-command')).toBe(1);
    expect(screen.queryByTestId('family-invite-sent-1')).toBeNull();
  });

  test('accepting an invitation that Form cannot confirm offers Check again, which reconciles the same request', async () => {
    const f = fixture();
    f.server.invitations = [{ invitationId: 'invite-a', familyId: 'family-b', ownerAccountId: 'owner-z-1234' }];
    await show(f);
    expect(screen.getByTestId('family-inbound-invite-a')).toHaveTextContent(/Invitation from Account ···1234/);
    f.server.familyOutcome = { status: 'unknown', code: 'offline' };
    await fireEvent.press(screen.getByTestId('family-accept-invite-a'));
    await waitFor(() => expect(screen.getByTestId('family-status-title')).toHaveTextContent('Change not confirmed'));
    expect(screen.getByTestId('family-status')).toHaveTextContent(/won’t be sent twice/);
    // Invitations stay hidden until the original acceptance is reconciled, so nothing can be accepted twice.
    expect(screen.queryByTestId('family-accept-invite-a')).toBeNull();
    expect(screen.queryByTestId('family-create')).toBeNull();
    expect(screen.queryByTestId('family-receipt')).toBeNull();

    f.server.familyOutcome = { status: 'applied', receiptId: 'family-receipt' };
    f.server.invitations = [];
    f.server.family = { ...ownedFamily(), ownerAccountId: 'owner-z-1234',
      members: [{ accountId: 'owner-z-1234', role: 'owner' }, { accountId: ACCOUNT.accountId, role: 'member' }], pendingInvitations: [] };
    await fireEvent.press(screen.getByTestId('family-check-again'));
    await waitFor(() => expect(screen.getByTestId('family-receipt')).toHaveTextContent('Confirmed. Your family is up to date.'));
    const sent = f.calls.filter(call => call.kind === 'family-command' || call.kind === 'family-reconcile');
    expect(sent.map(call => call.kind)).toEqual(['family-command', 'family-reconcile']);
    expect(sent[1].args[0]).toEqual(sent[0].args[0]);
    expect(screen.getByTestId('family-leave')).toBeEnabled();
    expect(screen.queryByTestId('family-inbound-invite-a')).toBeNull();
  });
});
