export type SignInMethod = 'emailPassword' | 'google' | 'apple' | 'facebook' | 'phone';

export function signInMethodLabel(method: SignInMethod, phoneSuffix?: string | null) {
  if (method === 'phone') return phoneSuffix ? `Phone · ending ${phoneSuffix}` : 'Phone';
  return { emailPassword: 'Email and password', google: 'Google', apple: 'Apple', facebook: 'Facebook' }[method] ?? 'Other sign-in method';
}

type SessionAction<Scope extends string> = {
  supported: true;
  method: 'POST';
  path: string;
  scope: Scope;
  authentication: 'currentFormSession';
  requestBody: 'emptyObject' | 'ownSessionToken';
};

export type AccountSettings = {
  accountId: string;
  identity: {
    displayName: string;
    displayNameSource: 'formProfile';
    email: string | null;
    emailVerified: boolean;
    phoneNumber: string | null;
    signInMethods: SignInMethod[];
  };
  capabilities: {
    signOut: SessionAction<'currentFormSession'>;
    revokeSession: SessionAction<'selectedOwnFormSession'>;
    revokeOtherSessions: SessionAction<'otherFormSessions'>;
    revokeAllSessions: SessionAction<'allFormSessions'>;
    accountDeletion:
      | { supported: false; status: 'unavailable'; reason: 'retentionCleanupNotImplemented' | 'passwordRequired' | 'communityHeld' | 'outsideHeld' | 'dataHeld' }
      | { supported: true; status: 'available'; method: 'POST'; path: '/v1/me/deletion-requests';
        confirmPath: '/v1/me/deletion-requests/{requestId}/confirm'; statusPath: '/v1/account-deletion/status';
        reauthentication: 'password' | 'apple' | 'google' | 'facebook' | 'phone'; activeAppleSubscription?: boolean; billingCancellation: 'notIncluded' };
  };
  /** `export` is true only on a server that lets people export their account. */
  stagedAccountLifecycle?: { export?: boolean };
  policies: {
    sessions: {
      providerLogout: 'notClaimed';
      billingCancellation: 'notIncluded';
      deviceDataErasure: 'notIncluded';
    };
    reminders: {
      preferenceField: 'remindersEnabled';
      preferencePath: '/v1/me/preferences';
      effect: 'preferenceOnly';
      osPermission: 'unverified';
      scheduling: 'unverified';
      delivery: 'unverified';
    };
    privacy: {
      status: 'pendingIntegration';
      contractOwner: 'rootBodyContract';
      bodyRetention: 'unavailable';
      accountDataDeletion: 'available' | 'unavailable';
    };
  };
};
