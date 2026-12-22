import { App } from '@modelcontextprotocol/ext-apps';
import { InMemoryTransport } from '@modelcontextprotocol/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { McpAppHost, type McpAppHostOptions } from './mcp-app-host';
import { readViewState, viewStateKey, writeViewState } from './view-state-store';

async function connect(options: McpAppHostOptions, host = new McpAppHost(options)) {
  const [hostSide, appSide] = InMemoryTransport.createLinkedPair();
  const { bridge } = host as unknown as { bridge: { connect(t: unknown): Promise<void> } };
  await bridge.connect(hostSide);
  const app = new App({ name: 'test', version: '1.0.0' }, {}, { autoResize: false });
  await app.connect(appSide);
  return app;
}

describe('McpAppHost view state', () => {
  afterEach(() => vi.restoreAllMocks());

  it('hands over saved state and stores new state', async () => {
    const onSetViewState = vi.fn();
    const app = await connect({ viewState: { tab: 'a' }, onSetViewState });

    expect(app.getHostContext()?.viewState).toEqual({ tab: 'a' });
    expect(app.getHostCapabilities()?.viewState?.maxBytes).toBeGreaterThan(0);

    await app.setViewState({ tab: 'b' });
    await app.setViewState(null);
    expect(onSetViewState.mock.calls).toEqual([[{ tab: 'b' }], [null]]);
  });

  it('keeps saving to the store it was created with', async () => {
    const options = { viewState: null, onSetViewState: vi.fn() };
    const host = new McpAppHost({ ...options });
    const app = await connect(options, host);
    const other = vi.fn();
    host.updateOptions({ onSetViewState: other });
    await app.setViewState({ tab: 'b' });
    expect(options.onSetViewState).toHaveBeenCalledWith({ tab: 'b' });
    expect(other).not.toHaveBeenCalled();
  });

  it('does not advertise the capability without a saved-state read', async () => {
    const app = await connect({});
    expect(app.getHostCapabilities()?.viewState).toBeUndefined();
    await expect(app.setViewState({ tab: 'b' })).rejects.toThrow();
  });

  it('refuses oversized state before the store sees it', async () => {
    const onSetViewState = vi.fn();
    const app = await connect({
      hostCapabilities: { viewState: { maxBytes: 10 } },
      viewState: null,
      onSetViewState,
    });
    await expect(app.setViewState({ text: 'x'.repeat(20) })).rejects.toMatchObject({
      code: -32602,
    });
    expect(onSetViewState).not.toHaveBeenCalled();
  });

  it('reports a failed store as unavailable', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const app = await connect({
      viewState: null,
      onSetViewState: () => {
        throw new Error('quota');
      },
    });
    await expect(app.setViewState({ tab: 'b' })).rejects.toMatchObject({ code: -32603 });
  });
});

describe('view state store', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    sessionStorage.clear();
  });

  it('keeps state per server, host, and simulation', () => {
    const key = viewStateKey('http://a', 'claude', 'draft');
    writeViewState(key, { tab: 'a' });
    expect(readViewState(key)).toEqual({ tab: 'a' });
    expect(readViewState(viewStateKey('http://a', 'chatgpt', 'draft'))).toBeNull();
    expect(readViewState(viewStateKey('http://b', 'claude', 'draft'))).toBeNull();
    writeViewState(key, null);
    expect(readViewState(key)).toBeNull();
  });

  it('distinguishes a failed read from no saved state', () => {
    vi.stubGlobal('sessionStorage', {
      getItem: () => {
        throw new Error('blocked');
      },
    });
    expect(readViewState('any')).toBeUndefined();
  });
});
