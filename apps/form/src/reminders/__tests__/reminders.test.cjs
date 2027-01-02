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
const choices = load('choices.ts', name => name === './schedule' ? schedule : none(name));
function loadNative(reactNative = { Platform: { OS: 'ios' }, Linking: { openSettings: async () => {} } }, components = () => ({})) {
  return load('native.ts', name => name === 'react-native' ? reactNative : name === 'expo' ? { requireOptionalNativeModule: components } : name === './port' ? port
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
  // Picked days and time win over the spread, but never turn reminders on.
  const picked = { weekdays: [7, 2], hour: 7, minute: 5 };
  assert.equal(schedule.reminderPlan(prefs({ remindersEnabled: false }), picked), null);
  const explicit = schedule.reminderPlan(prefs(), picked);
  assert.deepEqual([...explicit.weekdays], [2, 7]);
  assert.equal(schedule.describePlan(explicit), 'Tue and Sun at 7:05 AM');
  assert.equal(schedule.formatReminderTime({ hour: 0, minute: 0 }), '12:00 AM');
  assert.equal(schedule.formatReminderTime({ hour: 12, minute: 30 }), '12:30 PM');
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7].map(schedule.nativeWeekday), [2, 3, 4, 5, 6, 7, 1]);
  assert.equal(port.canDeliver('granted') && port.canDeliver('provisional'), true);
  assert.equal(['denied', 'undetermined', 'unsupported'].some(port.canDeliver), false);
});

function phoneStorage() {
  const items = new Map();
  return { items, async getItem(key) { return items.get(key) ?? null; }, async setItem(key, value) { items.set(key, value); },
    async deleteItem(key) { items.delete(key); } };
}

test('picked days and time are stored per account and only when valid', async () => {
  const storage = phoneStorage();
  const store = choices.createReminderChoices(storage);
  assert.equal(await store.load('a'), null);
  await store.save('a', { weekdays: [2, 6], hour: 7, minute: 15 });
  assert.deepEqual(await store.load('a'), { weekdays: [2, 6], hour: 7, minute: 15 });
  assert.equal(await store.load('b'), null); // another account never inherits them
  for (const bad of [null, { weekdays: [], hour: 7, minute: 0 }, { weekdays: [8], hour: 7, minute: 0 }, { weekdays: [1, 1], hour: 7, minute: 0 },
    { weekdays: [1], hour: 24, minute: 0 }, { weekdays: [1], hour: 7, minute: 60 }]) {
    assert.equal(schedule.isReminderChoice(bad), false);
    await assert.rejects(store.save('a', bad), /reminder_choice_invalid/);
    storage.items.set(choices.REMINDER_CHOICE_KEY, JSON.stringify({ accountId: 'a', choice: bad }));
    assert.equal(await store.load('a'), null);
  }
  storage.items.set(choices.REMINDER_CHOICE_KEY, '{');
  assert.equal(await store.load('a'), null);
});

test('one account choosing times keeps the other account\'s on the same phone', async () => {
  const storage = phoneStorage(), store = choices.createReminderChoices(storage);
  const mine = { weekdays: [1, 3, 5, 7], hour: 19, minute: 0 }, theirs = { weekdays: [2], hour: 6, minute: 30 };
  // Saved by an earlier version of Form, which kept one account's times.
  storage.items.set(choices.REMINDER_CHOICE_KEY, JSON.stringify({ accountId: 'a', choice: mine }));
  assert.deepEqual(await store.load('a'), mine);
  await store.save('b', theirs);
  assert.deepEqual([await store.load('a'), await store.load('b'), await store.load('c')], [mine, theirs, null]);
  // Deleting one account takes its own times and no others.
  await assert.rejects(choices.createReminderChoices({ ...storage, setItem: async () => {} }).clear('b'), /reminder_choice_not_cleared/);
  await store.clear('b'); assert.deepEqual([await store.load('a'), await store.load('b')], [mine, null]);
  assert.equal([...storage.items.values()].some(text => text.includes('"b"')), false);
  await store.clear('a'); assert.equal(storage.items.size, 0);
});

