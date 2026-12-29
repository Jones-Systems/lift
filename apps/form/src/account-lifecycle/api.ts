import { LifecycleError, POLICY, recoveryReceipt, type DeletionMethod, type DeletionProof, type ExportNext, type RecoveryReceipt } from './contracts';
import type { FormTransport } from '../api/transport';

export type LifecycleApi = {
  baseURL: string;
  settings(): Promise<unknown>;
  challenge?(requestId: string, method: DeletionProof['method'], resend?: string): Promise<unknown>;
  proofGrant?(requestId: string, proof: DeletionProof): Promise<unknown>;
  grant(purpose: 'account_export' | 'account_delete', password: string): Promise<unknown>;
  /** With `next`, the rest of an export that the same grant began. */
  export(grant: string, next?: ExportNext): Promise<unknown>;
  initiate(receipt: RecoveryReceipt): Promise<unknown>;
  confirm(requestId: string, grant: string, method?: DeletionMethod): Promise<unknown>;
  status(receipt: RecoveryReceipt): Promise<unknown>;
};
export function createLifecycleApi(transport: Pick<FormTransport, 'baseURL' | 'request'>, fetcher: typeof fetch = fetch): LifecycleApi {
  const baseURL = transport.baseURL.replace(/\/$/, '');
  return {
    baseURL,
    settings: () => transport.request('/v1/me/settings'),
    challenge: (requestId, method, resend) => transport.request(`/v1/me/deletion-requests/${encodeURIComponent(requestId)}/challenge`, 'POST', { method, ...(resend ? { resend } : {}) }),
    proofGrant: (requestId, proof) => transport.request('/v1/me/account-action-grants', 'POST', { purpose: 'account_delete', requestId, proof }),
    grant: (purpose, password) => transport.request('/v1/me/account-action-grants', 'POST', { purpose, password }),
    export: (grant, next) => transport.request('/v1/me/account-export', 'POST', { grant, ...(next ? { next } : {}) }),
    initiate: receipt => transport.request('/v1/me/deletion-requests', 'POST', {
      requestId: receipt.requestId, policyVersion: POLICY, confirmation: 'delete_whole_account', statusSecret: receipt.statusSecret,
    }, receipt.commandKey),
    confirm: (requestId, grant, method) => transport.request(`/v1/me/deletion-requests/${encodeURIComponent(requestId)}/confirm` + (method === 'apple' ? '?receipt=sign-in-v1' : ''), 'POST', {
      grant, policyVersion: POLICY, confirmation: 'delete_whole_account',
    }),
    async status(receipt) {
      recoveryReceipt(receipt, receipt.accountId, baseURL);
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 15000);
      try {
        const response = await fetcher(baseURL + '/v1/account-deletion/status?receipt=sign-in-v1', {
          method: 'POST', headers: { Accept: 'application/json', 'Content-Type': 'application/json', Authorization: `DeletionReceipt ${receipt.statusSecret}` },
          body: JSON.stringify({ requestId: receipt.requestId }), signal: controller.signal, redirect: 'error', credentials: 'omit',
        });
        if (!response.ok) throw new LifecycleError(response.status === 401 ? 'status_receipt_invalid' : 'status_unavailable');
        return await response.json();
      } catch (error) {
        if (error instanceof LifecycleError) throw error;
        throw new LifecycleError('status_unavailable');
      } finally { clearTimeout(timeout); }
    },
  };
}
