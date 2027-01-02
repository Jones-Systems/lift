import type { EntitlementGrant, Entitlements } from '../api/domain';
import type { StoreKitProduct, StoreKitProof, StoreKitTransactions } from '../native/storeKit.types';
import type { AppleReservation, MembershipPorts, MembershipRecovery, MembershipSession, MembershipState, MembershipStatus, MembershipStore } from './types';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const hidden = (reason: string): MembershipState => ({ status: 'unavailable', products: [], entitlements: null,
  reason, canPurchase: false, canRestore: false, canRedeem: false, canCheckAgain: false });
const copyEntitlements = (value: Entitlements): Entitlements => ({ ...value,
  active: [...value.active], grants: value.grants.map(grant => ({ ...grant })), purchases: { ...value.purchases } });

function grantDate(value: unknown, canonical: boolean): boolean {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(value)) return false;
  const time = Date.parse(value);
  const iso = !canonical && value.length === 20 ? value.slice(0, -1) + '.000Z' : value;
  return Number.isFinite(time) && new Date(time).toISOString() === iso;
}

function validGrant(grant: EntitlementGrant, purchases: Entitlements['purchases']): boolean {
  if (!grant || typeof grant !== 'object' || Array.isArray(grant) || grant.entitlement !== 'form_plus' ||
    typeof grant.active !== 'boolean' || typeof grant.id !== 'string' || !/^[A-Za-z0-9_.-]{1,200}$/.test(grant.id) ||
    !grantDate(grant.grantedAt, grant.source === 'stripe') ||
    (grant.expiresAt !== null && !grantDate(grant.expiresAt, grant.source === 'stripe'))) return false;
  if (grant.source === 'apple') {
    return Object.keys(grant).length === 8 && grant.environment === 'Sandbox' && 'sourceId' in grant &&
      typeof grant.sourceId === 'string' && /^\d{1,64}$/.test(grant.sourceId);
  }
  if (Object.keys(grant).length !== 7) return false;
  if (grant.source === 'preview') return grant.environment === 'zero_charge' && grant.active && grant.expiresAt === null;
  if (grant.source === 'stripe') {
    // The web ledger emits only active grants with a SHA-256 ID and a complete UTC access period.
    return purchases?.status === 'configured_unverified' && grant.environment === 'test' && grant.active &&
      /^[a-f0-9]{64}$/.test(grant.id) && grant.expiresAt !== null &&
      Date.parse(grant.expiresAt) > Date.parse(grant.grantedAt);
  }
  return grant.source === 'promo' && grant.environment === 'zero_charge';
}

function grantsAgree({ grants, active, purchases }: Entitlements): boolean {
  if (!Array.isArray(grants) || !Array.isArray(active)) return false;
  const ids = new Set<string>();
  let hasAccess = false;
  for (const grant of grants) {
    if (!validGrant(grant, purchases) || ids.has(grant.id)) return false;
    ids.add(grant.id);
    if (grant.active) hasAccess = true;
  }
  // Several sources can grant the same entitlement. Only the server determines activity.
  return hasAccess ? active.length === 1 && active[0] === 'form_plus' : active.length === 0;
}

function sameOffer(a: StoreKitProduct, b: StoreKitProduct): boolean {
  const bundle = (item: StoreKitProduct) => 'bundleId' in item ? item.bundleId : undefined;
  return a.id === b.id && bundle(a) === bundle(b) && a.type === b.type &&
    a.displayName === b.displayName && a.description === b.description && a.displayPrice === b.displayPrice &&
    a.price === b.price && a.currencyCode === b.currencyCode &&
    a.subscriptionPeriod === b.subscriptionPeriod && a.displayPeriod === b.displayPeriod;
}

function loadFailure(error: unknown) {
  return error instanceof Error && error.message === 'entitlement_account_mismatch'
    ? 'entitlement_account_mismatch' : 'membership_load_failed';
}

