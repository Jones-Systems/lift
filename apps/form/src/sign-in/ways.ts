// What the set asks of the app around it. The real Google, Apple and Facebook connections come later and fit in here.
export type Provider = 'google' | 'apple' | 'facebook';
export type Way = Provider | 'email';
/** What a sign-in gives back. A company may supply a first name; people confirm it and can change it. */
export type SignedIn = { by: Way; name?: string; email?: string };
/** Throw this when someone closes the company's window. Nothing went wrong, so nothing is said in red. */
export class Canceled extends Error { constructor() { super('canceled'); this.name = 'Canceled'; } }
/** Throw this when the email and password don't match. */
export class WrongPassword extends Error { constructor() { super('wrong password'); this.name = 'WrongPassword'; } }
export type Ways = {
  /** Nothing here really signs in, and the set says so. */ sample?: boolean;
  connect: (by: Provider, stop: AbortSignal) => Promise<SignedIn>;
  enter: (email: string, password: string) => Promise<SignedIn>;
  create: (email: string, password: string) => Promise<SignedIn>;
  /** Sends a link for choosing a new password. Never says whether the email has an account. */ forgot: (email: string) => Promise<void>;
};
const soon = (stop?: AbortSignal) => new Promise<void>((done, fail) => { const timer = setTimeout(done, 900); stop?.addEventListener('abort', () => { clearTimeout(timer); fail(new Canceled()); }); });
/** For previews: waits a moment, then hands back a made-up person. Sends nothing anywhere. */
export const previewWays: Ways = {
  sample: true,
  connect: async (by, stop) => { await soon(stop); return { by, name: 'Alex' }; },
  enter: async (email) => { await soon(); return { by: 'email', email }; }, create: async (email) => { await soon(); return { by: 'email', email }; }, forgot: () => soon(),
};
