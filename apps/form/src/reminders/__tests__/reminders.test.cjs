const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const ts = require('typescript');

// Exact TS sources transpiled in memory; native modules are synthetic stand-ins. No device, network or scratch.
function load(file, resolve) {
  const source = readFileSync(join(__dirname, '..', file), 'utf8');
  const compiled = ts.transpileModule(source, {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
  }).outputText;
  const mod = { exports: {} };
  new Function('require', 'module', 'exports', compiled)(resolve, mod, mod.exports);
  return mod.exports;
}
const none = name => { throw new Error(`unexpected import ${name}`); };
const schedule = load('schedule.ts', none);
const port = load('port.ts', none);
const memory = load('memory.ts', none);
const sync = load('sync.ts', name => name === './port' ? port : name === './schedule' ? schedule : none(name));
function loadNative(reactNative = { Platform: { OS: 'ios' }, Linking: { openSettings: async () => {} } }) {
  return load('native.ts', name => name === 'react-native' ? reactNative : name === './port' ? port
    : name === './schedule' ? schedule : none(name));
}
const prefs = (overrides = {}) => ({ remindersEnabled: true, trainingDaysPerWeek: 3, ...overrides });
const account = (id, overrides = {}) => ({ accountId: id, preferences: prefs(overrides) });

test('training days spread across the week and plans exist only when reminders are on', () => {
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7].map(schedule.trainingWeekdays),
    [[1], [2, 4], [1, 3, 5], [1, 2, 4, 5], [1, 2, 3, 4, 5], [1, 2, 3, 4, 5, 6], [1, 2, 3, 4, 5, 6, 7]]);
  for (const bad of [0, 8, -1, NaN, Infinity, '3']) assert.deepEqual(schedule.trainingWeekdays(bad), []);
  assert.equal(schedule.reminderPlan(prefs({ remindersEnabled: false })), null);
  assert.equal(schedule.reminderPlan(prefs({ trainingDaysPerWeek: 0 })), null);
  const plan = schedule.reminderPlan(prefs());
  assert.deepEqual({ ...plan, weekdays: [...plan.weekdays] }, { weekdays: [1, 3, 5], hour: 18, minute: 0 });
  assert.equal(Object.isFrozen(plan), true);
  assert.equal(schedule.describePlan(plan), 'Mon, Wed and Fri at 6:00 PM');
  assert.equal(schedule.describePlan(schedule.reminderPlan(prefs({ trainingDaysPerWeek: 7 }))), 'Every day at 6:00 PM');
  assert.equal(schedule.describePlan(schedule.reminderPlan(prefs({ trainingDaysPerWeek: 1 }))), 'Mon at 6:00 PM');
  // A future explicit schedule (weekdays and time) wins; invalid parts fall back.
  const explicit = schedule.reminderPlan(prefs(), { weekdays: [7, 2, 2, 9], time: { hour: 7, minute: 5 } });
  assert.deepEqual([...explicit.weekdays], [2, 7]);
  assert.equal(schedule.describePlan(explicit), 'Tue and Sun at 7:05 AM');
  assert.equal(schedule.planKey(schedule.reminderPlan(prefs(), { time: { hour: 24, minute: 0 } })), '1,3,5@18:0');
  assert.equal(schedule.formatReminderTime({ hour: 0, minute: 0 }), '12:00 AM');
  assert.equal(schedule.formatReminderTime({ hour: 12, minute: 30 }), '12:30 PM');
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7].map(schedule.nativeWeekday), [2, 3, 4, 5, 6, 7, 1]);
  assert.equal(port.canDeliver('granted') && port.canDeliver('provisional'), true);
  assert.equal(['denied', 'undetermined', 'unsupported'].some(port.canDeliver), false);
});