export class MembershipController {
  private readonly ports: MembershipPorts;
  private readonly owner: MembershipSession | null;
  private state: MembershipState = hidden('not_loaded');
  private readonly listeners = new Set<() => void>();
  private busy = false;
  private disposed = false;
  private products: StoreKitProduct[] = [];
  private entitlements: Entitlements | null = null;
  private purchaseEffect: MembershipRecovery['purchase'] = null;
  private checkout: { productId: string; startedAt: number; transactionId?: string; finished?: boolean } | null = null;
  private eligibleIds: ReadonlySet<string> = new Set();
  private readonly deliveries = new Map<string, MembershipRecovery['deliveries'][number]>();
  private promo: MembershipRecovery['promo'] = null;
  private previewKey: string | null = null;
  private previewSubmitted = false;
  private readonly deliveryFailures = new Map<string | null, string>();
  private readonly store?: MembershipStore;
  private observing = false;
  private purchaseBlock: string | null = null;
  private incomplete = false;
  private readonly updates = new Map<string, StoreKitProof>();
  private readonly seen = new Map<string, StoreKitProof>();

  constructor(ports: MembershipPorts, store?: MembershipStore) {
    this.ports = ports;
    this.store = store;
    this.owner = this.capture();
  }

  getState(): MembershipState {
    if (!this.current()) return hidden(this.disposed ? 'disposed' : this.owner ? 'session_changed' : 'authentication_required');
    return { ...this.state, products: this.state.products.map(product => ({ ...product })),
      entitlements: this.state.entitlements ? copyEntitlements(this.state.entitlements) : null };
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  }

  /** Keeps reconciliation material in memory; callers must not render, log or persist these receipts. */
  getRecovery(): MembershipRecovery | null {
    if (!this.owner) return null;
    return { account: { ...this.owner.account }, generation: this.owner.generation,
      purchase: this.purchaseEffect, deliveries: [...this.deliveries.values()].map(item => ({
        request: { ...item.request }, proof: { ...item.proof },
      })), promo: this.promo ? { ...this.promo } : null };
  }

  async load(): Promise<void> {
    await this.refresh(false);
  }

  private async refresh(retry: boolean): Promise<void> {
    const session = this.begin();
    if (!session) return;
    try {
      this.publish(retry ? 'verifying' : 'products-loading');
      this.products = [];
      if (retry && this.promo) {
        if (!session.isCurrent()) return;
        try {
          await session.redeem(this.promo.code, this.promo.idempotencyKey);
        } catch {
          this.publish('unknown', 'promo_effect_unknown');
          return;
        }
        this.promo = null;
        if (!session.isCurrent()) return;
      }
      await this.read(session);
      if (!this.current()) return;
      if (this.store && this.sandboxConfigured()) {
        this.observing = false;
        this.purchaseBlock = await this.store.observe(this.receive);
        if (!this.current()) return;
        if (this.purchaseBlock === 'sandbox_unconfirmed') { this.publish('unavailable', this.purchaseBlock); return; }
        this.observing = true;
        if (await this.reconcileStore(session, this.store, retry)) await this.read(session);
      }
      if (this.configured()) await this.refreshOffers({ recoverUnissued: retry });
      this.settle();
    } catch (error) { this.publish(this.unresolved() ? 'unknown' : 'failed', loadFailure(error)); }
    finally { this.end(); }
  }

  private async refreshOffers(options: { isPresented?: () => boolean; recoverUnissued?: boolean }): Promise<boolean> {
    const result = await this.ports.native.products();
    if (!this.current()) return false;
    const products = result.products.map(product => ({ ...product }));
    this.products = this.store ? products.filter(product => this.eligibleIds.has(product.id)) : products;
    if (!this.store || this.purchaseBlock) return false;
    if (!products.length) { this.purchaseBlock = 'products_missing'; return false; }
    const ready = () => this.current() && !this.entitlements?.active.length && !this.unresolved() &&
      !this.updates.size && (!options.isPresented || options.isPresented());
    if (!ready()) return false;

    // An open web checkout can block a new subscription without granting access.
    const eligibility = await this.store.purchaseEligibility(options.recoverUnissued ? () => ready() && !this.checkout : undefined);
    if (!this.current()) return false;
    if (!eligibility) { this.purchaseBlock = 'eligibility_unknown'; return false; }
    this.eligibleIds = eligibility.productIds;
    this.products = products.filter(product => this.eligibleIds.has(product.id));
    if (!eligibility.allowed) { this.purchaseBlock = 'purchase_blocked'; return false; }
    if (!this.products.length) { this.purchaseBlock = 'products_missing'; return false; }
    return true;
  }

