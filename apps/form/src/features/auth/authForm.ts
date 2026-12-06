// Pure rules behind the sign-in, email and phone screens: number parsing, the email form's validity and field messages,
// the one status a sign-in screen may show, and the model for the six code cells. No React, native, storage or network
// import lives here, so a unit test loads it as it is. Nothing in this file decides when a request is sent.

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

export type PhoneStep = 'number' | 'code' | 'ended';
export type StepDirection = 'forward' | 'back' | 'none';

/** number → code is forward, code → number is back, and the ended screen arrives with a plain fade. */
export function phoneStepDirection(from: PhoneStep, to: PhoneStep): StepDirection {
  if (from === to || to === 'ended') return 'none';
  if (from === 'ended') return 'back';
  return from === 'number' ? 'forward' : 'back';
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