test('sync schedules from saved preferences, reschedules on change and cancels on sign-out or account change', async () => {
  const device = memory.createMemoryReminders({ permission: 'granted' });
  const s = sync.createReminderSync(device);
  await s.observe({ phase: 'restoring', account: null });
  assert.deepEqual(device.calls, []); // launch never prompts or touches the schedule before the account is known
  await s.observe({ phase: 'ready', account: account('a') });
  assert.deepEqual(device.calls, ['permission', 'replaceSchedule']);
  assert.deepEqual([...device.scheduled[0].weekdays], [1, 3, 5]);
  await s.observe({ phase: 'ready', account: account('a') }); // unchanged snapshot: no rewrite
  assert.equal(device.calls.length, 2);
  await s.observe({ phase: 'ready', account: account('a', { trainingDaysPerWeek: 4 }) });
  assert.deepEqual([...device.scheduled[0].weekdays], [1, 2, 4, 5]);
  await s.observe({ phase: 'loading', account: null }); // transitional phases keep the schedule
  assert.equal(device.scheduled.length, 1);
  await s.observe({ phase: 'ready', account: account('a', { trainingDaysPerWeek: 4, remindersEnabled: false }) });
  assert.deepEqual(device.scheduled, []); assert.equal(device.calls.at(-1), 'cancelAll');
  await s.observe({ phase: 'ready', account: account('a', { trainingDaysPerWeek: 4 }) });
  assert.equal(device.scheduled.length, 1);
  await s.observe({ phase: 'signed-out', account: null });
  assert.deepEqual(device.scheduled, []); assert.equal(s.state().accountId, null);
  await s.observe({ phase: 'ready', account: account('b', { remindersEnabled: false }) });
  assert.deepEqual(device.scheduled, []); assert.equal(s.state().accountId, 'b');
  await s.observe({ phase: 'ready', account: account('c') });
  assert.equal(device.scheduled.length, 1);
  await s.cancelAll(); // account deletion path that bypasses a snapshot
  assert.deepEqual(device.scheduled, []);
  assert.equal(device.calls.includes('requestPermission'), false); // sync never prompts
});

test('sync leaves nothing scheduled without permission, then schedules after a later grant', async () => {
  const device = memory.createMemoryReminders({ permission: 'denied' });
  const s = sync.createReminderSync(device);
  await s.observe({ phase: 'ready', account: account('a') });
  assert.deepEqual(device.scheduled, []); assert.equal(s.state().permission, 'denied');
  assert.deepEqual(device.calls, ['permission', 'cancelAll']);
  device.setPermission('granted');
  await s.refresh(); // returning from Settings or after the primer prompt
  assert.equal(device.scheduled.length, 1); assert.equal(s.state().permission, 'granted');
});

test('sync records failures and retries on the next snapshot without overlapping writes', async () => {
  const failing = memory.createMemoryReminders({ permission: 'granted', fail: { replaceSchedule: new Error('synthetic failure') } });
  const s = sync.createReminderSync(failing);
  await s.observe({ phase: 'ready', account: account('a') });
  assert.equal(s.state().error, 'synthetic failure'); assert.equal(s.state().applied, 'unknown');
  await s.observe({ phase: 'ready', account: account('a') });
  assert.equal(failing.calls.filter(call => call === 'replaceSchedule').length, 2);

  const order = [];
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  const slow = { ...memory.createMemoryReminders({ permission: 'granted' }),
    permission: async () => 'granted',
    replaceSchedule: async plan => { order.push(`start ${plan.weekdays.length}`); await gate; order.push(`end ${plan.weekdays.length}`); },
    cancelAll: async () => { order.push('cancel'); } };
  const serial = sync.createReminderSync(slow);
  serial.observe({ phase: 'ready', account: account('a') });
  await new Promise(resolve => setImmediate(resolve));
  const last = serial.observe({ phase: 'signed-out', account: null });
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(order, ['start 3']); // the cancel waits for the in-flight write
  release(); await last;
  assert.deepEqual(order, ['start 3', 'end 3', 'cancel']);
  // Snapshots that arrive before a queued write starts coalesce to the latest desired state.
  order.length = 0;
  const coalesced = sync.createReminderSync({ ...slow, replaceSchedule: async () => { order.push('schedule'); } });
  coalesced.observe({ phase: 'ready', account: account('a') });
  await coalesced.observe({ phase: 'signed-out', account: null });
  assert.deepEqual(order, ['cancel']);
});

function fakeNotifications(status) {
  const calls = [];
  return { calls, module: {
    SchedulableTriggerInputTypes: { WEEKLY: 'weekly' },
    getPermissionsAsync: async () => { calls.push(['get']); return status(); },
    requestPermissionsAsync: async request => { calls.push(['request', request]); return status('ask'); },
    scheduleNotificationAsync: async request => { calls.push(['schedule', request]); return request.identifier; },
    cancelAllScheduledNotificationsAsync: async () => { calls.push(['cancelAll']); },
  } };
}

