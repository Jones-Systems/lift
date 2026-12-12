const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const ts = require('typescript');

// Compile the pure auth rules in memory (no scratch files). authForm.ts has no runtime import, so any import fails the
// load. This tests the rules with synthetic values only; it does not test rendering, timing or native behaviour.
function load(file) {
  const compiled = ts.transpileModule(readFileSync(join(__dirname, '..', file), 'utf8'), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
  }).outputText;
  const mod = { exports: {} };
  new Function('require', 'module', 'exports', compiled)((name) => {
    throw new Error(`unexpected runtime import ${name} from ${file}`);
  }, mod, mod.exports);
  return mod.exports;
}

const {
  AUTH_COPY, CODE_DIGIT_ADVANCE, PASSWORD_METER_SEGMENTS, PASSWORD_MIN, authRouteDirection, codeCellLayout, codeCellMetrics,
  codeCellModel, displayNumber, emailErrorText, emailFieldErrors, emailFormValid, passwordHint, passwordMeter, phoneEcho,
  phoneStepDirection, resendClock, resendCountdownLabel, signInStatus, toE164,
} = load('authForm.ts');

const touched = (...fields) => new Set(fields);

/* ---------------- phone number (moved out of AuthFlow unchanged) ---------------- */

test('toE164 gives the same answers it gave inside AuthFlow', () => {
  const cases = [
    ['2025550101', '+12025550101'],
    ['(202) 555-0101', '+12025550101'],
    ['202-555-0101', '+12025550101'],
    ['  202 555 0101  ', '+12025550101'],
    ['12025550101', '+12025550101'],
    ['1 (202) 555-0101', '+12025550101'],
    ['+12025550101', '+12025550101'],
    ['+44 20 7946 0958', '+442079460958'],
    ['+1234567', null],
    ['+1234567890123456', null],
    ['202555010', null],
    ['22025550101', null],
    ['', null],
    ['abc', null],
  ];
  for (const [input, expected] of cases) assert.equal(toE164(input), expected, JSON.stringify(input));
});

test('displayNumber formats a US number and leaves anything else as it is', () => {
  assert.equal(displayNumber('+12025550101'), '(202) 555-0101');
  assert.equal(displayNumber('+442079460958'), '+442079460958');
  assert.equal(displayNumber(''), '');
});

test('phoneEcho names the number being texted only once the number is valid', () => {
  assert.equal(phoneEcho('2025550101'), 'We’ll text (202) 555-0101.');
  assert.equal(phoneEcho('(202) 555-0101'), 'We’ll text (202) 555-0101.');
  assert.equal(phoneEcho('+442079460958'), 'We’ll text +442079460958.');
  assert.equal(phoneEcho('20255501'), null);
  assert.equal(phoneEcho(''), null);
  assert.equal(AUTH_COPY.phoneEcho('(202) 555-0101'), 'We’ll text (202) 555-0101.');
});

test('phone steps move forward into the code, back out of it, and the ended screen only fades', () => {
  assert.equal(phoneStepDirection('number', 'code'), 'forward');
  assert.equal(phoneStepDirection('code', 'number'), 'back');
  assert.equal(phoneStepDirection('code', 'ended'), 'none');
  assert.equal(phoneStepDirection('number', 'ended'), 'none');
  assert.equal(phoneStepDirection('ended', 'number'), 'back');
  assert.equal(phoneStepDirection('ended', 'code'), 'back');
  for (const step of ['number', 'code', 'ended']) assert.equal(phoneStepDirection(step, step), 'none');
});

/* ---------------- email form ---------------- */

test('emailFormValid is the form\'s original rule: an @, a password of 12 (create) or 1 (sign in), a name when creating', () => {
  const sign = (email, password) => emailFormValid({ mode: 'sign-in', name: '', email, password });
  const create = (name, email, password) => emailFormValid({ mode: 'create', name, email, password });
  assert.equal(sign('a@b', 'x'), true);
  assert.equal(sign('ab', 'x'), false);
  assert.equal(sign('a@b', ''), false);
  assert.equal(create('Rowan', 'a@b', 'x'.repeat(PASSWORD_MIN)), true);
  assert.equal(create('Rowan', 'a@b', 'x'.repeat(PASSWORD_MIN - 1)), false);
  assert.equal(create('   ', 'a@b', 'x'.repeat(PASSWORD_MIN)), false);
  assert.equal(create('', 'a@b', 'x'.repeat(PASSWORD_MIN)), false);
  assert.equal(create('Rowan', 'ab', 'x'.repeat(PASSWORD_MIN)), false);
  assert.equal(PASSWORD_MIN, 12);
});

