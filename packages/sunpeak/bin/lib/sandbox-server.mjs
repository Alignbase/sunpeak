/**
 * Separate-origin sandbox server for the inspector's double-iframe architecture.
 *
 * Real hosts (ChatGPT, Claude) run the sandbox proxy iframe on a separate origin
 * (e.g., web-sandbox.oaiusercontent.com). This server replicates that by serving
 * the proxy HTML on a different localhost port, giving real origin isolation.
 *
 * This means:
 *   - window.top.location access from inside the iframe is blocked (cross-origin)
 *   - document.referrer is empty (cross-origin navigation)
 *   - The iframe sandbox attribute behaves identically to production
 *
 * The server is started by `sunpeak dev` and its URL is injected into the Inspector
 * via `__SUNPEAK_SANDBOX_URL__`.
 *
 */
import { createServer } from 'http';
import { MOCK_OPENAI_RUNTIME_SCRIPT } from './mock-openai-script.mjs';
import { renderSandboxProxy } from './sandbox-proxy.mjs';
import { getPort } from './get-port.mjs';

/**
 * Start the sandbox proxy server on a separate port.
 *
 * @param {Object} options
 * @param {number} [options.preferredPort=24680] - Port to try first
 * @returns {Promise<{ url: string, port: number, close: () => Promise<void> }>}
 */
export async function startSandboxServer({ preferredPort = 24680 } = {}) {
  const port = await getPort(preferredPort);

  const server = createServer((req, res) => {
    const url = new URL(req.url, `http://localhost:${port}`);

    if (url.pathname === '/proxy') {
      const theme = url.searchParams.get('theme') || 'dark';
      const platform = url.searchParams.get('platform') || '';
      const html = renderSandboxProxy(theme, platform === 'chatgpt' ? MOCK_OPENAI_RUNTIME_SCRIPT : '');

      res.writeHead(200, {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-cache',
        // No CORS headers needed — iframe src loads don't check CORS.
        // PostMessage works cross-origin by design.
      });
      res.end(html);
      return;
    }

    // Health check
    if (url.pathname === '/health') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end('{"status":"ok"}');
      return;
    }

    res.writeHead(404);
    res.end('Not found');
  });

  server.on('clientError', (err, socket) => {
    if (err.code === 'ECONNRESET') {
      // Normal when browser tabs close abruptly
    } else if (
      err.code === 'HPE_INVALID_METHOD' &&
      err.rawPacket instanceof Buffer &&
      err.rawPacket[0] >= 0x14 &&
      err.rawPacket[0] <= 0x18
    ) {
      console.error(
        'Received HTTPS request on sandbox server (port ' + port + '). ' +
        'If you\'re using ngrok, make sure the upstream is http:// (not https://). ' +
        'Example: ngrok http 8000\n' +
        'If this only happens in Safari, use Chrome for `sunpeak dev` instead. ' +
        'Safari is not compatible with the dev server. Production deploys (`sunpeak start`) work in all browsers.'
      );
    } else {
      console.error('Sandbox server client error', err);
    }
    socket.end('HTTP/1.1 400 Bad Request\r\n\r\n');
  });

  // Bind to loopback by default so the proxy server is not reachable from the
  // LAN. The proxy serves iframe HTML that brokers PostMessage between host
  // and app — exposing it on 0.0.0.0 lets any LAN device serve crafted
  // postMessage relays into the developer's browser. Override with
  // SUNPEAK_HOST when LAN access is intentional.
  const bindHost = process.env.SUNPEAK_HOST || '127.0.0.1';
  await new Promise((resolve, reject) => {
    server.listen(port, bindHost, () => resolve());
    server.on('error', reject);
  });

  const sandboxUrl = `http://localhost:${port}`;

  return {
    url: sandboxUrl,
    port,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}
