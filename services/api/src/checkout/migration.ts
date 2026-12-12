import type { Sqlite } from '../storage.js';

// The opt-in test host owns application and backup, separately from the numbered default migrations.
// A v3 reservation already permitted dispatch. Never reinterpret one as a preparation.
export const stripeWebSchemaVersion = 'stripe-web-test-checkout-v5';
export const applePreparationLifetimeMs = 2 * 60_000;
const sql = `
CREATE TABLE stripe_web_customers (
 namespace TEXT NOT NULL, customer_id TEXT NOT NULL, account_id TEXT NOT NULL REFERENCES form_accounts(id),
 checkout_session_id TEXT NOT NULL,
 PRIMARY KEY(namespace,customer_id), UNIQUE(namespace,customer_id,account_id));
CREATE TABLE stripe_web_subscriptions (
 namespace TEXT NOT NULL, subscription_id TEXT NOT NULL, account_id TEXT NOT NULL REFERENCES form_accounts(id), customer_id TEXT NOT NULL,
 price_id TEXT NOT NULL, product_id TEXT, status TEXT NOT NULL, cancel_at_period_end INTEGER NOT NULL CHECK(cancel_at_period_end IN(0,1)),
 period_start INTEGER NOT NULL, period_end INTEGER NOT NULL, created_at INTEGER NOT NULL, event_high_water INTEGER,
 revision INTEGER NOT NULL CHECK(revision>=1),
 revoked INTEGER NOT NULL CHECK(revoked IN(0,1)), suspended INTEGER NOT NULL CHECK(suspended IN(0,1)),
 suppressed INTEGER NOT NULL CHECK(suppressed IN(0,1)),
 PRIMARY KEY(namespace,subscription_id), UNIQUE(namespace,subscription_id,account_id),
 FOREIGN KEY(namespace,customer_id,account_id) REFERENCES stripe_web_customers(namespace,customer_id,account_id));
CREATE TABLE stripe_web_checkouts (
 namespace TEXT NOT NULL, account_id TEXT NOT NULL REFERENCES form_accounts(id),
 request_id TEXT NOT NULL, binding_id TEXT NOT NULL, intent_hash TEXT NOT NULL, price_id TEXT NOT NULL, expires_at INTEGER NOT NULL,
 session_id TEXT, subscription_id TEXT, state TEXT NOT NULL CHECK(state IN('pending','completed','expired')),
 PRIMARY KEY(namespace,request_id), UNIQUE(namespace,binding_id), UNIQUE(namespace,session_id), UNIQUE(namespace,subscription_id),
 CHECK((state='completed')=(subscription_id IS NOT NULL)), CHECK(state='pending' OR session_id IS NOT NULL),
 FOREIGN KEY(namespace,subscription_id,account_id) REFERENCES stripe_web_subscriptions(namespace,subscription_id,account_id));
CREATE UNIQUE INDEX stripe_web_pending_checkout ON stripe_web_checkouts(namespace,account_id) WHERE state='pending';
CREATE TRIGGER stripe_web_checkout_identity BEFORE UPDATE ON stripe_web_checkouts
 WHEN NEW.namespace<>OLD.namespace OR NEW.account_id<>OLD.account_id OR NEW.request_id<>OLD.request_id
 OR NEW.binding_id<>OLD.binding_id OR NEW.intent_hash<>OLD.intent_hash OR NEW.price_id<>OLD.price_id OR NEW.expires_at<>OLD.expires_at
 OR (OLD.session_id IS NOT NULL AND NEW.session_id IS NOT OLD.session_id) OR OLD.state<>'pending'
 BEGIN SELECT RAISE(ABORT,'stripe_checkout_identity'); END;
CREATE TABLE stripe_web_events (
 namespace TEXT NOT NULL, event_id TEXT NOT NULL, account_id TEXT NOT NULL REFERENCES form_accounts(id), subscription_id TEXT,
 event_type TEXT NOT NULL, created INTEGER NOT NULL, digest TEXT NOT NULL,
 state TEXT NOT NULL CHECK(state IN('processed','rejected','held')), code TEXT NOT NULL,
 PRIMARY KEY(namespace,event_id));
CREATE TABLE stripe_web_disputes (
 namespace TEXT NOT NULL, dispute_id TEXT NOT NULL, account_id TEXT NOT NULL REFERENCES form_accounts(id),
 subscription_id TEXT NOT NULL, charge_id TEXT NOT NULL, status TEXT NOT NULL CHECK(status IN('open','won','lost')),
 PRIMARY KEY(namespace,dispute_id),
 FOREIGN KEY(namespace,subscription_id,account_id) REFERENCES stripe_web_subscriptions(namespace,subscription_id,account_id));
CREATE TABLE stripe_web_cancellations (
 namespace TEXT NOT NULL, subscription_id TEXT NOT NULL, account_id TEXT NOT NULL REFERENCES form_accounts(id), customer_id TEXT NOT NULL,
 reason TEXT NOT NULL CHECK(reason IN('revoked','suppressed')),
 state TEXT NOT NULL CHECK(state IN('pending_external','unknown','canceled')), request TEXT NOT NULL CHECK(json_valid(request)),
 PRIMARY KEY(namespace,subscription_id),
 FOREIGN KEY(namespace,subscription_id,account_id) REFERENCES stripe_web_subscriptions(namespace,subscription_id,account_id));
CREATE TABLE stripe_web_conflicts (
 namespace TEXT NOT NULL, conflict_key TEXT NOT NULL, account_id TEXT NOT NULL REFERENCES form_accounts(id),
 kind TEXT NOT NULL CHECK(kind IN('binding','linkage','event_variant','dispute_variant','dual_channel_conflict')),
 subscription_id TEXT, customer_id TEXT, event_id TEXT, detected_at_ms INTEGER NOT NULL, state TEXT NOT NULL CHECK(state='held'),
 PRIMARY KEY(namespace,conflict_key));
CREATE TRIGGER stripe_web_owner_immutable BEFORE UPDATE ON stripe_web_customers
 BEGIN SELECT RAISE(ABORT,'stripe_owner_immutable'); END;
CREATE TRIGGER stripe_web_subscription_identity BEFORE UPDATE OF namespace,subscription_id,customer_id,account_id,created_at ON stripe_web_subscriptions
 BEGIN SELECT RAISE(ABORT,'stripe_subscription_identity'); END;
CREATE TRIGGER stripe_web_sticky_denial BEFORE UPDATE ON stripe_web_subscriptions
 WHEN NEW.revoked<OLD.revoked OR NEW.suppressed<OLD.suppressed OR NEW.revision<=OLD.revision
  OR coalesce(NEW.event_high_water,-1)<coalesce(OLD.event_high_water,-1)
 BEGIN SELECT RAISE(ABORT,'stripe_sticky_denial'); END;
CREATE TRIGGER stripe_web_event_receipt BEFORE UPDATE ON stripe_web_events
 WHEN NEW.namespace<>OLD.namespace OR NEW.event_id<>OLD.event_id OR NEW.account_id<>OLD.account_id OR NEW.digest<>OLD.digest
  OR OLD.state='held' OR NEW.state<>'held'
 BEGIN SELECT RAISE(ABORT,'stripe_event_receipt_immutable'); END;
CREATE TRIGGER stripe_web_dispute_terminal BEFORE UPDATE ON stripe_web_disputes
 WHEN NEW.namespace<>OLD.namespace OR NEW.dispute_id<>OLD.dispute_id OR NEW.account_id<>OLD.account_id
  OR NEW.subscription_id<>OLD.subscription_id OR NEW.charge_id<>OLD.charge_id OR OLD.status<>'open'
 BEGIN SELECT RAISE(ABORT,'stripe_dispute_terminal'); END;
CREATE TRIGGER stripe_web_cancellation_progress BEFORE UPDATE ON stripe_web_cancellations
 WHEN NEW.namespace<>OLD.namespace OR NEW.subscription_id<>OLD.subscription_id OR NEW.account_id<>OLD.account_id
  OR NEW.customer_id<>OLD.customer_id OR NEW.reason<>OLD.reason OR NEW.request<>OLD.request
  OR OLD.state='canceled' OR NEW.state='pending_external'
 BEGIN SELECT RAISE(ABORT,'stripe_cancellation_progress'); END;
CREATE TRIGGER stripe_web_conflict_held_update BEFORE UPDATE ON stripe_web_conflicts
 BEGIN SELECT RAISE(ABORT,'stripe_conflict_held'); END;
CREATE TRIGGER stripe_web_conflict_held_delete BEFORE DELETE ON stripe_web_conflicts
 BEGIN SELECT RAISE(ABORT,'stripe_conflict_held'); END;
CREATE INDEX stripe_web_subscription_account ON stripe_web_subscriptions(namespace,account_id);
CREATE INDEX stripe_web_event_account ON stripe_web_events(namespace,account_id);
CREATE INDEX stripe_web_dispute_subscription ON stripe_web_disputes(namespace,subscription_id);
CREATE INDEX stripe_web_cancellation_account ON stripe_web_cancellations(namespace,account_id);
CREATE INDEX stripe_web_conflict_account ON stripe_web_conflicts(namespace,account_id);
`;

