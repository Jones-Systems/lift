/** React Native 0.86 exposes aborted and events, but may omit throwIfAborted and reason. */
export function throwIfAborted(signal?: AbortSignal): void {
  if (!signal?.aborted) return;
  if (signal.reason !== undefined) throw signal.reason;
  const error = new Error('The operation was aborted.');
  error.name = 'AbortError';
  throw error;
}
