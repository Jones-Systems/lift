import { useEffect, useRef, useState } from 'react';
import { buildConfig } from '../../api/client';
import { Footnote, PlainAction } from '../shared/ui';

export const isDisabledApiBase = (base: string) => base.replace(/\/$/, '') === 'http://127.0.0.1:9';

type Reachability = 'disabled' | 'unchecked' | 'checking' | 'reachable' | 'unreachable';

const messages: Record<Reachability, string | null> = {
  disabled: 'Training service disabled in this build.',
  unchecked: null,
  checking: 'Checking training service…',
  reachable: 'Training service reachable.',
  unreachable: 'Training service unreachable. Check Tailscale or your network.',
};

export function buildStamp(config = buildConfig) {
  const extra = config?.extra;
  const version = config?.version;
  const build = config?.ios?.buildNumber;
  const sha = typeof extra?.buildSha === 'string' ? extra.buildSha.slice(0, 7) : null;
  const slot = typeof extra?.slotId === 'string' ? extra.slotId : null;
  const experiment = typeof extra?.experimentKey === 'string' ? extra.experimentKey : null;
  const variant = typeof extra?.formVariant === 'string' ? extra.formVariant : null;
  const variantName = typeof extra?.formVariantName === 'string' ? extra.formVariantName : null;
  const variantStamp = variant ? `variant ${variant}${variantName ? ` (${variantName})` : ''}` : null;
  return [version && (build ? `${version} (${build})` : version), sha, slot, experiment, variantStamp].filter(Boolean).join(' · ');
}

export function BuildInfo({ apiBaseUrl }: { apiBaseUrl: string }) {
  const disabled = isDisabledApiBase(apiBaseUrl);
  const [state, setState] = useState<Reachability>(disabled ? 'disabled' : 'unchecked');
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => {
    request.current?.abort();
    request.current = null;
  }, []);

  async function check() {
    if (disabled || request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setState('checking');
    const timeout = setTimeout(() => controller.abort(), 4000);
    let result: Reachability = 'unreachable';
    try {
      const url = new URL('/health', apiBaseUrl);
      const response = await fetch(url.toString(), { signal: controller.signal, credentials: 'omit' });
      const health = response.ok ? await response.json() : null;
      if (health?.service === 'form-api' && health.status === 'ok') result = 'reachable';
    } catch {
      // Keep network and response details out of the diagnostic.
    } finally {
      clearTimeout(timeout);
      if (request.current === controller) {
        request.current = null;
        setState(result);
      }
    }
  }

  const stamp = buildStamp();
  const message = messages[state];
  return <>
    {stamp ? <Footnote text={stamp} testID="form-build-stamp" /> : null}
    {message ? <Footnote text={message} testID="form-service-status" /> : null}
    {!disabled ? <PlainAction label="Check training service" chevron={null} disabled={state === 'checking'}
      onPress={() => void check()} /> : null}
  </>;
}