test('field errors appear only for fields the person has moved past, and never for a field still empty', () => {
  const create = { mode: 'create', name: '', email: '', password: '' };
  assert.deepEqual(emailFieldErrors({ ...create, touched: touched() }), {});
  assert.deepEqual(emailFieldErrors({ ...create, touched: touched('name') }), { name: 'name_missing' });
  assert.deepEqual(emailFieldErrors({ ...create, name: ' ', touched: touched('name') }), { name: 'name_missing' });
  assert.deepEqual(emailFieldErrors({ ...create, name: 'Rowan', touched: touched('name') }), {});
  // An empty email or password is not an error yet, however far the person has moved on.
  assert.deepEqual(emailFieldErrors({ ...create, name: 'Rowan', touched: touched('name', 'email', 'password') }), {});
  assert.deepEqual(emailFieldErrors({ ...create, name: 'Rowan', email: 'rowan', touched: touched('email') }), { email: 'email_invalid' });
  assert.deepEqual(emailFieldErrors({ ...create, name: 'Rowan', email: 'rowan', touched: touched() }), {});
  assert.deepEqual(emailFieldErrors({ ...create, name: 'Rowan', email: 'rowan@x', touched: touched('email') }), {});
  assert.deepEqual(emailFieldErrors({ ...create, name: 'Rowan', password: 'short', touched: touched('password') }), { password: 'password_short' });
  assert.deepEqual(emailFieldErrors({ ...create, name: 'Rowan', password: 'x'.repeat(12), touched: touched('password') }), {});
});

test('signing in has no name or length rule to flag, only a malformed email', () => {
  const signIn = { mode: 'sign-in', name: '', email: '', password: 'x' };
  assert.deepEqual(emailFieldErrors({ ...signIn, touched: touched('name', 'email', 'password') }), {});
  assert.deepEqual(emailFieldErrors({ ...signIn, email: 'nope', touched: touched('email') }), { email: 'email_invalid' });
});

test('every email error has its own plain sentence', () => {
  assert.equal(emailErrorText('name_missing'), 'Enter your first name.');
  assert.equal(emailErrorText('email_invalid'), 'Enter an email address, like name@example.com.');
  assert.equal(emailErrorText('password_short'), 'Use at least 12 characters.');
});

test('the password hint counts up to 12 when creating and is absent when signing in', () => {
  assert.equal(passwordHint('sign-in', 'abc'), null);
  assert.equal(passwordHint('create', ''), 'At least 12 characters. A passphrase works well.');
  assert.equal(passwordHint('create', 'abcde'), '5 of 12 characters');
  assert.equal(passwordHint('create', 'x'.repeat(11)), '11 of 12 characters');
  assert.equal(passwordHint('create', 'x'.repeat(12)), '12 or more characters.');
  assert.equal(passwordHint('create', 'x'.repeat(40)), '12 or more characters.');
});

/* ---------------- the one status on the sign-in screen ---------------- */

const NETWORK = 'network copy';
const PENDING = 'pending copy';
const status = (over) => signInStatus({
  capabilities: 'loaded', providersPending: false, identityError: null, shellNotice: null, noticeDismissed: false,
  networkCopy: NETWORK, pendingCopy: PENDING, ...over,
});

test('with nothing to report the sign-in screen shows no status', () => {
  assert.equal(status({}), null);
});

test('while capabilities are loading nothing is said about providers, even if none are available yet', () => {
  assert.equal(status({ capabilities: 'loading', providersPending: true }), null);
  assert.equal(status({ capabilities: 'loading' }), null);
});

test('a failed capabilities load says so once and offers Try again', () => {
  assert.deepEqual(status({ capabilities: 'failed' }), { kind: 'capabilities', tone: 'error', text: NETWORK, retry: true });
});

test('providers pending is shown only after capabilities have loaded', () => {
  assert.deepEqual(status({ providersPending: true }), { kind: 'pending', tone: 'info', text: PENDING, retry: false });
});

test('precedence is capabilities failure, then identity error, then the notice, then providers pending', () => {
  const all = { providersPending: true, identityError: 'identity', shellNotice: 'notice' };
  assert.equal(status({ ...all, capabilities: 'failed' }).kind, 'capabilities');
  assert.equal(status({ ...all }).kind, 'identity');
  assert.equal(status({ ...all, identityError: null }).kind, 'notice');
  assert.equal(status({ ...all, identityError: null, noticeDismissed: true }).kind, 'pending');
  assert.equal(status({ ...all, identityError: null, noticeDismissed: true, providersPending: false }), null);
  assert.deepEqual(status({ shellNotice: 'signed out' }), { kind: 'notice', tone: 'info', text: 'signed out', retry: false });
  assert.deepEqual(status({ identityError: 'cancelled' }), { kind: 'identity', tone: 'error', text: 'cancelled', retry: false });
});

