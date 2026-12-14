import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { IframeResource, McpAppHost } from 'sunpeak/inspector';

const params = new URLSearchParams(location.search);
const root = createRoot(document.getElementById('root')!);
let revision = 0;
const html = `<!doctype html><html><head><script>
function sendLog(data) {
  parent.postMessage({ jsonrpc: '2.0', method: 'notifications/message', params: { level: 'info', data } }, '*');
}
sendLog('early');
addEventListener('message', event => {
  if (event.source === parent && event.data?.result?.hostInfo) sendLog('before-confirmation');
});
</script></head><body>
<output></output>
<script>
window.sunpeak.onToolResult(result => {
  document.querySelector('output').textContent = result.structuredContent.revision;
  sendLog('ready');
});
</script></body></html>`;

function render() {
  root.render(
    createElement(IframeResource, {
      html,
      permissions: { clipboardWrite: {} },
      hostOptions: { onLog: ({ data }) => document.getElementById('events')!.append(String(data)) },
      sandboxUrl: params.get('sandbox') ?? undefined,
      toolResult: { content: [], structuredContent: { revision } },
    })
  );
}

document.getElementById('update')!.onclick = () => {
  revision++;
  render();
};
if (params.has('lowLevel')) {
  const frame = document.createElement('iframe');
  frame.src = params.get('sandbox')!;
  const host = new McpAppHost({
    onSandboxReady() {
      host.sendSandboxResourceReady({ html: '<output>connected</output>' });
    },
  });
  document.body.appendChild(frame);
  void host.connectToIframe(frame.contentWindow!);
} else {
  render();
}
