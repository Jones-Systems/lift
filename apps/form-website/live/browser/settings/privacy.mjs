import { createExport, deleteAccount } from '../account-actions.mjs';
import { maySignOut, notifyTabs } from '../session.mjs';

const password = `<label>Current password<input type="password" name="password" autocomplete="current-password" required></label>`;
const button = (name, text) => `<button class="btn btn--quiet btn--compact" name="${name}">${text}</button>`;

export function security(settings) {
  const { capabilities, identity, stagedAccountLifecycle: lifecycle } = settings;
  const canVerify = lifecycle?.passwordActionReauthentication && identity.signInMethods.includes('emailPassword');
  const canDelete = canVerify && lifecycle.wholeAccountDeletionComplete && capabilities.accountDeletion?.supported;
  return `<section id="security"><h2 class="t-card">Security</h2>
    ${capabilities.changePassword?.supported ? `<details><summary>Change password</summary>
      <form data-action="password" method="post">${password}
      <label>New password, 12–128 characters<input type="password" name="newPassword" autocomplete="new-password" required minlength="12" maxlength="128"></label>
      <p>This signs you out on your other devices.</p>${button('change', 'Change password')}</form></details>` :
      '<p>Use your sign-in provider to manage your password.</p>'}
    <form data-action="exit" method="post" class="settings-options">${button('here', 'Sign out here')}
    ${capabilities.revokeAllSessions?.supported ? button('everywhere', 'Sign out everywhere') : ''}</form>
    </section>
    <section id="privacy"><h2 class="t-card">Privacy and data</h2>
    <details><summary>Export my data</summary>
      <p>Your export may have several JSON files. It leaves some information out. Check each file’s list of omissions.</p>
      ${canVerify && lifecycle.export ? `<form method="post" data-action="export">${password}${button('download', 'Download my data')}</form>` :
        '<p>Export isn’t available for this account. <a class="link" href="/support/">Get help</a></p>'}</details>
    <details><summary>Delete my account</summary>
      <p>This permanently closes your account and signs you out everywhere. You must cancel any paid subscription separately.
      <a class="link" href="/privacy/#delete">What stays on file and how to request deletion</a></p>
      ${canDelete ? `<form method="post" data-action="delete">${password}
        <label class="settings-confirm"><input name="confirm" type="checkbox" required>I understand this permanently deletes my account.</label>
        ${button('delete', 'Permanently delete my account')}</form>` : '<p>In-app deletion isn’t available for this account.</p>'}</details>
    </section>`;
}

export function privacyActions(root, { api, me, session, signal }) {
  let take;
  return async (form, action, submitter) => {
    const data = new FormData(form);
    const password = data.get('password');
    form.reset();
    if (action === 'exit') {
      if (!maySignOut()) return 'You’re still signed in.';
      if (submitter?.name === 'everywhere') {
        const result = await session.change(() => api.post('/api/auth/revoke-sessions', {}));
        if (result.status !== true) throw new Error();
      } else await session.signOut();
      notifyTabs();
      location.replace('/login/');
      return;
    }
    if (action === 'password') {
      const changed = await session.change(() => api.post('/api/auth/change-password',
        { currentPassword: password, newPassword: data.get('newPassword'), revokeOtherSessions: true }));
      if (!changed?.user?.id) throw new Error();
      notifyTabs();
      location.replace('/app/settings/');
      return;
    }
    if (action === 'export') {
      take ??= createExport(api, me.accountId);
      let more = false;
      try {
        const result = await take(password);
        signal.throwIfAborted();
        const link = document.createElement('a');
        link.download = `form-account-export-${result.part}.json`;
        link.href = URL.createObjectURL(new Blob([JSON.stringify(result.data)], { type: 'application/json' }));
        try { link.click(); } finally { setTimeout(() => URL.revokeObjectURL(link.href), 1000); }
        more = result.more;
        return more ? 'More data is available. Download the next file.' :
          'Last file requested. Check your downloads and the omissions in each file.';
      } finally {
        if (!more) take = undefined;
        const field = form.elements.password;
        field.disabled = field.closest('label').hidden = more;
        form.querySelector('button').textContent = more ? 'Download next file' : 'Download my data';
      }
    }
    if (action === 'delete' && password && data.has('confirm')) {
      const receipt = await deleteAccount(api, password);
      if (receipt.disabled !== true) throw new Error();
      session.invalidate();
      notifyTabs();
      root.innerHTML = `<h1 class="t-section" role="status">${receipt.complete === true ?
        'Your account was deleted.' : 'Your account is closed. Data removal is still in progress.'}</h1>`;
    }
  };
}
