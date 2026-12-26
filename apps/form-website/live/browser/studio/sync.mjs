import { StudioModel, same, mergeConflictingConfigs } from './model.mjs';
import { saveAppMode } from '../customization.mjs';

export function draftStorage(accountId) {
  if (!accountId) return;
  const key = 'form.studio.draft.' + accountId;
  return {
    load() { return JSON.parse(localStorage.getItem(key)); },
    write(value) { localStorage.setItem(key, JSON.stringify(value)); },
    clear() { localStorage.removeItem(key); },
  };
}

const endpoint = '/v1/me/ui-customization';

// WEB-1 also supplies its same-origin transport directly when mounting registered views.
function bindTransport(transport, sync, model, signal) {
  if (sync) return {
    get: () => sync.load({ signal }),
    save: ({ config }, options) => {
      const changed = Object.keys(config).filter(key => !same(model.saved.config[key], config[key]));
      if (changed.length === 1 && changed[0] === 'appearance')
        return sync.patch({ appearance: config.appearance }, options);
      return sync.save(config, options);
    },
    reset: (_, options) => sync.reset(options),
  };
  return {
    get: () => transport.getUiCustomization ? transport.getUiCustomization() : transport.get(endpoint),
    save: (body, options) => transport.putUiCustomization ? transport.putUiCustomization(body, options) :
      transport.put(endpoint, body, options),
    reset: (body, options) => transport.resetUiCustomization ? transport.resetUiCustomization(body, options) :
      transport.post(endpoint + '/reset', body, options),
  };
}