test('a dismissed notice stays hidden but does not hide an identity error', () => {
  assert.equal(status({ shellNotice: 'signed out', noticeDismissed: true }), null);
  assert.equal(status({ shellNotice: 'signed out', noticeDismissed: true, identityError: 'e' }).kind, 'identity');
});

/* ---------------- code cells ---------------- */

const chars = (model) => model.cells.map((cell) => cell.char);
const states = (model) => model.cells.map((cell) => cell.state);

test('six cells for an empty or short code, with the next cell marked only while the field is focused', () => {
  const empty = codeCellModel('', false);
  assert.equal(empty.cells.length, 6);
  assert.deepEqual(states(empty), ['empty', 'empty', 'empty', 'empty', 'empty', 'empty']);
  assert.equal(empty.a11yValue, '0 of 6 digits entered');

  const three = codeCellModel('123', true);
  assert.deepEqual(chars(three), ['1', '2', '3', null, null, null]);
  assert.deepEqual(states(three), ['filled', 'filled', 'filled', 'next', 'empty', 'empty']);
  assert.equal(three.a11yValue, '3 of 6 digits entered');

  assert.deepEqual(states(codeCellModel('123', false)), ['filled', 'filled', 'filled', 'empty', 'empty', 'empty']);
});

test('a full six-digit code leaves no next cell', () => {
  const six = codeCellModel('123456', true);
  assert.deepEqual(chars(six), ['1', '2', '3', '4', '5', '6']);
  assert.deepEqual(states(six), Array(6).fill('filled'));
  assert.equal(six.a11yValue, '6 of 6 digits entered');
});

test('a longer code grows the row up to ten cells and no further', () => {
  const seven = codeCellModel('1234567', true);
  assert.equal(seven.cells.length, 7);
  assert.deepEqual(states(seven), [...Array(7).fill('filled')]);
  assert.equal(seven.a11yValue, '7 of 7 digits entered');

  const ten = codeCellModel('1234567890', true);
  assert.equal(ten.cells.length, 10);
  assert.equal(ten.a11yValue, '10 of 10 digits entered');

  const over = codeCellModel('12345678901234', true);
  assert.equal(over.cells.length, 10);
  assert.deepEqual(chars(over), '1234567890'.split(''));
  assert.equal(over.a11yValue, '10 of 10 digits entered');
});

/* ---------------- code cell layout (FPL-05) ---------------- */

// Synthetic sizes shaped like the Open Mat tokens the component passes: a 32/38 digit face, 48 × 56 cells, a 32 floor,
// 6 pt beside and 8 pt above/below a digit, and an 8 pt gap that tightens to 4.
const SIZING = { fontSize: 32, lineHeight: 38, cell: 48, height: 56, floor: 32, insetX: 6, insetY: 8, gap: 8, tightGap: 4 };
// iPhone content widths with a 24 pt gutter (SE/mini 375, 6.1" 390, 6.3" 402, Max 440) plus a 20-pt-gutter variant
// and the narrowest supported width (320).
const WIDTHS = [272, 327, 342, 354, 362, 392];
const SCALES = [0.82, 1, 1.12, 1.35, 1.65, 1.94];

test('cells never overflow and digits never clip, for 6 to 10 digits at every iPhone width and text size below Large', () => {
  for (const scale of SCALES) {
    const m = codeCellMetrics(scale, SIZING);
    assert.ok(m.height >= Math.ceil(SIZING.lineHeight * scale), `height holds the digit line at ${scale}`);
    for (const width of WIDTHS) {
      for (let count = 6; count <= 10; count++) {
        const layout = codeCellLayout(count, width, m);
        const at = `${count} digits in ${width} pt at ${scale}`;
        assert.ok(layout.width <= width, `row fits: ${at} (${layout.width})`);
        assert.ok(layout.cell >= m.minCell, `cell holds its digit: ${at} (${layout.cell} < ${m.minCell})`);
        assert.ok(layout.cell >= Math.ceil(SIZING.fontSize * scale * CODE_DIGIT_ADVANCE), `digit fits: ${at}`);
        assert.ok(layout.cell <= m.preferredCell, `cell never grows past the standard size: ${at}`);
        assert.ok(layout.perRow * layout.rows >= count, `every cell is placed: ${at}`);
        assert.equal(layout.rows, Math.ceil(count / layout.perRow));
      }
    }
  }
});

