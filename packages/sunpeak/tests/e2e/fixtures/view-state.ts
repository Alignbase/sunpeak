import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { Inspector } from 'sunpeak/inspector';

// Plain protocol messages, so the test covers the host without the SDK's App.
const html = `<!doctype html><html><head><script>
addEventListener('message', ({ source, data }) => {
  if (source !== parent) return;
  if (data?.result?.hostInfo) {
    const { hostCapabilities, hostContext } = data.result;
    addEventListener('DOMContentLoaded', show);
    if (document.readyState !== 'loading') show();
    function show() {
      document.querySelector('#restored').textContent = hostCapabilities.viewState
        ? JSON.stringify(hostContext.viewState)
        : 'unsupported';
    }
  }
  if (data?.id === 'save') {
    document.querySelector('#saved').textContent = data.error ? data.error.code : 'ok';
  }
});
function save(state) {
  parent.postMessage({ jsonrpc: '2.0', id: 'save', method: 'ui/set-view-state', params: { state } }, '*');
}
</script></head><body>
<output id="restored"></output><output id="saved"></output>
<button onclick="save({ tab: 'details' })">Save</button>
<button onclick="save({ text: 'x'.repeat(70000) })">Save too much</button>
</body></html>`;

createRoot(document.getElementById('root')!).render(
  createElement(Inspector, {
    app: {
      name: 'view-state',
      resources: [{ uri: 'ui://view-state', html }],
      tools: [
        {
          tool: {
            name: 'show',
            inputSchema: { type: 'object' },
            _meta: { openai: { outputTemplate: 'ui://view-state' } },
          },
          simulations: [{ name: 'saved', toolResult: { content: [] } }],
        },
      ],
    },
  })
);