export function createStudioSync(model, { transport, onSaved, onChange = () => {}, signal,
  customizationSync, preferences, storage }) {
  const api = bindTransport(transport, customizationSync, model, signal);
  let retry, conflict = null, status = 'idle';
  let storageError = false, restored = false, detailError = '', pendingDetail;
  let preferenceRevision = preferences?.revision;
  const latest = model.saved;
  let hadRecord = false;
  const validKey = key => typeof key === 'string' && /^[0-9a-f-]{36}$/.test(key);
  try {
    const record = storage?.load();
    if (record && record.base.config.schema === latest.config.schema &&
        record.base.revision <= latest.revision && ['basic', 'advanced'].includes(record.detail)) {
      const base = new StudioModel(record.base).saved;
      hadRecord = true;
      const changed = base.revision !== latest.revision || !same(base.config, latest.config);
      const applied = changed && same(record.config, latest.config);
      if (!applied) model.acceptSaved(base, record.config);
      if (record.detail !== record.savedDetail) model.detail = record.detail;
      if (changed && !applied && model.layoutDirty) {
        conflict = latest;
        status = 'conflict';
      } else if (changed) model.acceptSaved(latest);
      else if (validKey(record.retry?.idempotencyKey) && ['reset', 'save'].includes(record.retry.operation)) {
        const { operation, fingerprint, idempotencyKey } = record.retry;
        retry = { operation, fingerprint, idempotencyKey, draftVersion: model.draftVersion };
        status = 'error';
      }
      if (validKey(record.pendingDetail?.idempotencyKey) && record.pendingDetail.revision === preferenceRevision &&
          record.pendingDetail.value === model.detail && model.detailDirty) {
        pendingDetail = { value: model.detail, revision: preferenceRevision, idempotencyKey: record.pendingDetail.idempotencyKey };
      }
      restored = model.dirty;
    }
  } catch { storageError = true; }

  const resetExpired = () => retry?.operation === 'reset' && retry.draftVersion !== model.draftVersion;
  const merge = () => mergeConflictingConfigs(model.saved.config, model.draft, conflict.config);
  let lastWrite;
  function persist() {
    if (signal?.aborted || !storage) return;
    const pending = resetExpired() || (!model.layoutDirty && retry?.operation === 'save' && status !== 'saving') ? null : retry;
    const record = model.dirty || pending ? {
      base: { config: model.saved.config, revision: model.saved.revision }, config: model.draft,
      detail: model.detail, savedDetail: model.savedDetail, pendingDetail, retry: pending,
    } : null;
    const fingerprint = JSON.stringify(record);
    if (fingerprint === lastWrite || (!record && lastWrite === undefined && !hadRecord)) return;
    try {
      if (record) storage.write(record); else storage.clear();
      storageError = false;
      lastWrite = fingerprint;
    } catch { storageError = true; }
  }
  function update(next, message) {
    status = next;
    persist();
    if (!signal?.aborted) onChange(message);
  }
  async function send(operation) {
    if (signal?.aborted || model.resetting || status === 'saving' || conflict) return false;
    if (operation === 'save' && (!model.dirty || model.errors.length)) return false;
    const detail = model.detail;
    const saveDetail = operation === 'save' && model.detailDirty;
    const saveLayout = operation === 'reset' || model.layoutDirty;
    detailError = '';
    const expectedRevision = model.saved.revision, draft = model.draft;
    const body = operation === 'save' ? { expectedRevision, config: draft } : { expectedRevision };
    const fingerprint = JSON.stringify([operation, body]);
    if (saveLayout && (retry?.fingerprint !== fingerprint || resetExpired()))
      retry = { operation, fingerprint, draftVersion: model.draftVersion, idempotencyKey: crypto.randomUUID() };
    model.resetting = operation === 'reset';
    let result;
    if (saveLayout) {
      try {
        try {
          update('saving', model.resetting ? 'Resetting to defaults. Editing is paused.' : 'Syncing changes…');
          result = await api[operation](body, { idempotencyKey: retry.idempotencyKey, signal });
        } finally {
          model.resetting = false;
        }
        if (signal?.aborted) return false;
        if (result.revision !== expectedRevision + 1) throw new Error('Unexpected revision');
        // Only ordinary saves allow further edits while the request is in flight.
        model.acceptSaved(result, operation === 'save' && model.draft !== draft ? model.draft : result.config);
      } catch (error) {
        if (signal?.aborted) return false;
        if (error?.code === 'stale_revision' || (error?.status === 409 && !error.code)) {
          try {
            const latest = await api.get();
            if (signal?.aborted) return false;
            if (latest.revision <= expectedRevision) throw new Error('Expected newer revision');
            conflict = new StudioModel(latest).saved;
            retry = null;
            update('conflict', 'A newer layout is available. Review your changes.');
            return false;
          } catch {
            update('error', 'Could not load the newer layout. Retry to check again.');
            return false;
          }
        }
        update('error', 'Could not sync your changes. Retry when connected.');
        return false;
      }
    }
    retry = null;
    if (result) onSaved?.(result);
    if (saveDetail) {
      if (pendingDetail?.value !== detail || pendingDetail.revision !== preferenceRevision)
        pendingDetail = { value: detail, revision: preferenceRevision, idempotencyKey: crypto.randomUUID() };
      update('saving', 'Saving detail…');
      try {
        const saved = await saveAppMode(transport, detail, preferenceRevision, {
          signal, idempotencyKey: pendingDetail.idempotencyKey,
        });
        if (signal?.aborted) return false;
        if (saved.appMode !== detail || !Number.isSafeInteger(saved.revision)) throw new Error('Invalid preference');
        preferenceRevision = saved.revision;
        model.savedDetail = detail;
        pendingDetail = null;
      } catch (error) {
        if (signal?.aborted) return false;
        detailError = (result ? 'Layout saved. ' : '') + 'Detail wasn’t saved. ';
        if (error.status === 409) {
          try {
            const fresh = await transport.get('/v1/me', { signal });
            if (signal?.aborted) return false;
            preferenceRevision = fresh.preferences.revision;
            model.savedDetail = fresh.preferences.appMode;
            pendingDetail = null;
            detailError += 'Preferences changed elsewhere. Review and save again.';
          } catch { detailError += 'Reload to check the latest preferences.'; }
        }
        if (model.detailDirty) {
          update('error', detailError);
          return false;
        }
        detailError = '';
      }
    }
    update('saved', model.dirty ? 'Unsaved changes' : 'All changes saved');
    return true;
  }
  return {
    persist, restored,
    get storageError() { return storageError; },
    get detailError() { return detailError; },
    get status() { return resetExpired() ? 'idle' : status; },
    get conflict() { return conflict; }, get merge() { return conflict && merge(); },
    save: () => send('save'), reset: () => send('reset'),
    retry: () => detailError ? send('save') : retry && !resetExpired() ? send(retry.operation) : false,
    resolve(combine) {
      if (!conflict) return;
      const latest = conflict;
      model.acceptSaved(latest, combine ? merge().config : latest.config);
      conflict = null;
      update('idle', combine ? 'Combined changes. Review and save the draft.' : 'Loaded saved layout.');
      onSaved?.(latest);
    },
  };
}