test('an edit replaces the schedule, and turning off or signing out leaves nothing scheduled', async () => {
  const device = memory.createMemoryReminders({ permission: 'granted' });
  const store = choices.createReminderChoices(phoneStorage());
  const s = sync.createReminderSync(device, store);
  await store.save('a', { weekdays: [6], hour: 7, minute: 30 });
  await s.observe({ phase: 'ready', account: account('a', { remindersEnabled: false }) });
  assert.deepEqual(device.scheduled, []); // picking times alone schedules nothing
  await s.observe({ phase: 'ready', account: account('a') });
  assert.deepEqual(device.scheduled.map(schedule.planKey), ['6@7:30']);
  await store.save('a', { weekdays: [2, 4], hour: 20, minute: 0 }); await s.refresh();
  assert.deepEqual(device.scheduled.map(schedule.planKey), ['2,4@20:0']);
  await s.observe({ phase: 'ready', account: account('a', { trainingDaysPerWeek: 6 }) });
  assert.deepEqual(device.scheduled.map(schedule.planKey), ['2,4@20:0']); // picked days win over training days
  await s.observe({ phase: 'ready', account: account('a', { remindersEnabled: false }) });
  assert.deepEqual(device.scheduled, []);
  await s.observe({ phase: 'ready', account: account('a') });
  await s.observe({ phase: 'signed-out', account: null }); await s.refresh();
  assert.deepEqual(device.scheduled, []); // returning to the app signed out does not bring them back
  await s.observe({ phase: 'ready', account: account('b') });
  assert.deepEqual(device.scheduled.map(schedule.planKey), ['1,3,5@18:0']);
});