// The Apple ledger can change through delivery, restore or a provider notification.
// Record the same conflict key as Stripe's webhook inside the grant's own commit.
function dualPayment(at: string) {
  return `
 INSERT INTO stripe_web_conflicts
 SELECT s.namespace,'dual:'||s.subscription_id,s.account_id,'dual_channel_conflict',s.subscription_id,NULL,NULL,${at},'held'
 FROM stripe_web_subscriptions s
 JOIN apple_purchase_transactions t ON t.account_id=s.account_id AND t.transaction_id=NEW.transaction_id
 JOIN apple_purchase_grants g ON g.transaction_id=t.transaction_id AND g.account_id=t.account_id
 WHERE s.account_id=NEW.account_id AND s.product_id IS NOT NULL AND s.status='active'
 AND s.revoked=0 AND s.suppressed=0 AND s.suspended=0 AND s.period_start*1000<=${at} AND s.period_end*1000>${at}
 AND t.revocation_date_ms IS NULL AND t.is_upgraded=0 AND t.purchase_date_ms<=${at}
 AND (t.expires_date_ms IS NULL OR t.expires_date_ms>${at})
 AND (t.product_type<>'Auto-Renewable Subscription' OR NOT EXISTS (
   SELECT 1 FROM apple_purchase_transactions p WHERE p.original_transaction_id=t.original_transaction_id
     AND p.transaction_id<>t.transaction_id AND p.purchase_date_ms>=t.purchase_date_ms))
 ON CONFLICT(namespace,conflict_key) DO NOTHING;`;
}

