import { signupGuard } from './credentials/signup.js';
import { createFacebookAuth, tokenPolicy } from './credentials/facebook.js';
import { assertPrincipalActive } from './lifecycle/guards.js';
import { authDatabase } from './auth-database.js';
import { betterAuth, type BetterAuthOptions, type Auth } from 'better-auth';
import { emailOTP } from 'better-auth/plugins/email-otp';
import { bindCredentialMail, codeAttempts, codeLifetimeSeconds, codeStorage, type CredentialMailPort } from './credentials/mail.js';
import { createGoogleAuth } from './credentials/google.js';
import { bearer } from 'better-auth/plugins/bearer';
import type { Registration } from './schemas.js';
import type { Sqlite } from './storage.js';
import { createPhoneAuth, isPhoneEmail, type PhoneConfiguration } from './phone/index.js';

type Providers = NonNullable<BetterAuthOptions['socialProviders']>;
export type SocialProviders = Pick<Providers, 'google' | 'apple'> & {
  facebook?: Providers['facebook'] & { limitedLogin?: boolean | undefined };
};
export function canRegisterEmail(registration: Registration, email: string): boolean {
  return !isPhoneEmail(email) && (registration.mode === 'open' ||
    (registration.mode === 'allowlist' && registration.emails.some(allowed => allowed.toLowerCase() === email.toLowerCase())));
}

export function createAuth(db: Sqlite, config: {
  baseURL: string; secret: string; trustedOrigins: string[]; registration: Registration; socialProviders?: SocialProviders; phone?: PhoneConfiguration; credentialMail?: CredentialMailPort;
}): Auth<BetterAuthOptions> {
  const phoneAuth = createPhoneAuth(db, config.phone, config.secret);
  const credentialMail = bindCredentialMail(db, config.credentialMail);
  const eligible = (email: string) => canRegisterEmail(config.registration, email);
  const google = config.socialProviders?.google ? createGoogleAuth(eligible) : undefined;
  const facebook = config.socialProviders?.facebook ? createFacebookAuth(eligible) : undefined;
  const options: BetterAuthOptions = {
    appName: 'Form', baseURL: config.baseURL, basePath: '/api/auth', secret: config.secret, database: authDatabase(db),
    trustedOrigins: config.socialProviders?.apple ? [...config.trustedOrigins, 'https://appleid.apple.com'] : config.trustedOrigins,
    hooks: { before: signupGuard(db, config.secret, credentialMail, eligible) },
    emailAndPassword: {
      enabled: true, disableSignUp: config.registration.mode === 'closed',
      revokeSessionsOnPasswordReset: true, minPasswordLength: 12, maxPasswordLength: 128, autoSignIn: true,
    },
    user: { changeEmail: { enabled: false }, validateUserInfo(data, context) {
      if (data.source.oauth?.providerId === 'apple' && data.source.action === 'create-user' &&
        (!data.user.email || !eligible(data.user.email))) return { error: 'registration_unavailable' };
      if (data.source.oauth?.providerId === 'facebook') return facebook?.validateUserInfo(data, context);
      return google?.validateUserInfo(data, context);
    } },
    account: { accountLinking: { enabled: false, disableImplicitLinking: true } },
    session: { expiresIn: 60 * 60 * 24 * 7, updateAge: 60 * 60 * 24, cookieCache: { enabled: false } },
    socialProviders: config.socialProviders ?? {},
    plugins: [bearer({ requireSignature: true }), phoneAuth.plugin, ...(google ? [google.plugin] : []),
      ...(facebook ? [facebook.plugin] : []),
      // A resend repeats the live code and keeps its used attempts, so mail that is limited, refused or late cannot
      // cancel a code already received. That needs a recoverable code: encrypted, not hashed.
      emailOTP({ otpLength: 8, expiresIn: codeLifetimeSeconds, allowedAttempts: codeAttempts, storeOTP: codeStorage(config.secret), resendStrategy: 'reuse', disableSignUp: true,
        changeEmail: { enabled: true, verifyCurrentEmail: false },
        sendVerificationOTP: async input => { if (input.type === 'forget-password' || input.type === 'change-email') credentialMail.dispatch({ ...input, type: input.type }); },
      })],
    advanced: { ipAddress: { ipAddressHeaders: ['x-form-peer-ip'] }, database: { generateId: 'uuid' } },
    rateLimit: { enabled: true, storage: 'database', window: 60, max: 100,
      customRules: { '/email-otp/request-password-reset': { window: 900, max: 3 }, '/email-otp/reset-password': { window: 900, max: 10 },
        '/email-otp/request-email-change': { window: 900, max: 3 }, '/email-otp/change-email': { window: 900, max: 10 }, '/change-password': { window: 900, max: 5 }, '/sign-in/email': { window: 60, max: 10 }, '/sign-up/email': { window: 60, max: 10 } } },
    databaseHooks: {
      session: {
        create: {
          before: async (session, context) => {
            google?.assertSession(context);
            facebook?.assertSession(context);
            assertPrincipalActive(db, session.userId);
          },
          after: async (session, context) => {
            try {
              assertPrincipalActive(db, session.userId);
              google?.assertSession(context, session.id);
              facebook?.assertSession(context, session.id);
            } catch (error) { db.prepare('DELETE FROM session WHERE id=?').run(session.id); throw error; }
          },
        },
        update: { before: async (session, context) => {
          const userId = session.userId ?? context?.context.session?.user.id;
          if (typeof userId === 'string') assertPrincipalActive(db, userId);
        } },
      },
      account: {
        create: { before: async account => {
          assertPrincipalActive(db, account.userId);
          return tokenPolicy(account.providerId);
        } },
        update: { before: async (account, context) => {
          const userId = account.userId ?? context?.context.session?.user.id;
          if (typeof userId === 'string') assertPrincipalActive(db, userId);
          // Returning OAuth sign-ins update only token fields, without a providerId.
          return tokenPolicy(context?.path === '/callback/:id' ? context.params?.id : account.providerId);
        } } },
      user: { update: { before: async (user, context) => {
        const userId = user.id ?? context?.context.session?.user.id;
        if (typeof userId === 'string') assertPrincipalActive(db, userId);
      } }, create: { before: async (user, context) => phoneAuth.canCreateUser(user, context) ||
        (eligible(user.email) && (user as Record<string, unknown>).phoneNumber == null &&
          (user as Record<string, unknown>).phoneNumberVerified !== true) } },
    },
    telemetry: { enabled: false },
  };
  return betterAuth(options);
}
