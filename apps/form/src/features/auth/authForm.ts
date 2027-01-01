// Pure rules behind the sign-in, email and phone screens: number parsing, the email form's validity and field messages,
// the password length meter, route directions, the one status a sign-in screen may show, and the model and responsive
// layout for the code cells. No React, native, storage or network import lives here, so a unit test loads it as it is.
// Nothing in this file decides when a request is sent.

/* ---------------- phone number ---------------- */

/** DGR-005: ten U.S. digits become +1…; input starting with + is sent as typed (server requires E.164). */
export function toE164(input: string): string | null {
  const trimmed = input.trim();
  if (trimmed.startsWith('+')) { const digits = trimmed.slice(1).replace(/\D/g, ''); return digits.length >= 8 && digits.length <= 15 ? `+${digits}` : null; }
  const digits = trimmed.replace(/\D/g, '');
  if (digits.length === 10) return `+1${digits}`;
  if (digits.length === 11 && digits.startsWith('1')) return `+${digits}`;
  return null;
}

export function displayNumber(e164: string): string {
  const m = /^\+1(\d{3})(\d{3})(\d{4})$/.exec(e164);
  return m ? `(${m[1]}) ${m[2]}-${m[3]}` : e164;
}

/** Copy the screens read; the strings that were already in AuthFlow stay there. */
export const AUTH_COPY = {
  emailInvalid: 'Enter an email address, like name@example.com.',
  nameMissing: 'Enter your first name.',
  passwordEmpty: 'At least 12 characters. A passphrase works well.',
  passwordShort: 'Use at least 12 characters.',
  passwordCount: (n: number) => `${n} of 12 characters`,
  passwordEnough: '12 or more characters.',
  phoneEcho: (shown: string) => `We’ll text ${shown}.`,
} as const;

/** What the person is about to be texted, once the number is valid. Null while it is not. */
export function phoneEcho(number: string): string | null {
  const e164 = toE164(number);
  return e164 ? AUTH_COPY.phoneEcho(displayNumber(e164)) : null;
}