  async purchase(offer: string | StoreKitProduct, isPresented: () => boolean = () => true): Promise<void> {
    const productId = typeof offer === 'string' ? offer : offer.id;
    const selected = this.products.find(product => product.id === productId);
    if (!this.state.canPurchase || !this.configured() || this.unresolved() || this.entitlements?.active.length || !isPresented()) return;
    if (typeof offer !== 'string' && (!selected || !sameOffer(offer, selected))) {
      this.publish('products', 'offer_changed');
      return;
    }
    if (!selected) return;
    const session = this.begin();
    if (!session) return;
    let reservation: AppleReservation | null = null;
    const canDispatch = () => {
      if (!this.current() || !session.isCurrent() || !isPresented() || this.updates.size || this.unresolved()) return false;
      if (reservation && !reservation.isCurrent()) throw new Error('reservation_expired');
      return true;
    };
    let phase: 'review' | 'reservation' | 'purchase' = 'review';
    try {
      if (this.store) {
        this.publish('verifying');
        await this.read(session);
        if (!this.configured() || this.entitlements?.active.length || !isPresented()) { this.settle(); return; }
        this.purchaseBlock = await this.store.observe(this.receive);
        if (this.purchaseBlock === 'sandbox_unconfirmed') this.observing = false;
        if (this.purchaseBlock || !session.isCurrent() || !isPresented()) { this.settle(); return; }
        const eligible = await this.refreshOffers({ isPresented });
        if (!eligible || !canDispatch()) {
          this.settle();
          return;
        }
        const latest = this.products.find(product => product.id === productId);
        if (!latest || !sameOffer(latest, selected)) {
          this.publish('products', 'offer_changed');
          return;
        }
        phase = 'reservation';
        reservation = await this.store.reserve(productId);
        if (!reservation) {
          this.purchaseBlock = 'purchase_blocked';
          this.settle();
          return;
        }
      }
      try {
        if (reservation) {
          if (!canDispatch()) { this.settle(); return; }
          await reservation.dispatch(canDispatch);
          if (!canDispatch()) { this.settle(); return; }
        }
        this.publish('purchasing');
        if (!canDispatch()) { this.settle(); return; }
        phase = 'purchase';
      } finally {
        // Only this pre-native path can attest that StoreKit was never invoked.
        if (reservation && phase === 'reservation') await reservation.abandon();
      }
      // A same-product receipt from the preparation window cannot resolve this purchase.
      if (reservation) this.checkout = { productId, startedAt: Date.now() };
      const result = await this.ports.native.purchase(productId, session.account.appAccountToken);
      if (this.store && !session.isCurrent()) return;
      if (this.store && result.status !== 'transaction' && (result.productId !== productId ||
        ((result.status === 'cancelled' || result.status === 'unavailable') && Object.keys(result).length !== 2))) {
        this.purchaseEffect = 'unknown';
        this.publish('unknown', 'purchase_effect_unknown');
        return;
      }
      if (result.status === 'transaction') {
        if (this.store && (result.transaction.productId !== productId || !this.store.accepts(result.transaction))) {
          this.purchaseEffect = 'unknown';
          this.publish('unknown', 'purchase_account_mismatch');
          return;
        }
        if (this.checkout) this.checkout.transactionId = result.transaction.transactionId;
        this.publish('verifying');
        if (this.store) this.purchaseEffect = 'unknown';
        await this.deliver(session, result.transaction);
        if (session.isCurrent()) await this.read(session);
        this.settle();
      } else if (result.status === 'pending' || result.status === 'unknown') {
        this.purchaseEffect = result.status;
        this.publish(result.status);
      } else if (result.status === 'cancelled' || result.status === 'unavailable') {
        // The native bridge returns unavailable only before entering Product.purchase.
        // Errors after that point are unknown and must leave the reservation intact.
        this.checkout = null;
        if (reservation) {
          phase = 'reservation';
          await reservation.cancel();
        }
        if (result.status === 'cancelled') this.publish('products', 'cancelled');
        else this.publish('unavailable', 'purchases_unavailable');
      } else { this.purchaseEffect = 'unknown'; this.publish('unknown', 'purchase_effect_unknown'); }
    } catch (error) {
      if (phase === 'review') { this.publish('failed', loadFailure(error)); return; }
      if (phase === 'reservation') {
        this.purchaseBlock = 'eligibility_unknown';
        this.publish('unknown', this.purchaseBlock);
        return;
      }
      this.purchaseEffect = 'unknown';
      this.publish('unknown', 'purchase_effect_unknown');
    } finally { this.end(); }
  }

