#!/usr/bin/env node
/**
 * Generate a self-contained static sandbox proxy HTML for embedders to host
 * on a different origin from their main React app. The Inspector's
 * `sandboxUrl` prop points at the file's URL.
 *
 * The proxy logic is the same as `src/inspector/sandbox-proxy.ts` and the
 * `bin/lib/sandbox-server.mjs` dynamic server — but the platform decision
 * (whether to inject the mock `window.openai` runtime) happens at runtime
 * by reading `?platform=chatgpt` from the iframe's own URL, so a single
 * static file serves all hosts.
 *
 * Output: `dist/sandbox-proxy.html`
 */
import { MOCK_OPENAI_RUNTIME_SCRIPT } from '../bin/lib/mock-openai-script.mjs';
import { renderSandboxProxy } from '../bin/lib/sandbox-proxy.mjs';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const PKG_ROOT = resolve(__dirname, '..');
const OUT_PATH = resolve(PKG_ROOT, 'dist', 'sandbox-proxy.html');



const HTML = renderSandboxProxy('dark', MOCK_OPENAI_RUNTIME_SCRIPT, true);

await mkdir(dirname(OUT_PATH), { recursive: true });
await writeFile(OUT_PATH, HTML, 'utf8');
console.log(`Wrote ${OUT_PATH} (${HTML.length} bytes)`);