const appleSql = `
CREATE TABLE stripe_web_apple_attempts (
 namespace TEXT NOT NULL, account_id TEXT NOT NULL REFERENCES form_accounts(id), request_id TEXT NOT NULL COLLATE NOCASE,
 product_id TEXT NOT NULL, actor_hash TEXT NOT NULL, reserved_at_ms INTEGER NOT NULL, dispatched_at_ms INTEGER,
 state TEXT NOT NULL CHECK(state IN('prepared','dispatched','superseded','cancelled','expired','settled')), transaction_id TEXT UNIQUE,
 PRIMARY KEY(account_id,request_id), CHECK((state='settled')=(transaction_id IS NOT NULL)),
 CHECK(typeof(reserved_at_ms)='integer' AND reserved_at_ms>=0),
 CHECK(dispatched_at_ms IS NULL OR (typeof(dispatched_at_ms)='integer' AND dispatched_at_ms>=reserved_at_ms
   AND dispatched_at_ms<reserved_at_ms+${applePreparationLifetimeMs})),
 CHECK(state='cancelled' OR (state IN('dispatched','settled','expired'))=(dispatched_at_ms IS NOT NULL)),
 FOREIGN KEY(transaction_id,account_id,product_id) REFERENCES apple_purchase_transactions(transaction_id,account_id,product_id));
CREATE UNIQUE INDEX stripe_web_pending_apple ON stripe_web_apple_attempts(account_id) WHERE state IN('prepared','dispatched');
CREATE TRIGGER stripe_web_apple_progress BEFORE UPDATE ON stripe_web_apple_attempts
 WHEN NEW.namespace<>OLD.namespace OR NEW.account_id<>OLD.account_id OR NEW.request_id<>OLD.request_id COLLATE BINARY
 OR NEW.product_id<>OLD.product_id OR NEW.actor_hash<>OLD.actor_hash OR NEW.reserved_at_ms<>OLD.reserved_at_ms
 OR (NEW.state<>'dispatched' AND NEW.dispatched_at_ms IS NOT OLD.dispatched_at_ms)
 OR NOT ((OLD.state='prepared' AND NEW.state IN('dispatched','superseded','cancelled'))
   OR (OLD.state='dispatched' AND NEW.state IN('cancelled','settled','expired')))
 BEGIN SELECT RAISE(ABORT,'apple_attempt_identity'); END;
CREATE TRIGGER stripe_web_apple_retained BEFORE DELETE ON stripe_web_apple_attempts
 BEGIN SELECT RAISE(ABORT,'apple_attempt_retained'); END;
CREATE TRIGGER stripe_web_apple_superseded AFTER INSERT ON stripe_web_checkouts
 WHEN NEW.state='pending'
 BEGIN
 UPDATE stripe_web_apple_attempts SET state='superseded'
 WHERE namespace=NEW.namespace AND account_id=NEW.account_id AND state='prepared';
 END;
CREATE TRIGGER stripe_web_apple_granted AFTER INSERT ON apple_purchase_grants
 BEGIN ${dualPayment('NEW.granted_at_ms')} END;
CREATE TRIGGER stripe_web_apple_refreshed AFTER UPDATE ON apple_purchase_transactions
 BEGIN ${dualPayment('NEW.updated_at_ms')} END;
CREATE TRIGGER stripe_web_apple_conflict AFTER INSERT ON stripe_web_conflicts
 WHEN NEW.kind='dual_channel_conflict' AND NEW.event_id IS NULL
 BEGIN
 UPDATE stripe_web_subscriptions SET revision=revision+1
 WHERE namespace=NEW.namespace AND account_id=NEW.account_id AND subscription_id=NEW.subscription_id;
 END;
CREATE TRIGGER stripe_web_apple_delivered AFTER INSERT ON apple_purchase_deliveries
 BEGIN
 UPDATE stripe_web_apple_attempts SET state='settled',transaction_id=NEW.transaction_id
 WHERE account_id=NEW.account_id AND product_id=NEW.product_id AND state='dispatched'
 AND EXISTS (SELECT 1 FROM apple_purchase_transactions t WHERE t.transaction_id=NEW.transaction_id
   AND t.purchase_date_ms>=dispatched_at_ms AND t.purchase_date_ms<=NEW.delivered_at_ms)
 AND NOT EXISTS (SELECT 1 FROM stripe_web_apple_attempts WHERE transaction_id=NEW.transaction_id);
 END;
`;
export const stripeWebTables = Object.freeze(['stripe_web_customers', 'stripe_web_subscriptions', 'stripe_web_events', 'stripe_web_checkouts',
  'stripe_web_disputes', 'stripe_web_cancellations', 'stripe_web_conflicts', 'stripe_web_apple_attempts'] as const);
