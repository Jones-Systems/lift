import test from 'node:test';
import assert from 'node:assert/strict';
import { SettingError, setting } from '../../src/startup-settings.js';
import { parseUsageLimitsSettings, type UsageLimitsSettings } from '../../src/usage-limits/settings.js';
import { usageSettings } from './policy-fixture.js';

type Grants = UsageLimitsSettings['grants'];
const grants = (change: Partial<Grants>): unknown => ({ ...usageSettings(), grants: { ...usageSettings().grants, ...change } });
/** What the operator reads at start-up and from --check-config. */
const refusal = (input: unknown): string => {
  try { setting('FORM_USAGE_LIMITS', () => parseUsageLimitsSettings(input)); return 'accepted'; }
  catch (error) { assert.ok(error instanceof SettingError); return error.message; }
};

test('limits that would refuse coaching to everyone by mistake stop the start', () => {
  // A misspelled name matches nothing, so nobody could use coaching and nothing would say why.
  assert.match(refusal(grants({ everyone: ['cap.standrad'] })), /check grants\.everyone\[0\]\)$/);
  assert.match(refusal(grants({ entitlements: { form_plus: ['cap.standard', 'cap.other'] } })), /check grants\.entitlements\.form_plus\[1\]\)$/);
  assert.match(refusal(grants({ entitlements: {} })), /check grants\.operations\[0\]\)$/, 'nobody could hold the capability');
  assert.match(refusal(grants({ entitlements: { form_plus: [] } })), /check grants\.operations\[0\]\)$/);
});

test('an entitlement the server never grants is refused without repeating its name', () => {
  const message = refusal(grants({ everyone: ['cap.standard'], entitlements: { 'private-name': ['cap.standard'] } }));
  assert.match(message, /check grants\.entitlements\)$/); assert.doesNotMatch(message, /private-name/);
});

test('coaching for everyone, for members, or for both is accepted', () => {
  for (const change of [{}, { everyone: ['cap.standard'] }, { everyone: ['cap.standard'], entitlements: {} }, { everyone: ['cap.standard'], entitlements: { form_plus: [] } }])
    assert.equal(refusal(grants(change)), 'accepted');
});