  async restore(): Promise<void> {
    if (!this.restoreAllowed()) return;
    const session = this.begin();
    if (!session) return;
    try {
      this.publish('restore-running');
      if (!session.isCurrent()) return;
      const store = this.store;
      if (store) {
        try {
          const result = await this.ports.native.restore();
          if (!session.isCurrent()) return;
          await this.reconcileStore(session, store, true, result);
          if (result.transactions.some(proof => proof.productAllowed && !store.accepts(proof))) {
            if (this.deliveryFailures.size === 0) this.deliveryFailures.set(null, 'purchase_account_mismatch');
          }
        } catch { this.incomplete = true; }
        if (!session.isCurrent()) return;
        try {
          if (await store.restore() !== 'reconciled') this.incomplete = true;
        } catch { this.incomplete = true; }
      } else await this.deliverAll(session, await this.ports.native.restore());
      if (session.isCurrent()) await this.read(session);
      this.settle('restore-none');
    } catch {
      if (!this.store) this.purchaseEffect = 'unknown';
      this.publish('unknown', 'restore_effect_unknown');
    }
    finally { this.end(); }
  }

  async skipPayment(isPresented: () => boolean): Promise<Entitlements | null> {
    const preview = this.ports.preview;
    if (!preview || this.store || this.configured() || !isPresented()) return null;
    const session = this.begin();
    if (!session) return null;
    const current = () => this.current() && session.isCurrent() && isPresented();
    try {
      this.publish('verifying');
      if (!preview.skipped && !this.previewSubmitted) {
        // A lost POST reuses its key. Once confirmed, retry only the entitlement read.
        this.previewKey ??= this.ports.newIdempotencyKey();
        if (!current()) return null;
        await preview.skip(this.previewKey);
        if (!current()) return null;
        this.previewSubmitted = true;
      }
      if (!current()) return null;
      await this.read(session, isPresented);
      if (!current()) return null;
      if (!this.entitlements?.grants.some(grant => grant.source === 'preview' && grant.active)) {
        throw new Error('preview_missing');
      }
      this.settle();
      return copyEntitlements(this.entitlements);
    } catch {
      if (current()) this.publish('failed', 'preview_unconfirmed');
      return null;
    } finally {
      if (this.current() && !isPresented()) this.publish('unavailable');
      this.end();
    }
  }

  async redeem(code: string): Promise<void> {
    if (!code.trim() || !this.ports.configuration().promos || this.unresolved()) return;
    const session = this.begin();
    if (!session) return;
    try {
      const idempotencyKey = this.ports.newIdempotencyKey();
      if (!idempotencyKey) { this.publish('failed', 'idempotency_key_missing'); return; }
      this.promo = { code: code.trim(), idempotencyKey };
      this.publish('verifying');
      if (!session.isCurrent()) { this.promo = null; return; }
      await session.redeem(this.promo.code, this.promo.idempotencyKey);
      this.promo = null;
      if (session.isCurrent()) await this.read(session);
      this.settle();
    } catch { this.publish('unknown', 'promo_effect_unknown'); }
    finally { this.end(); }
  }

