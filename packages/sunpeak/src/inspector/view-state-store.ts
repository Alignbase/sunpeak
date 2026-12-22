import type { McpUiSetViewStateRequest } from '@modelcontextprotocol/ext-apps';

/** Saved View state: a JSON object, or `null` when nothing is saved. */
export type ViewState = McpUiSetViewStateRequest['params']['state'];

const KEY_PREFIX = 'sunpeak-inspector-view-state:';

/** Size limit the inspector advertises when view state is turned on for a host without it. */
export const INSPECTOR_VIEW_STATE_MAX_BYTES = 64 * 1024;

/**
 * Key for one View instance. The host picks this key, never the View.
 * `source` is the MCP server URL, or the app name for an embedded Inspector.
 */
export function viewStateKey(source: string, host: string, simulation: string): string {
  return KEY_PREFIX + JSON.stringify([source, host, simulation]);
}

/**
 * Read the saved state. Returns `null` when nothing is saved, and `undefined`
 * when the read failed, in which case the host must not advertise view state.
 *
 * sessionStorage survives a page reload and is private to the browser tab, so
 * tests can check restoration without leaking state into each other.
 */
export function readViewState(key: string): ViewState | undefined {
  try {
    const raw = sessionStorage.getItem(key);
    if (raw === null) return null;
    const parsed: unknown = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return undefined;
  }
}

/** Save the state, or clear it with `null`. Throws when storage rejects the write. */
export function writeViewState(key: string, state: ViewState): void {
  if (state === null) sessionStorage.removeItem(key);
  else sessionStorage.setItem(key, JSON.stringify(state));
}