test('native adapter maps permission, schedules weekly local reminders and opens app settings', async () => {
  const native = loadNative();
  assert.equal(native.permissionFrom({ status: 'undetermined', ios: { status: 0 } }), 'undetermined');
  assert.equal(native.permissionFrom({ status: 'denied', ios: { status: 1 } }), 'denied');
  assert.equal(native.permissionFrom({ status: 'granted', ios: { status: 2 } }), 'granted');
  assert.equal(native.permissionFrom({ status: 'granted', ios: { status: 3 } }), 'provisional');
  assert.equal(native.permissionFrom({ status: 'granted', ios: { status: 4 } }), 'granted');
  assert.equal(native.permissionFrom({ status: 'granted' }), 'granted');
  assert.equal(native.permissionFrom(null), 'unsupported');

  let answered = false;
  const fake = fakeNotifications(ask => {
    if (ask) answered = true;
    return answered ? { status: 'granted', ios: { status: 2 } } : { status: 'undetermined', ios: { status: 0 } };
  });
  let opened = 0;
  const loads = [];
  const adapter = native.createNativeReminders({ platform: 'ios', load: () => { loads.push(1); return fake.module; },
    openSettings: async () => { opened++; } });
  assert.deepEqual(loads, []); // nothing native loads until first use
  assert.equal(await adapter.permission(), 'undetermined');
  await assert.rejects(adapter.replaceSchedule(schedule.reminderPlan(prefs())), /not granted/);
  assert.equal(await adapter.requestPermission(), 'granted');
  assert.deepEqual(fake.calls.find(call => call[0] === 'request')[1], { ios: { allowAlert: true, allowSound: true, allowBadge: false } });
  assert.equal(await adapter.requestPermission(), 'granted');
  assert.equal(fake.calls.filter(call => call[0] === 'request').length, 1); // never re-prompts once decided
  fake.calls.length = 0;
  await adapter.replaceSchedule(schedule.reminderPlan(prefs({ trainingDaysPerWeek: 2 })));
  assert.deepEqual(fake.calls, [['get'], ['cancelAll'],
    ['schedule', { identifier: 'form-reminder-2', content: { title: 'Time to train', body: 'Your Form workout is ready when you are.', sound: 'default' },
      trigger: { type: 'weekly', weekday: 3, hour: 18, minute: 0 } }],
    ['schedule', { identifier: 'form-reminder-4', content: { title: 'Time to train', body: 'Your Form workout is ready when you are.', sound: 'default' },
      trigger: { type: 'weekly', weekday: 5, hour: 18, minute: 0 } }]]);
  await adapter.cancelAll();
  assert.deepEqual(fake.calls.at(-1), ['cancelAll']);
  await adapter.openSettings(); assert.equal(opened, 1);
  assert.equal(loads.length, 1);

  // Default recovery link is the system app-settings page.
  let linked = 0;
  const linking = loadNative({ Platform: { OS: 'ios' }, Linking: { openSettings: async () => { linked++; } } });
  await linking.createNativeReminders({ load: () => fake.module }).openSettings(); assert.equal(linked, 1);
});

test('native adapter degrades to unsupported on web, a missing module or a throwing permission read', async () => {
  const native = loadNative();
  let loaded = false;
  const web = native.createNativeReminders({ platform: 'web', load: () => { loaded = true; throw new Error('must not load'); } });
  assert.equal(await web.permission(), 'unsupported'); assert.equal(await web.requestPermission(), 'unsupported');
  await web.cancelAll(); await assert.rejects(web.replaceSchedule(schedule.reminderPlan(prefs())), /not supported/);
  assert.equal(loaded, false);
  const missing = native.createNativeReminders({ platform: 'ios', load: () => { throw new Error('native module missing'); } });
  assert.equal(await missing.permission(), 'unsupported');
  const throwing = native.createNativeReminders({ platform: 'ios', load: () => ({ ...fakeNotifications(() => null).module,
    getPermissionsAsync: async () => { throw new Error('bridge error'); } }) });
  assert.equal(await throwing.permission(), 'unsupported');
});

test('app config links expo-notifications for local reminders only, with the push entitlement removed', () => {
  const app = JSON.parse(readFileSync(join(__dirname, '..', '..', '..', 'app.json'), 'utf8')).expo;
  const plugins = app.plugins.map(plugin => Array.isArray(plugin) ? plugin[0] : plugin);
  const notifications = plugins.indexOf('expo-notifications');
  assert.notEqual(notifications, -1);
  assert.equal(plugins.indexOf('./plugins/withLocalNotificationsOnly'), notifications + 1);
  assert.equal(app.ios.entitlements?.['aps-environment'], undefined);
  assert.equal(app.ios.infoPlist.UIBackgroundModes, undefined); // no remote-notification background mode
  const pkg = JSON.parse(readFileSync(join(__dirname, '..', '..', '..', 'package.json'), 'utf8'));
  assert.match(pkg.dependencies['expo-notifications'], /^~57\./);
  const plugin = readFileSync(join(__dirname, '..', '..', '..', 'plugins', 'withLocalNotificationsOnly.js'), 'utf8');
  assert.match(plugin, /withFinalizedMod/); assert.match(plugin, /'aps-environment'/);
  // No push token or remote registration path exists in the reminders sources.
  for (const file of ['native.ts', 'port.ts', 'sync.ts', 'schedule.ts', 'memory.ts']) {
    assert.doesNotMatch(readFileSync(join(__dirname, '..', file), 'utf8'), /PushToken|registerForPush|getDevicePushToken/);
  }
});