  async checkAgain(): Promise<void> {
    if (this.store) return this.refresh(true);
    const session = this.begin();
    if (!session) return;
    try {
      this.publish('verifying');
      if (!session.isCurrent()) return;
      if (this.promo) {
        await session.redeem(this.promo.code, this.promo.idempotencyKey);
        this.promo = null;
      }
      if (!session.isCurrent()) return;
      const retained = [...this.deliveries.values()];
      for (const item of retained) await this.deliver(session, item.proof);
      if (!session.isCurrent()) return;
      if (this.configured()) {
        const result = await this.ports.native.currentEntitlements();
        if (!session.isCurrent()) return;
        const proofKey = (proof: StoreKitProof) => JSON.stringify([proof.transactionId, proof.jwsRepresentation, proof.localVerification]);
        const retried = new Set(retained.map(item => proofKey(item.proof)));
        await this.deliverAll(session, {
          ...result,
          transactions: result.transactions.filter(proof => {
            const active = this.deliveries.get(proof.transactionId);
            return !retried.has(proofKey(proof)) && (!active || active.proof.jwsRepresentation === proof.jwsRepresentation);
          }),
        });
      }
      if (session.isCurrent()) await this.read(session);
      this.settle();
    } catch { this.publish('unknown', 'reconciliation_unknown'); }
    finally { this.end(); }
  }

  async manageSubscriptions(): Promise<void> {
    const session = this.begin();
    if (!session) return;
    try { await this.ports.openManageSubscriptions(); }
    catch { this.publish('failed', 'subscription_management_unavailable'); }
    finally { this.end(); }
  }

  dispose(): void {
    this.disposed = true;
    this.listeners.clear();
    this.updates.clear();
    this.seen.clear();
    if (this.store) this.deliveries.clear();
    this.store?.dispose();
  }

  private capture(): MembershipSession | null {
    const session = this.ports.captureSession();
    if (!session || !session.isCurrent() || !session.account.accountId || !UUID.test(session.account.appAccountToken)) return null;
    return { account: { ...session.account }, generation: session.generation,
      isCurrent: () => session.isCurrent(), readEntitlements: () => session.readEntitlements(),
      redeem: (code, key) => session.redeem(code, key), deliver: (request, proof) => session.deliver(request, proof) };
  }

  private current(): boolean { return !this.disposed && !!this.owner?.isCurrent(); }
  private sandboxConfigured(): boolean {
    const capability = this.entitlements?.purchases;
    return capability?.status === 'configured_unverified' && capability.environment === 'Sandbox' &&
      capability.chargesEnabled === false && capability.verification === 'apple_jws_offline';
  }
  private configured(): boolean {
    return this.ports.configuration().purchases === 'configured' && (!this.store || (this.observing && this.sandboxConfigured()));
  }
  private restoreAllowed(): boolean { return this.configured() && (!!this.store || !this.unresolved()); }
  private unresolved(): boolean { return !!this.purchaseEffect || this.deliveries.size > 0 || !!this.promo || this.incomplete; }

  private begin(): MembershipSession | null {
    if (this.busy || !this.current()) return null;
    const session = this.capture();
    if (!session || session.generation !== this.owner!.generation || session.account.accountId !== this.owner!.account.accountId
      || session.account.appAccountToken.toLowerCase() !== this.owner!.account.appAccountToken.toLowerCase()) return null;
    this.busy = true;
    this.deliveryFailures.clear();
    return session;
  }

  private end(): void {
    this.busy = false;
    if (this.updates.size && this.current() && this.configured()) { void this.drainUpdates(); return; }
    this.publish(this.state.status, this.state.reason);
  }

