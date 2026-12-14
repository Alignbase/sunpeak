import { DOCUMENT_BRIDGE_SCRIPT } from './sandbox-document.mjs';

// Keep this as source text. Browser build tools can rename variables or add
// module-scoped helpers to functions serialized with Function#toString.
const RELAY = `
  const DEFAULT_SANDBOX = 'allow-scripts allow-forms allow-popups';
  let frame;
  let port;
  let documentKey;
  let resourceOptions;
  let hostPort;
  let initializeAcknowledged = false;
  let initialized = false;
  let revoked = false;
  const initializing = new Set();

  function revoke() {
    if (revoked) return;
    revoked = true;
    initializing.clear();
    if (port) port.close();
    port = null;
    documentKey = null;
    if (hostPort) {
      hostPort.postMessage({ method: 'sunpeak/disconnected' });
      hostPort.close();
    }
  }

  window.addEventListener('pagehide', revoke, { once: true });

  function sendHost(message) {
    hostPort.postMessage(message);
  }

  function sendApp(message) {
    if (port) {
      port.postMessage({ direction: 'to-app', message });
    }
  }

  function fromApp(message) {
    if (revoked || !message || message.jsonrpc !== '2.0') return;
    const method = message.method;
    // Proxy control messages are never resource RPCs.
    if (typeof method === 'string' && (method.startsWith('ui/notifications/sandbox-') ||
        (method.startsWith('sunpeak/') && method !== 'sunpeak/fence-ack'))) return;
    if (method === 'ui/initialize' && (typeof message.id === 'number' || typeof message.id === 'string')) {
      if (initializing.size >= 8) return;
      initializing.add(message.id);
    } else if (!initialized) {
      if (!initializeAcknowledged || method !== 'ui/notifications/initialized' || 'id' in message ||
          (message.params !== undefined && (!message.params || typeof message.params !== 'object' ||
          Array.isArray(message.params)))) return;
      initialized = true;
    }
    sendHost(message);
  }

  function sanitizeInnerSandbox(value) {
    const allowed = DEFAULT_SANDBOX.split(' ');
    if (typeof value !== 'string') return DEFAULT_SANDBOX;
    return value.split(/\\s+/).filter(token => allowed.includes(token)).join(' ');
  }

  function normalizeInnerSrc(src) {
    try {
      const url = new URL(src);
      if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
      return url;
    } catch { return null; }
  }

  function createInnerFrame(params, url) {
    clearInterval(readyInterval);
    resourceOptions = { theme: params.theme, styleVars: params.styleVars };
    frame = document.createElement('iframe');
    frame.setAttribute('sandbox', sanitizeInnerSandbox(params.sandbox));
    if (params.allow) frame.allow = params.allow;
    if (params.theme) frame.style.colorScheme = params.theme;

    // Each host-created proxy owns exactly one resource document. A load never
    // authorizes a replacement or resets the handshake.
    let loaded = false;
    frame.addEventListener('load', () => {
      if (loaded) revoke();
      loaded = true;
    });

    frame.referrerPolicy = 'no-referrer';
    documentKey = Array.from(crypto.getRandomValues(new Uint8Array(16)),
      byte => byte.toString(16).padStart(2, '0')).join('');
    if (url) {
      url.searchParams.set('__sunpeak_document', documentKey);
      if (platformScript) url.searchParams.set('__sunpeak_platform', 'chatgpt');
      frame.src = url.href;
    } else {
      const tag = '<script data-sunpeak-document="' + documentKey + '">' +
        documentBridgeScript + '<' + '/script>';
      frame.srcdoc = params.html.replace(/^(\\s*<!doctype\\s+html[^>]*>)?/i, doctype => doctype + tag);
    }
    document.body.appendChild(frame);
  }

  function fromHost(data) {
    if (!data || typeof data !== 'object') return;
    if (!frame && data.params && (data.method === 'ui/notifications/sandbox-resource-ready' ||
        data.method === 'sunpeak/sandbox-load-src')) {
      if (data.method === 'sunpeak/sandbox-load-src') {
        const url = normalizeInnerSrc(data.params.src);
        if (url) createInnerFrame(data.params, url);
      } else if (typeof data.params.html === 'string') {
        createInnerFrame(data.params, null);
      }
      return;
    }
    if (!frame || revoked) return;
    if (!data.method && initializing.delete(data.id)) {
      if (data.result) initializeAcknowledged = true;
    } else if (!initialized) {
      return;
    }
    if (data.method === 'ui/notifications/host-context-changed' && data.params?.theme) {
      frame.style.colorScheme = data.params.theme;
    }
    sendApp(data);
  }

  window.addEventListener('message', event => {
    const data = event.data;
    if (!data || typeof data !== 'object') return;
    if (!hostPort && event.source === window.parent && event.origin !== 'null' &&
        data.method === 'sunpeak/connect' && event.ports.length === 1) {
      clearInterval(readyInterval);
      hostPort = event.ports[0];
      hostPort.onmessage = e => fromHost(e.data);
      sendHost({ jsonrpc: '2.0', method: 'ui/notifications/sandbox-proxy-ready', params: {} });
      return;
    }
    if (!frame || revoked || event.source !== frame.contentWindow || event.origin !== 'null') return;
    if (!port && documentKey && data.method === 'sunpeak/document-port' &&
        data.key === documentKey && event.ports.length === 1) {
      documentKey = null;
      port = event.ports[0];
      port.onmessage = e => {
        if (e.data?.type === 'close') revoke();
        else fromApp(e.data);
      };
      // Only a public acknowledgement crosses the opaque WindowProxy.
      frame.contentWindow.postMessage({ method: 'sunpeak/document-connected' }, '*');
      port.postMessage({ direction: 'configure', ...resourceOptions });
    } else if (port && data.jsonrpc === '2.0') {
      // WindowProxy identity survives navigation. Only act after the
      // originally bound, still-active document returns the request.
      port.postMessage({ direction: 'from-app', message: data });
    }
  });

  function ready() {
    if (!hostPort) window.parent.postMessage({ jsonrpc: '2.0',
      method: 'ui/notifications/sandbox-proxy-ready', params: { documentBridge: 1 } }, '*');
  }
  const readyInterval = setInterval(ready, 200);
  setTimeout(ready, 0);
  setTimeout(() => clearInterval(readyInterval), 10000);
`;

// Source shared with the HTTP response writer. Escape closing script tags
// before embedding this function in the outer document.
export function renderSandboxProxy(theme, platformScript, staticFile = false) {
  const color = theme === 'light' ? 'light' : 'dark';
  const script = JSON.stringify(platformScript).replaceAll('<', '\\u003c');
  const prelude = `const platformScript = ${staticFile ? "new URLSearchParams(location.search).get('platform') === 'chatgpt' && " : ''}${script};`;
  const bridge = JSON.stringify(DOCUMENT_BRIDGE_SCRIPT).replaceAll('<', '\\u003c');
  return `<!DOCTYPE html><html style="color-scheme:${color}"><head>
<meta name="color-scheme" content="${color}">
<style>html,body,iframe{margin:0;padding:0;border:0;width:100%;height:100%;display:block;background:transparent}html,body{overflow:hidden}</style>
</head><body><script>(() => { ${prelude}
const documentBridgeScript = ${bridge};
${RELAY}
})();</script></body></html>`;
}
