import { MOCK_OPENAI_RUNTIME_SCRIPT } from './mock-openai-script.mjs';

// This runs before the resource scripts. The SDK still talks to window.parent.
// Only this document can receive host data or confirm its outbound messages.
// Closing on pagehide also retires a document stored in the back/forward cache.
export const DOCUMENT_BRIDGE_SCRIPT = `(function () {
    'use strict';
    if (self === parent || self.origin !== 'null') return;
    const key = document.currentScript.dataset.sunpeakDocument;
    const channel = new MessageChannel();
    const port = channel.port1;
    const send = port.postMessage.bind(port);
    const close = port.close.bind(port);
    // Read private port events through the original getter. Resource scripts
    // share this realm and can replace MessageEvent.prototype accessors.
    const readData = Function.prototype.call.bind(Object.getOwnPropertyDescriptor(MessageEvent.prototype, 'data').get);
    const schedule = window.setTimeout.bind(window);
    const dispatch = window.dispatchEvent.bind(window);
    const AppMessageEvent = window.MessageEvent;
    const parentWindow = window.parent;
    let parentOrigin = '';
    let active = true;
    function recordOrigin(event) {
      if (event.source === parentWindow && event.data?.method === 'sunpeak/document-connected') {
        parentOrigin = event.origin;
        window.removeEventListener('message', recordOrigin);
      }
    }
    window.addEventListener('message', recordOrigin);
    function deliver(data) {
      if (!active) return;
      if (data.direction === 'configure') {
        const { theme, styleVars } = data;
        const root = document.documentElement;
        if (theme) root.style.colorScheme = theme;
        for (const [key, value] of Object.entries(styleVars || {})) root.style.setProperty(key, value);
      } else if (data.direction === 'from-app') {
        send(data.message);
      } else {
        const message = data.message;
        if (message.method === 'sunpeak/fence') {
          requestAnimationFrame(() => send({
            jsonrpc: '2.0', method: 'sunpeak/fence-ack', params: { fenceId: message.params.fenceId }
          }));
        }
        dispatch(new AppMessageEvent('message', {
          data: message, source: parentWindow, origin: parentOrigin
        }));
      }
    }
    port.onmessage = function (event) {
      // Leave the private browser event's task before invoking resource code.
      schedule(deliver, 0, readData(event));
    };
    window.addEventListener('pagehide', function () {
      active = false;
      send({ type: 'close' });
      close();
    }, { once: true });
    parentWindow.postMessage({ method: 'sunpeak/document-port', key }, '*', [channel.port2]);
  })();`;

export function injectDocumentBridge(html, requestUrl) {
  const key = requestUrl.searchParams.get('__sunpeak_document');
  const platform = requestUrl.searchParams.get('__sunpeak_platform');
  if (!/^[0-9a-f]{32}$/.test(key ?? '')) return html;
  const runtime =
    platform === 'chatgpt'
      ? `if (self !== parent && self.origin === 'null' && !window.openai) { ${MOCK_OPENAI_RUNTIME_SCRIPT} }`
      : '';
  const tag = `<script data-sunpeak-document="${key}">${DOCUMENT_BRIDGE_SCRIPT}${runtime}</script>`;
  return html.replace(/^(\s*<!doctype\s+html[^>]*>)?/i, (doctype) => doctype + tag);
}