/** The resend countdown as a clock, e.g. 0:09 or 1:30. */
export function resendClock(seconds: number): string {
  const whole = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

/** What a screen reader hears for the resend countdown instead of the clock digits. */
export function resendCountdownLabel(seconds: number): string {
  const whole = Math.max(0, Math.ceil(seconds));
  const minutes = Math.floor(whole / 60);
  const rest = whole % 60;
  const parts: string[] = [];
  if (minutes) parts.push(`${minutes} ${minutes === 1 ? 'minute' : 'minutes'}`);
  if (rest || !minutes) parts.push(`${rest} ${rest === 1 ? 'second' : 'seconds'}`);
  return `You can send a new code in ${parts.join(' ')}.`;
}

export type PhoneStep = 'number' | 'code' | 'ended';
export type StepDirection = 'forward' | 'back' | 'none';

/** number → code is forward, code → number is back, and the ended screen arrives with a plain fade. */
export function phoneStepDirection(from: PhoneStep, to: PhoneStep): StepDirection {
  if (from === to || to === 'ended') return 'none';
  if (from === 'ended') return 'back';
  return from === 'number' ? 'forward' : 'back';
}

/* ---------------- routes ---------------- */

export type AuthRouteName = 'sign-in' | 'email' | 'phone';

/**
 * Which side a newly shown auth route enters from. Leaving the sign-in entry for email or phone moves forward,
 * returning to it moves back, and staying put (or the first screen) does not move at all.
 */
export function authRouteDirection(from: AuthRouteName, to: AuthRouteName): StepDirection {
  if (from === to) return 'none';
  return to === 'sign-in' ? 'back' : 'forward';
}

/* ---------------- email form ---------------- */

export type EmailMode = 'sign-in' | 'create';
export type EmailField = 'name' | 'email' | 'password';
export type EmailFormError = 'name_missing' | 'email_invalid' | 'password_short';

/** The server's sign-up schema minimum. */
export const PASSWORD_MIN = 12;

/** Mirrors the form's original rule exactly: an '@' in the email, a password of 12 (create) or 1 (sign in), a name (create). */
export function emailFormValid(i: { mode: EmailMode; name: string; email: string; password: string }): boolean {
  const create = i.mode === 'create';
  return i.email.includes('@') && i.password.length >= (create ? PASSWORD_MIN : 1) && (!create || i.name.trim().length > 0);
}

/**
 * Messages for fields the person has moved past. A blank name is flagged once left; an email or password is flagged
 * only when something was typed, so an untouched or empty field never shows an error. Sign-in has no name or length rule.
 */
export function emailFieldErrors(i: {
  mode: EmailMode; name: string; email: string; password: string; touched: ReadonlySet<EmailField>;
}): Partial<Record<EmailField, EmailFormError>> {
  const errors: Partial<Record<EmailField, EmailFormError>> = {};
  const create = i.mode === 'create';
  if (create && i.touched.has('name') && i.name.trim().length === 0) errors.name = 'name_missing';
  if (i.touched.has('email') && i.email.length > 0 && !i.email.includes('@')) errors.email = 'email_invalid';
  if (create && i.touched.has('password') && i.password.length > 0 && i.password.length < PASSWORD_MIN) errors.password = 'password_short';
  return errors;
}

export function emailErrorText(error: EmailFormError): string {
  if (error === 'name_missing') return AUTH_COPY.nameMissing;
  if (error === 'email_invalid') return AUTH_COPY.emailInvalid;
  return AUTH_COPY.passwordShort;
}

/** The live hint under a new password. Null when signing in. */
export function passwordHint(mode: EmailMode, password: string): string | null {
  if (mode !== 'create') return null;
  if (password.length === 0) return AUTH_COPY.passwordEmpty;
  return password.length < PASSWORD_MIN ? AUTH_COPY.passwordCount(password.length) : AUTH_COPY.passwordEnough;
}

/** Segments in the new-password length meter; each stands for an equal share of PASSWORD_MIN. */
export const PASSWORD_METER_SEGMENTS = 4;

/**
 * The length meter under a new password: how many segments are lit and whether the minimum is met. It measures
 * length toward the server's minimum only; it never claims a password is strong. Null when signing in.
 */
export function passwordMeter(mode: EmailMode, password: string): { lit: number; met: boolean } | null {
  if (mode !== 'create') return null;
  const share = PASSWORD_MIN / PASSWORD_METER_SEGMENTS;
  return { lit: Math.min(PASSWORD_METER_SEGMENTS, Math.floor(password.length / share)), met: password.length >= PASSWORD_MIN };
}

/* ---------------- the one status on the sign-in screen ---------------- */

/** 'loading': the capabilities request has not answered yet. 'failed': it did, and it failed. */
export type CapabilitiesState = 'loading' | 'failed' | 'loaded';

export type SignInStatus = {
  kind: 'capabilities' | 'identity' | 'notice' | 'pending';
  tone: 'error' | 'info';
  text: string;
  retry: boolean;
} | null;

/**
 * Exactly one status, or none. A failed capabilities load outranks everything and offers Try again. While they are
 * still loading nothing is said about providers, so "providers pending" is only ever shown once they have loaded.
 */
export function signInStatus(i: {
  capabilities: CapabilitiesState; providersPending: boolean; identityError: string | null;
  shellNotice: string | null; noticeDismissed: boolean; networkCopy: string; pendingCopy: string;
}): SignInStatus {
  if (i.capabilities === 'failed') return { kind: 'capabilities', tone: 'error', text: i.networkCopy, retry: true };
  if (i.identityError) return { kind: 'identity', tone: 'error', text: i.identityError, retry: false };
  if (i.shellNotice && !i.noticeDismissed) return { kind: 'notice', tone: 'info', text: i.shellNotice, retry: false };
  if (i.capabilities === 'loaded' && i.providersPending) return { kind: 'pending', tone: 'info', text: i.pendingCopy, retry: false };
  return null;
}

/* ---------------- code cells ---------------- */

export type CodeCell = { char: string | null; state: 'filled' | 'next' | 'empty' };

/**
 * Six cells, growing to the number of digits typed (up to ten, the longest code the field accepts). Only a focused,
 * unfilled field marks its next cell. `a11yValue` is what a screen reader hears for the field.
 */
export function codeCellModel(code: string, focused: boolean, base = 6, max = 10): { cells: CodeCell[]; a11yValue: string } {
  const digits = code.slice(0, max);
  const count = Math.max(base, Math.min(digits.length, max));
  const cells: CodeCell[] = Array.from({ length: count }, (_, index) => {
    const char = index < digits.length ? digits[index] : null;
    return { char, state: char !== null ? 'filled' : focused && index === digits.length ? 'next' : 'empty' };
  });
  return { cells, a11yValue: `${digits.length} of ${count} digits entered` };
}

/* ---------------- code cell layout ---------------- */

/**
 * The widest a tabular digit of the code face is, as a fraction of its font size. Tabular figures sit near 0.6 em;
 * the margin keeps a heavier variant face inside its cell.
 */
export const CODE_DIGIT_ADVANCE = 0.7;

/** Standard sizes the cells start from, in points. The caller supplies them from tokens. */
export type CodeCellSizing = {
  /** The digit face's size and line height at standard text. */
  fontSize: number;
  lineHeight: number;
  /** Cell width and height at standard text (the height is the field height). */
  cell: number;
  height: number;
  /** The narrowest a cell may become at any width. */
  floor: number;
  /** Room kept beside and above/below a digit, inside the cell border. */
  insetX: number;
  insetY: number;
  /** The gap between cells, and the tighter gap tried before the cells wrap. */
  gap: number;
  tightGap: number;
};

export type CodeCellMetrics = { minCell: number; preferredCell: number; height: number; gap: number; tightGap: number };

/**
 * Cell sizes at a text scale. A cell is never narrower than its digit plus inset (`minCell`) nor shorter than the
 * digit's line plus inset, so a digit cannot clip at any scale the cells are drawn at.
 */
export function codeCellMetrics(scale: number, z: CodeCellSizing): CodeCellMetrics {
  const digit = Math.ceil(z.fontSize * scale * CODE_DIGIT_ADVANCE);
  const minCell = Math.max(z.floor, digit + 2 * z.insetX);
  return {
    minCell,
    preferredCell: Math.max(z.cell, minCell),
    height: Math.max(z.height, Math.ceil(z.lineHeight * scale) + 2 * z.insetY),
    gap: z.gap,
    tightGap: z.tightGap,
  };
}

export type CodeCellLayout = {
  /** Cell width and the gap between cells in a row. */
  cell: number;
  gap: number;
  /** Cells in a full row, how many rows there are, and the width of a full row. */
  perRow: number;
  rows: number;
  width: number;
};

/**
 * Lays `count` cells into `available` points. One row at the standard gap, then at the tighter gap; when neither
 * keeps every cell at its minimum the cells wrap into the fewest rows that do, filled evenly (7 → 4 + 3,
 * 10 → 5 + 5). A full row is never wider than `available`, so the cells never overflow their container.
 */
export function codeCellLayout(count: number, available: number, m: CodeCellMetrics): CodeCellLayout {
  const n = Math.max(1, Math.floor(count));
  const space = Math.max(0, Math.floor(available));
  const preferred = Math.max(m.preferredCell, m.minCell);
  const layout = (perRow: number, gap: number, cell: number): CodeCellLayout => ({
    cell, gap, perRow, rows: Math.ceil(n / perRow), width: perRow * cell + (perRow - 1) * gap,
  });
  for (let rows = 1; rows <= n; rows++) {
    const perRow = Math.ceil(n / rows);
    for (const gap of [m.gap, m.tightGap]) {
      const room = Math.floor((space - (perRow - 1) * gap) / perRow);
      if (room >= m.minCell) return layout(perRow, gap, Math.min(preferred, room));
    }
  }
  // Narrower than a single minimum cell: one column, as wide as there is room for.
  return layout(1, m.tightGap, Math.min(preferred, space));
}
