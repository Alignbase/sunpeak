import { renderSandboxProxy } from '../../bin/lib/sandbox-proxy.mjs';

export function generateSandboxProxyHtml(platformScript?: string): string {
  return renderSandboxProxy('dark', platformScript ?? '');
}

export { MOCK_OPENAI_RUNTIME_SCRIPT } from './mock-openai-runtime';
