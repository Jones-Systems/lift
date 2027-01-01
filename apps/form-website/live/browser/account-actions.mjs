import { notifyTabs, session } from './session.mjs';

const grantPath = '/v1/me/account-action-grants';
const deletionPath = '/v1/me/deletion-requests';
const passwordRefusals = ['action_reauthentication_failed', 'INVALID_PASSWORD'];
// The server checks the password before it changes anything, so a refusal is certain.
export function actionError(error, fallback) {
  if (passwordRefusals.includes(error.code)) return 'That password isn’t right. Nothing has changed. Try again.';
  if (error.status === 429) return 'Too many tries. Wait a minute and try again.';
  return fallback;
}
const intent = { policyVersion: 'form-account-lifecycle-v1', confirmation: 'delete_whole_account' };

// Keep one part in memory at a time. Each click authorizes one browser download.
export function createExport(client, accountId) {
  const pending = [];
  let grant, part = 0;
  return async password => {
    if (!grant) ({ grant } = await client.post(grantPath, { purpose: 'account_export', password }));
    const next = pending.shift();
    const data = await client.post('/v1/me/account-export', { grant, ...(next ? { next } : {}) });
    if (data.manifest?.scope?.accountId !== accountId) throw new Error('invalid_export');
    for (const { category, value } of data.records) {
      if (value.kind !== 'manifest' || !value.next) continue;
      const cursor = value.next;
      if (cursor.category !== category || !Number.isSafeInteger(cursor.after) || cursor.after < 0 ||
          (next && (category !== next.category || cursor.after <= next.after || cursor.version !== next.version)))
        throw new Error('invalid_continuation');
      pending.push(cursor);
    }
    return { data, part: ++part, more: pending.length > 0 };
  };
}

export async function deleteAccount(client, password) {
  const requestId = crypto.randomUUID();
  const statusSecret = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))))
    .replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
  await client.post(deletionPath, { requestId, statusSecret, ...intent });
  const { grant } = await client.post(grantPath, { purpose: 'account_delete', password });
  try {
    return await client.post(deletionPath + '/' + requestId + '/confirm', { ...intent, grant });
  } catch (error) {
    if (error.code === 'account_changed' || (error.status && error.status < 500)) throw error;
    // Confirmation may already have closed the session. Check its receipt without resubmitting.
    return client.post('/v1/account-deletion/status', { requestId },
      { headers: { authorization: 'DeletionReceipt ' + statusSecret } });
  }
}

function download(data, part) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }));
  link.download = 'form-account-export-' + part + '.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

export function accountActions(client, accountId, settings, submit) {
  const exportForm = document.querySelector('#export'), deleteForm = document.querySelector('#delete');
  const exportStatus = document.querySelector('#export-status'), deleteStatus = document.querySelector('#delete-status');
  if (settings?.accountId !== accountId) {
    exportStatus.textContent = deleteStatus.textContent = 'Could not check availability. Reload to try again.';
    return;
  }
  const lifecycle = settings.stagedAccountLifecycle;
  const password = lifecycle?.passwordActionReauthentication && settings.identity.signInMethods.includes('emailPassword');
  if (password && lifecycle.export) {
    exportForm.hidden = false;
    exportStatus.textContent = 'Confirm your password to download JSON. Each file lists any omissions.';
    const field = exportForm.elements.password, button = exportForm.querySelector('button[type=submit]');
    let take;
    submit('#export', async ({ password }) => {
      field.value = '';
      take ??= createExport(client, accountId);
      let more = false;
      try {
        const result = await take(password);
        download(result.data, result.part);
        more = result.more;
        exportStatus.textContent = more ? 'More data is available. Download the next file.' :
          'Last file requested. Check your downloads and the omissions in each file.';
      } finally {
        if (!more) take = undefined;
        field.disabled = field.closest('label').hidden = exportForm.querySelector('[data-show]').hidden = more;
        button.textContent = more ? 'Download next file' : 'Download data';
      }
    }, exportStatus, error => actionError(error, 'Export stopped. Start a new export.'));
  } else exportStatus.textContent = 'Data export is unavailable for this account on this server.';

  if (password && lifecycle.wholeAccountDeletionComplete && settings.capabilities.accountDeletion.supported) {
    deleteForm.hidden = false;
    deleteStatus.textContent = 'Confirm your password and check the box to delete your account.';
    submit('#delete', async ({ password, confirm }) => {
      if (!confirm || !password) return;
      deleteForm.reset();
      const result = await deleteAccount(client, password);
      if (!result.disabled) throw new Error('deletion_unconfirmed');
      session.invalidate();
      notifyTabs();
      document.querySelector('.account').textContent = result.complete ?
        'Your account was deleted.' : 'Your account is closed. Data removal is still in progress.';
    }, deleteStatus, error => actionError(error, 'Deletion could not be confirmed. Check your account status before trying again.'));
  } else deleteStatus.textContent = 'In-app deletion is unavailable for this account. Use the deletion instructions above.';
}