test('six digits keep one row of standard cells at standard text, shrinking only on the narrowest phones', () => {
  const m = codeCellMetrics(1, SIZING);
  assert.deepEqual(codeCellLayout(6, 354, m), { cell: 48, gap: 8, perRow: 6, rows: 1, width: 328 });
  // The 328 pt row used to overflow a 327 pt (375 pt phone) content width; now it shrinks by a point instead.
  assert.deepEqual(codeCellLayout(6, 327, m), { cell: 47, gap: 8, perRow: 6, rows: 1, width: 322 });
  assert.equal(codeCellLayout(6, 272, m).rows, 1);
});

test('seven digits fit one row at standard text instead of needing 384 pt', () => {
  const m = codeCellMetrics(1, SIZING);
  const seven = codeCellLayout(7, 354, m);
  assert.equal(seven.rows, 1);
  assert.ok(seven.width <= 354);
  assert.equal(codeCellLayout(7, 327, m).rows, 1);
});

test('ten digits wrap into two even rows of five instead of needing 552 pt, and keep one row where it fits', () => {
  const m = codeCellMetrics(1, SIZING);
  for (const width of [327, 354]) {
    const ten = codeCellLayout(10, width, m);
    assert.deepEqual([ten.perRow, ten.rows], [5, 2], `${width}`);
    assert.equal(ten.cell, 48);
    assert.ok(ten.width <= width);
  }
  // A Max-width phone holds ten minimum cells at the tight gap in a single row.
  assert.deepEqual(codeCellLayout(10, 392, m), { cell: 35, gap: 4, perRow: 10, rows: 1, width: 386 });
});

test('at AX2 text the cells grow taller and wrap evenly rather than clip', () => {
  const m = codeCellMetrics(1.94, SIZING);
  assert.ok(m.height >= Math.ceil(38 * 1.94) + 2 * 8);
  assert.ok(m.minCell >= Math.ceil(32 * 1.94 * CODE_DIGIT_ADVANCE));
  const six = codeCellLayout(6, 327, m);
  assert.deepEqual([six.perRow, six.rows], [3, 2]);
  const seven = codeCellLayout(7, 327, m);
  assert.deepEqual([seven.perRow, seven.rows], [4, 2]);
  const ten = codeCellLayout(10, 327, m);
  assert.deepEqual([ten.perRow, ten.rows], [5, 2]);
  for (const layout of [six, seven, ten]) assert.ok(layout.width <= 327);
});

test('a container narrower than one minimum cell still lays out one column within it', () => {
  const m = codeCellMetrics(1, SIZING);
  const tiny = codeCellLayout(6, 20, m);
  assert.deepEqual([tiny.perRow, tiny.rows, tiny.cell], [1, 6, 20]);
  assert.equal(codeCellLayout(6, 0, m).width, 0);
});

/* ---------------- routes, password meter and resend countdown (FPL-05) ---------------- */

test('a route away from the entry enters forward, the way back enters back, and staying put does not move', () => {
  assert.equal(authRouteDirection('sign-in', 'email'), 'forward');
  assert.equal(authRouteDirection('sign-in', 'phone'), 'forward');
  assert.equal(authRouteDirection('email', 'sign-in'), 'back');
  assert.equal(authRouteDirection('phone', 'sign-in'), 'back');
  for (const route of ['sign-in', 'email', 'phone']) assert.equal(authRouteDirection(route, route), 'none');
});

test('the password meter lights one segment per quarter of the minimum and never claims strength', () => {
  assert.equal(passwordMeter('sign-in', 'anything'), null);
  assert.equal(PASSWORD_METER_SEGMENTS, 4);
  assert.deepEqual(passwordMeter('create', ''), { lit: 0, met: false });
  assert.deepEqual(passwordMeter('create', 'ab'), { lit: 0, met: false });
  assert.deepEqual(passwordMeter('create', 'abc'), { lit: 1, met: false });
  assert.deepEqual(passwordMeter('create', 'x'.repeat(11)), { lit: 3, met: false });
  assert.deepEqual(passwordMeter('create', 'x'.repeat(PASSWORD_MIN)), { lit: 4, met: true });
  assert.deepEqual(passwordMeter('create', 'x'.repeat(40)), { lit: 4, met: true });
});

test('the resend countdown reads as a clock on screen and in words to a screen reader', () => {
  assert.equal(resendClock(30), '0:30');
  assert.equal(resendClock(9), '0:09');
  assert.equal(resendClock(90), '1:30');
  assert.equal(resendClock(-3), '0:00');
  assert.equal(resendCountdownLabel(30), 'You can send a new code in 30 seconds.');
  assert.equal(resendCountdownLabel(1), 'You can send a new code in 1 second.');
  assert.equal(resendCountdownLabel(60), 'You can send a new code in 1 minute.');
  assert.equal(resendCountdownLabel(125), 'You can send a new code in 2 minutes 5 seconds.');
  assert.equal(resendCountdownLabel(0), 'You can send a new code in 0 seconds.');
});