  private publish(status: MembershipStatus, reason: string | null = null): void {
    if (!this.current()) return;
    this.state = { status, reason, products: this.products, entitlements: this.entitlements,
      canPurchase: !this.busy && this.configured() && !this.purchaseBlock && !this.unresolved() &&
        (status === 'products' || status === 'restore-none') && !!this.entitlements && !this.entitlements.active.length && this.products.length > 0,
      canRestore: !this.busy && this.restoreAllowed(),
      canRedeem: !this.busy && this.ports.configuration().promos && !this.unresolved(),
      canCheckAgain: !this.busy && (!!this.store || this.configured() || this.unresolved()) };
    for (const listener of this.listeners) listener();
  }

  private async read(session: MembershipSession, isPresented: () => boolean = () => true): Promise<void> {
    if (!session.isCurrent()) return;
    this.entitlements = null;
    const result = await session.readEntitlements();
    if (!session.isCurrent() || !isPresented()) return;
    if (result.accountId !== session.account.accountId || typeof result.appAccountToken !== 'string' ||
      result.appAccountToken.toLowerCase() !== session.account.appAccountToken.toLowerCase()) {
      throw new Error('entitlement_account_mismatch');
    }
    if (!grantsAgree(result)) throw new Error('entitlement_invalid');
    this.entitlements = copyEntitlements(result);
    // Web, promo and older Apple grants can confer access during Ask to Buy.
    // Only an active grant for the transaction we finished resolves this checkout.
    const checkout = this.checkout;
    if (result.active.length && (!this.store || (checkout?.finished && result.grants.some(grant =>
      grant.active && grant.source === 'apple' && grant.environment === 'Sandbox' && grant.entitlement === 'form_plus' &&
      'sourceId' in grant && grant.sourceId === checkout.transactionId)))) {
      this.purchaseEffect = null;
      this.checkout = null;
    }
    this.store?.onEntitlements(copyEntitlements(result));
  }

  private settle(empty: MembershipStatus = 'products'): void {
    if (this.entitlements?.active.length) {
      this.publish('active', this.incomplete || this.deliveries.size ? 'delivery_incomplete' : null);
      return;
    }
    if (this.incomplete) { this.publish('unknown', 'scan_incomplete'); return; }
    if (this.deliveries.size || this.promo || this.purchaseEffect === 'unknown') { this.publish('unknown'); return; }
    if (this.purchaseEffect === 'pending') { this.publish('pending'); return; }
    const failure = [...this.deliveryFailures.values()].at(-1);
    if (failure) { this.publish('failed', failure); return; }
    if (this.configured()) this.publish(empty, this.purchaseBlock);
    else this.publish('unavailable', this.purchaseBlock === 'sandbox_unconfirmed' ? this.purchaseBlock : 'purchases_unavailable');
  }

  // StoreKit can emit the same proof during listener setup, a purchase and
  // enumeration. A changed signature or stronger local verification is new
  // evidence. Identical unknown deliveries wait for an explicit check.
  private seenProof(proof: StoreKitProof): boolean {
    const last = this.deliveries.get(proof.transactionId)?.proof ?? this.seen.get(proof.transactionId);
    return !!last && last.jwsRepresentation === proof.jwsRepresentation && last.localVerification === proof.localVerification;
  }

  private receive = (proof: StoreKitProof): void => {
    if (!this.current() || !this.store?.accepts(proof) || this.seenProof(proof)) return;
    if (this.updates.size >= 256 && !this.updates.has(proof.transactionId)) { this.incomplete = true; return; }
    this.updates.set(proof.transactionId, { ...proof });
    if (!this.busy && this.configured()) void this.drainUpdates();
  };

  private async drainUpdates(): Promise<void> {
    const session = this.begin();
    if (!session) return;
    try {
      this.publish('verifying');
      while (this.updates.size && session.isCurrent()) {
        const batch = [...this.updates.values()];
        this.updates.clear();
        for (const proof of batch) {
          if (!session.isCurrent()) return;
          if (!this.seenProof(proof)) await this.deliver(session, proof);
        }
      }
      await this.read(session);
      this.settle();
    } catch { this.publish('unknown', 'reconciliation_unknown'); }
    finally { this.end(); }
  }

