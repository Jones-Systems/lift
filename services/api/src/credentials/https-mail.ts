import { z } from 'zod';
import { writeLine } from '../safe-output.js';
import type { CredentialMailInput, CredentialMailPort } from './mail.js';

export const credentialMailConfiguration = z.object({
  provider: z.enum(['postmark', 'resend']).default('postmark'),
  apiKey: z.string().regex(/^[\x21-\x7e]{8,512}$/), from: z.email().max(254),
}).strict();
export type CredentialMailConfiguration = z.input<typeof credentialMailConfiguration>;

type Message = { from: string; to: string; subject: string; text: string };
/** Everything provider-specific lives here. Both accept a single plain-text message, so nothing can carry a tracking pixel. */
const providers = {
  postmark: { url: 'https://api.postmarkapp.com/email',
    headers: (key: string): Record<string, string> => ({ 'X-Postmark-Server-Token': key }),
    body: (m: Message) => ({ From: m.from, To: m.to, Subject: m.subject, TextBody: m.text,
      MessageStream: 'outbound', TrackOpens: false, TrackLinks: 'None' }) },
  resend: { url: 'https://api.resend.com/emails',
    headers: (key: string): Record<string, string> => ({ Authorization: `Bearer ${key}` }),
    body: (m: Message) => ({ from: m.from, to: [m.to], subject: m.subject, text: m.text }) },
};

const copy: Record<CredentialMailInput['type'], { subject: string; action: string; ignore: string }> = {
  'sign-up': { subject: 'Continue with Form', action: 'create a Form account',
    ignore: 'Already have an account? Sign in the way you did before or choose Forgot password. If you didn’t request this, ignore this email.' },
  'forget-password': { subject: 'Your Form password reset code', action: 'reset your Form password',
    ignore: 'If you didn’t ask for this, ignore this email. Your password stays the same.' },
  'change-email': { subject: 'Confirm your new Form email', action: 'confirm this email for your Form account',
    ignore: 'If you didn’t ask for this, ignore this email. Nothing will change.' },
};

/**
 * One attempt per code: a retry could deliver a code that a newer request already replaced.
 * Failures report only the provider and a status, because provider error bodies can repeat the address.
 */
export function createCredentialMail(input: CredentialMailConfiguration, options: {
  fetcher?: typeof fetch; timeoutMs?: number; report?: (line: string) => void;
} = {}): CredentialMailPort & { dispatch(input: CredentialMailInput): Promise<void>; emailChanged(previousEmail: string): Promise<void> } {
  const config = credentialMailConfiguration.parse(input), provider = providers[config.provider];
  const { fetcher = fetch, timeoutMs = 10_000, report = writeLine } = options;
  const send = async (to: string, subject: string, text: string): Promise<void> => {
    let failure: string;
    try {
      const response = await fetcher(provider.url, {
        method: 'POST', redirect: 'error', signal: AbortSignal.timeout(timeoutMs),
        headers: { ...provider.headers(config.apiKey), 'Content-Type': 'application/json', Accept: 'application/json', 'User-Agent': 'form-api' },
        body: JSON.stringify(provider.body({ from: `Form <${config.from}>`, to, subject, text })),
      });
      await response.body?.cancel();
      if (response.ok) return;
      failure = `status ${response.status}`;
    } catch (error) { failure = error instanceof DOMException && error.name === 'TimeoutError' ? 'timeout' : 'network error'; }
    report(`Form credential mail not accepted: ${config.provider} ${failure}`);
  };
  return Object.freeze({ status: () => 'configured_unverified' as const, dispatch(message: CredentialMailInput) {
    const { subject, action, ignore } = copy[message.type];
    return send(message.email, subject, `Use this code to ${action}:\n\n${message.otp}\n\nIt works for up to 10 minutes. ${ignore}\n`);
  }, emailChanged: (previousEmail: string) => send(previousEmail, 'Your Form email was changed',
    'The email for your Form account was changed, so this address no longer signs in to Form.\n\nIf you made this change, you’re all set. '
    + 'If you didn’t, someone else may have used your account. Contact Form support.\n') });
}