export const stripeWebMigration = Object.freeze({ name: stripeWebSchemaVersion, sql: sql + appleSql });

// Standalone Stripe fixtures do not install an Apple ledger.
function selectedSql(db: Sqlite) {
  const ledger = db.prepare(`SELECT name FROM main.sqlite_master WHERE type='table'
    AND name IN ('apple_purchase_owners','apple_purchase_transactions','apple_purchase_grants','apple_purchase_deliveries')`).all();
  if (!ledger.length) return sql;
  if (ledger.length !== 4) throw new Error('stripe_schema_held');
  return stripeWebMigration.sql;
}

function installed(db: Sqlite) {
  return db.prepare(`SELECT sql FROM sqlite_master WHERE name NOT GLOB 'sqlite_*'
    AND (name GLOB 'stripe_web_*' OR tbl_name GLOB 'stripe_web_*')`).all() as { sql: string }[];
}

export function assertStripeWebSchema(db: Sqlite): void {
  const normalize = (statement: string) => statement.trim().replace(/;$/, '').replace(/\s+/g, ' ');
  const expected = selectedSql(db).trim().split(/\n(?=CREATE )/).map(normalize);
  const actual = new Set(installed(db).map(row => normalize(row.sql)));
  if (expected.length !== actual.size || expected.some(statement => !actual.has(statement)))
    throw new Error('stripe_schema_held');
}

export function applyStripeWebMigration(db: Sqlite): void {
  db.transaction(() => {
    if (!installed(db).length) db.exec(selectedSql(db));
    assertStripeWebSchema(db);
  }).immediate();
}
