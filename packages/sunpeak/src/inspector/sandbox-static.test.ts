/** Verify the generated static proxy and its platform runtime after a build. */
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MOCK_OPENAI_RUNTIME_SCRIPT } from './mock-openai-runtime';
import { generateSandboxProxyHtml } from './sandbox-proxy';

const __dirname = dirname(fileURLToPath(import.meta.url));
const DIST_HTML = resolve(__dirname, '..', '..', 'dist', 'sandbox-proxy.html');

describe('static sandbox HTML drift guard', () => {
  it('hardens parent-provided proxy commands before creating inner iframes', () => {
    const html = generateSandboxProxyHtml();
    expect(html).toContain('sanitizeInnerSandbox');
    expect(html).toContain('normalizeInnerSrc');
    expect(html).toContain("url.protocol !== 'http:' && url.protocol !== 'https:'");
    expect(html).not.toContain("'allow-top-navigation': true");
  });

  it.skipIf(!existsSync(DIST_HTML))('embeds the live MOCK_OPENAI_RUNTIME_SCRIPT verbatim', () => {
    const html = readFileSync(DIST_HTML, 'utf8');
    // Catch stale static files after changing the packaged runtime.
    expect(html).toContain(JSON.stringify(MOCK_OPENAI_RUNTIME_SCRIPT));
  });

  it.skipIf(!existsSync(DIST_HTML))(
    'declares the sandbox-proxy-ready notification (the proxy handshake)',
    () => {
      const html = readFileSync(DIST_HTML, 'utf8');
      expect(html).toContain('ui/notifications/sandbox-proxy-ready');
      expect(html).toContain('ui/notifications/sandbox-resource-ready');
      expect(html).toContain('sunpeak/sandbox-load-src');
      expect(html).toContain('sunpeak/fence');
    }
  );
});