  private async reconcileStore(session: MembershipSession, store: MembershipStore, retry: boolean,
    restored?: StoreKitTransactions): Promise<boolean> {
    // StoreKit retains unfinished transactions across process death. Keep
    // signed proofs in memory only and rebind every scan to this sign-in.
    const unfinished = await store.unfinished();
    if (!session.isCurrent()) return false;
    const current = restored ?? await this.ports.native.currentEntitlements();
    if (!session.isCurrent()) return false;
    this.incomplete = unfinished.truncated || current.truncated;
    const proofs = new Map<string, StoreKitProof>();
    if (retry) for (const { proof } of this.deliveries.values()) proofs.set(proof.transactionId, proof);
    for (const proof of [...unfinished.transactions, ...current.transactions]) {
      if (store.accepts(proof) && (restored || !this.seenProof(proof) || retry && this.deliveries.has(proof.transactionId))) {
        proofs.set(proof.transactionId, proof);
      }
    }
    for (const proof of proofs.values()) {
      if (!session.isCurrent()) return false;
      await this.deliver(session, proof);
    }
    return proofs.size > 0;
  }

  private async deliverAll(session: MembershipSession, result: StoreKitTransactions): Promise<void> {
    for (const proof of result.transactions) await this.deliver(session, proof);
    if (result.truncated) this.purchaseEffect = 'unknown';
  }

  private async deliver(session: MembershipSession, proof: StoreKitProof): Promise<void> {
    const snapshot = { ...proof };
    const request = { transactionId: snapshot.transactionId, productId: snapshot.productId,
      jwsRepresentation: snapshot.jwsRepresentation, idempotencyKey: `storekit-delivery:${snapshot.transactionId}` };
    const existing = this.deliveries.get(snapshot.transactionId);
    if (existing && existing.proof.jwsRepresentation !== snapshot.jwsRepresentation &&
      (!this.store || existing.proof.productId !== snapshot.productId)) {
      this.purchaseEffect = 'unknown';
      return;
    }
    if (this.store) {
      if (!existing && this.deliveries.size >= 256) { this.incomplete = true; return; }
      this.seen.delete(snapshot.transactionId);
      if (this.seen.size >= 256) this.seen.delete(this.seen.keys().next().value!);
      this.seen.set(snapshot.transactionId, snapshot);
    }
    this.deliveries.set(snapshot.transactionId, { proof: snapshot, request });
    const queued = this.updates.get(snapshot.transactionId);
    if (queued && this.seenProof(queued)) this.updates.delete(snapshot.transactionId);
    if (snapshot.appAccountToken && snapshot.appAccountToken.toLowerCase() !== session.account.appAccountToken.toLowerCase()) {
      this.purchaseEffect = 'unknown';
      return;
    }
    // A late receipt stays on its captured delivery port; loss of that auth must fail closed in the port.
    let outcome;
    try { outcome = await session.deliver({ ...request }, { ...snapshot }); }
    catch { return; }
    const checkout = this.checkout;
    // Pending purchases have no transaction ID yet. Exclude historical
    // transactions from the same plan even when Restore finishes them.
    const matches = checkout && checkout.productId === snapshot.productId &&
      (checkout.transactionId !== undefined ? checkout.transactionId === snapshot.transactionId :
        Number.isFinite(snapshot.purchaseDateMs) && snapshot.purchaseDateMs >= checkout.startedAt);
    if (outcome.status === 'finished' && outcome.transactionId === snapshot.transactionId) {
      this.deliveries.delete(snapshot.transactionId);
      this.deliveryFailures.delete(snapshot.transactionId);
      if (matches) {
        checkout.transactionId = snapshot.transactionId;
        checkout.finished = true;
      }
    } else if (outcome.status === 'rejected') {
      this.deliveries.delete(snapshot.transactionId);
      if (matches && (checkout.transactionId || outcome.code === 'apple_expired')) {
        this.purchaseEffect = null;
        this.checkout = null;
      }
      this.deliveryFailures.delete(snapshot.transactionId);
      this.deliveryFailures.set(snapshot.transactionId, outcome.code);
    }
  }
}