test('unreadable picked times keep the current schedule but never block turning off', async () => {
  const device = memory.createMemoryReminders({ permission: 'granted' });
  let locked = false;
  const store = { load: async () => { if (locked) throw new Error('storage locked'); return { weekdays: [6], hour: 7, minute: 30 }; } };
  const s = sync.createReminderSync(device, store);
  await s.observe({ phase: 'ready', account: account('a') });
  locked = true; await s.refresh();
  assert.equal(s.state().error, 'storage locked');
  assert.deepEqual(device.scheduled.map(schedule.planKey), ['6@7:30']);
  await s.observe({ phase: 'ready', account: account('a', { remindersEnabled: false }) });
  assert.deepEqual(device.scheduled, []); assert.equal(s.state().error, null);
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

test('a reminder promises nothing the phone cannot know, and the next start replaces older words', async () => {
  // It repeats every week from the phone alone, so it can go out with no plan, offline or after today's workout.
  for (const text of Object.values(schedule.REMINDER_CONTENT)) assert.doesNotMatch(text, /workout|plan|today|is ready|scheduled/i);
  const store = [];
  const phone = { permission: async () => 'granted', replaceSchedule: async plan => { store.push(plan); }, cancelAll: async () => {} };
  for (let start = 0; start < 2; start++) {
    const reminders = sync.createReminderSync(phone);
    reminders.observe({ phase: 'ready', account: account('a') });
    await reminders.idle();
  }
  assert.equal(store.length, 2); // same days and time, still written again after a restart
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
    ['schedule', { identifier: 'form-reminder-2', content: { title: 'Time to train', body: 'Open Form when you’re ready.', sound: 'default' },
      trigger: { type: 'weekly', weekday: 3, hour: 18, minute: 0 } }],
    ['schedule', { identifier: 'form-reminder-4', content: { title: 'Time to train', body: 'Open Form when you’re ready.', sound: 'default' },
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
  const failing = native.createNativeReminders({ platform: 'ios', load: () => { throw new Error('native module missing'); } });
  assert.equal(await failing.permission(), 'unsupported');
  await assert.rejects(failing.cancelAll(), /native module missing/, 'a phone that was not asked has not cancelled anything');
  const throwing = native.createNativeReminders({ platform: 'ios', load: () => ({ ...fakeNotifications(() => null).module,
    getPermissionsAsync: async () => { throw new Error('bridge error'); } }) });
  assert.equal(await throwing.permission(), 'unsupported');
});

test('an installed app without the notifications component never loads the package', async () => {
  // Metro turns an error thrown while a lazy require loads into a fatal crash, so the load itself must not be attempted.
  for (const components of [() => null, name => name === 'ExpoNotificationScheduler' ? {} : null,
    () => { throw new Error('native registry unavailable'); }]) {
    const native = loadNative(undefined, components);
    let loads = 0;
    const device = native.createNativeReminders({ load: () => { loads++; throw new Error('must not load'); } });
    assert.equal(await device.permission(), 'unsupported'); assert.equal(await device.requestPermission(), 'unsupported');
    const s = sync.createReminderSync(device);
    await s.observe({ phase: 'ready', account: account('a') }); // reminders saved on from a newer app
    await s.observe({ phase: 'signed-out', account: null });
    assert.deepEqual(s.state(), { applied: 'none', accountId: null, permission: 'unsupported', error: null });
    await s.cancelAll(); // deleting the account asks for proof
    assert.match(s.state().error, /could not be cancelled/); await s.observe({ phase: 'signed-out', account: null }); assert.equal(s.state().error, null);
    assert.equal(loads, 0);
  }
});

test('signing out keeps trying while the phone can neither cancel nor say what it permits', async () => {
  let broken = false;
  const failing = value => async () => { if (broken) throw new Error('bridge error'); return value; };
  const module = { ...fakeNotifications(() => null).module, getPermissionsAsync: failing({ status: 'granted', ios: { status: 2 } }) };
  let scheduled = 0;
  module.scheduleNotificationAsync = async () => { scheduled++; };
  module.cancelAllScheduledNotificationsAsync = async () => { await failing()(); scheduled = 0; };
  const s = sync.createReminderSync(loadNative().createNativeReminders({ load: () => module }));
  await s.observe({ phase: 'ready', account: account('a') }); assert.ok(scheduled > 0);
  broken = true; await s.observe({ phase: 'signed-out', account: null });
  assert.equal(s.state().error, 'bridge error'); assert.ok(scheduled > 0, 'the reminders are still there, so this is not done');
  broken = false; await s.refresh();
  assert.equal(scheduled, 0); assert.equal(s.state().error, null);
});

test('a time zone or clock change keeps the picked local time and is re-applied on return to the app', async t => {
  const zone = process.env.TZ;
  t.after(() => { if (zone === undefined) delete process.env.TZ; else process.env.TZ = zone; });
  const fake = fakeNotifications(() => ({ status: 'granted', ios: { status: 2 } }));
  const s = sync.createReminderSync(loadNative().createNativeReminders({ load: () => fake.module }),
    { load: async () => ({ weekdays: [1], hour: 6, minute: 45 }) });
  const applied = [];
  for (const TZ of ['America/New_York', 'Asia/Tokyo', 'Pacific/Kiritimati']) {
    process.env.TZ = TZ; fake.calls.length = 0;
    if (applied.length) await s.refresh(); else await s.observe({ phase: 'ready', account: account('a') });
    assert.deepEqual(fake.calls.map(call => call[0]), ['get', 'get', 'cancelAll', 'schedule']);
    applied.push(fake.calls.at(-1)[1].trigger);
  }
  // Wall-clock fields only: no instant, offset or zone that would pin the reminder to where it was set.
  for (const trigger of applied) assert.deepEqual(trigger, { type: 'weekly', weekday: 2, hour: 6, minute: 45 });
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
  assert.match(pkg.dependencies['expo-notifications'], /^~?57\./);
  const plugin = readFileSync(join(__dirname, '..', '..', '..', 'plugins', 'withLocalNotificationsOnly.js'), 'utf8');
  assert.match(plugin, /withFinalizedMod/); assert.match(plugin, /'aps-environment'/);
  // No push token or remote registration path exists in the reminders sources.
  for (const file of ['native.ts', 'port.ts', 'sync.ts', 'schedule.ts', 'choices.ts', 'memory.ts']) {
    assert.doesNotMatch(readFileSync(join(__dirname, '..', file), 'utf8'), /PushToken|registerForPush|getDevicePushToken/);
  }
});

test('deleting an account removes its reminder times from this phone, and nobody else\'s', async () => {
  const storage = phoneStorage(), store = choices.createReminderChoices(storage), picked = { weekdays: [2, 6], hour: 7, minute: 15 };
  await store.save('a', picked);
  await store.clear('b'); assert.deepEqual(await store.load('a'), picked);
  await assert.rejects(choices.createReminderChoices({ ...storage, deleteItem: async () => { throw Error('locked'); } }).clear('a'), /locked/);
  await assert.rejects(choices.createReminderChoices({ ...storage, deleteItem: async () => {} }).clear('a'), /reminder_choice_not_cleared/);
  await store.clear('a'); assert.equal(storage.items.size, 0);
  await store.clear('a');
  // An entry nobody can read could belong to the deleted account, and is of no use to anyone.
  storage.items.set(choices.REMINDER_CHOICE_KEY, '{'); await store.clear('a'); assert.equal(storage.items.size, 0);
});

test('a save that began before an account was cleared cannot bring its reminder times back', async () => {
  const mine = { weekdays: [1, 3], hour: 7, minute: 30 }, theirs = { weekdays: [2], hour: 6, minute: 0 };
  const settle = () => new Promise(resolve => setImmediate(resolve));
  for (const saving of ['a', 'b']) {
    const storage = phoneStorage(); let release;
    await choices.createReminderChoices(storage).save('a', mine);
    const gate = new Promise(resolve => { release = resolve; });
    // The app and account cleanup each open their own store over the phone's one entry.
    const app = choices.createReminderChoices({ ...storage, setItem: async (key, value) => { await gate; await storage.setItem(key, value); } });
    const cleanup = choices.createReminderChoices(storage);
    const saved = app.save(saving, saving === 'a' ? mine : theirs); await settle();
    const cleared = cleanup.clear('a'); await settle();
    release(); await Promise.all([saved, cleared]);
    assert.equal(await cleanup.load('a'), null, `delayed save for ${saving}`);
    assert.deepEqual(await cleanup.load('b'), saving === 'b' ? theirs : null);
    await app.save('a', theirs); assert.deepEqual(await cleanup.load('a'), theirs); // an ordinary save afterwards still works
  }
});

test('two stores saving at once keep both accounts, and a failed operation holds up nothing after it', async () => {
  const storage = phoneStorage(), picked = { weekdays: [2, 6], hour: 7, minute: 15 };
  const store = choices.createReminderChoices(storage), other = choices.createReminderChoices(storage);
  await Promise.all([store.save('a', picked), other.save('b', picked)]);
  assert.deepEqual([await store.load('a'), await store.load('b')], [picked, picked]);
  const locked = async () => { throw new Error('locked'); };
  const failing = choices.createReminderChoices({ getItem: locked, setItem: locked, deleteItem: locked });
  const failed = [failing.load('a'), failing.save('a', picked), failing.clear('a')].map(result => assert.rejects(result, /locked/));
  const cleared = store.clear('a');
  await Promise.all([...failed, cleared]);
  assert.deepEqual([await store.load('a'), await store.load('b')], [null, picked]);
});

test('switching accounts cancels the previous account\'s reminders even when the next one\'s times cannot be read', async () => {
  for (const partly of [false, true]) for (const signOut of [true, false]) {
    const device = memory.createMemoryReminders({ permission: 'granted' });
    let locked = true, left = 0;
    // A write can fail after some reminders were already scheduled.
    const phone = { ...device, replaceSchedule: async plan => { left = plan.weekdays.length; if (partly && locked) throw new Error('partly scheduled'); },
      cancelAll: async () => { left = 0; } };
    const s = sync.createReminderSync(phone, { load: async id => { if (id === 'b' && locked) throw new Error('storage locked'); return null; } });
    await s.observe({ phase: 'ready', account: account('a') }); assert.equal(left, 3);
    if (signOut) s.observe({ phase: 'signed-out', account: null });
    await s.observe({ phase: 'ready', account: account('b') });
    assert.equal(left, 0);
    assert.deepEqual(s.state(), { applied: 'none', accountId: 'b', permission: partly ? null : 'granted', error: 'storage locked' });
    locked = false; await s.observe({ phase: 'ready', account: account('b') });
    assert.equal(left, 3); assert.equal(s.state().error, null); assert.equal(s.state().accountId, 'b');
  }
});

test('a cancellation that fails while switching accounts is tried again before anything is scheduled', async () => {
  const calls = []; let broken = true;
  const phone = { permission: async () => 'granted', replaceSchedule: async () => { calls.push('schedule'); },
    cancelAll: async () => { calls.push('cancel'); if (broken) throw new Error('bridge error'); } };
  const s = sync.createReminderSync(phone, { load: async () => null });
  await s.observe({ phase: 'ready', account: account('a') });
  await s.observe({ phase: 'ready', account: account('b') });
  assert.equal(s.state().error, 'bridge error'); assert.equal(s.state().accountId, 'a'); assert.deepEqual(calls, ['schedule', 'cancel']);
  broken = false; await s.refresh();
  assert.deepEqual(calls, ['schedule', 'cancel', 'cancel', 'schedule']); assert.equal(s.state().accountId, 'b');
});

test('dispose fences in-flight apply work across pending choices.load and port.permission awaits', async () => {
  // (a) dispose() while choices.load() is pending
  {
    const device = memory.createMemoryReminders({ permission: 'granted' });
    let entered, release;
    const started = new Promise(resolve => { entered = resolve; });
    const gate = new Promise(resolve => { release = resolve; });
    const s = sync.createReminderSync(device, {
      load: async () => { entered(); await gate; return { weekdays: [2, 4], hour: 8, minute: 0 }; },
    });
    const pending = s.observe({ phase: 'ready', account: account('a') });
    await started;
    s.dispose();
    release();
    await pending;
    assert.deepEqual(device.scheduled, []);
    assert.deepEqual(device.calls, []);
    assert.equal(s.state().applied, 'unknown');
    assert.equal(s.state().error, null);
  }

  // (b) dispose() while port.permission() is pending (both granted -> replaceSchedule and denied -> cancelAll)
  for (const granted of ['granted', 'denied']) {
    const device = memory.createMemoryReminders({ permission: granted });
    let entered, release;
    const started = new Promise(resolve => { entered = resolve; });
    const gate = new Promise(resolve => { release = resolve; });
    const port = {
      ...device,
      permission: async () => { device.calls.push('permission'); entered(); await gate; return granted; },
    };
    const s = sync.createReminderSync(port);
    const pending = s.observe({ phase: 'ready', account: account('a') });
    await started;
    s.dispose();
    release();
    await pending;
    assert.deepEqual(device.scheduled, []);
    assert.deepEqual(device.calls, ['permission'], `permission=${granted} must not call replaceSchedule or cancelAll after dispose`);
    assert.equal(s.state().applied, 'unknown');
    assert.equal(s.state().error, null);
  }
});
