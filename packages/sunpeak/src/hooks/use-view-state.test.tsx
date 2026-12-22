import { act, renderHook } from '@testing-library/react';
import type { App } from '@modelcontextprotocol/ext-apps';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppContext } from './app-context';
import { useViewState } from './use-view-state';

type Draft = { version: 1; text: string };
const EMPTY: Draft = { version: 1, text: '' };

function setup(viewState: { maxBytes: number; readOnly?: boolean } | undefined, saved?: unknown) {
  const setViewState = vi.fn(async () => ({}));
  const app = {
    getHostContext: () => (viewState ? { viewState: saved ?? null } : {}),
    getHostCapabilities: () => ({ viewState }),
    setViewState,
    // The SDK hook skips saves once the app is closed.
    transport: {},
  } as unknown as App;
  const wrapper = ({ children }: { children: ReactNode }) => (
    <AppContext.Provider value={{ app, isConnected: true, error: null }}>
      {children}
    </AppContext.Provider>
  );
  const hook = renderHook(() => useViewState<Draft>(EMPTY, { debounceMs: 10 }), { wrapper });
  return { hook, setViewState };
}

describe('useViewState', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('restores saved state from the provider app and saves changes', async () => {
    const { hook, setViewState } = setup({ maxBytes: 1000 }, { version: 1, text: 'saved' });
    expect(hook.result.current[0].text).toBe('saved');
    expect(setViewState).not.toHaveBeenCalled();

    act(() => hook.result.current[1]({ version: 1, text: 'a' }));
    act(() => hook.result.current[1]((prev) => ({ ...prev, text: prev.text + 'b' })));
    expect(hook.result.current[0].text).toBe('ab');
    await act(() => vi.advanceTimersByTimeAsync(20));

    expect(setViewState).toHaveBeenCalledTimes(1);
    expect(setViewState).toHaveBeenCalledWith({ version: 1, text: 'ab' });
  });

  it('behaves like useState when the host does not support view state', async () => {
    const { hook, setViewState } = setup(undefined);
    act(() => hook.result.current[1]({ version: 1, text: 'local' }));
    await act(() => vi.advanceTimersByTimeAsync(20));
    expect(hook.result.current[0].text).toBe('local');
    expect(setViewState).not.toHaveBeenCalled();
  });
});
