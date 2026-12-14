/**
 * Mock OpenAI runtime for the inspector.
 *
 * ChatGPT-specific hooks (useUploadFile, useRequestModal, etc.) call
 * `window.openai` directly — they don't use the MCP protocol. When the
 * ChatGPT host is selected in the inspector, we inject this mock into
 * the iframe's window so those hooks work during local development.
 */

/**
 * Inline script that sets up a mock `window.openai` for srcdoc iframes.
 * Embedded in the generated HTML *before* the app's script so that
 * `isChatGPT()` and hooks work from the very first render.
 */
export { MOCK_OPENAI_RUNTIME_SCRIPT } from '../../bin/lib/mock-openai-script.mjs';

/**
 * Create a mock OpenAI runtime object for direct injection into an
 * iframe's `contentWindow`. Used for src-mode iframes (dev with Vite)
 * where we can't embed inline scripts in the page.
 */
export function createMockOpenAIRuntime(): Record<string, (...args: never[]) => unknown> {
  return {
    uploadFile: async (file: File) => {
      console.log('[Inspector] uploadFile:', file.name);
      return { fileId: `sim_file_${Date.now()}` };
    },
    getFileDownloadUrl: async (params: { fileId: string }) => {
      console.log('[Inspector] getFileDownloadUrl:', params.fileId);
      return { downloadUrl: `https://inspector.local/files/${params.fileId}` };
    },
    requestModal: async (params: unknown) => {
      console.log('[Inspector] requestModal:', params);
    },
    requestCheckout: async (session: { id?: string }) => {
      console.log('[Inspector] requestCheckout:', session);
      return {
        id: `sim_order_${Date.now()}`,
        checkout_session_id: session.id || 'sim_session',
        status: 'completed',
      };
    },
    requestClose: () => {
      console.log('[Inspector] requestClose');
    },
    requestDisplayMode: async (params: { mode: string }) => {
      console.log('[Inspector] requestDisplayMode:', params.mode);
    },
    sendFollowUpMessage: (params: { prompt: string }) => {
      console.log('[Inspector] sendFollowUpMessage:', params.prompt);
    },
    openExternal: (params: { href: string }) => {
      console.log('[Inspector] openExternal:', params.href);
      try {
        const url = new URL(params.href);
        if (url.protocol !== 'http:' && url.protocol !== 'https:') {
          console.warn('[Inspector] openExternal blocked non-http(s) URL:', params.href);
          return;
        }
        window.open(params.href, '_blank', 'noopener,noreferrer');
      } catch {
        console.warn('[Inspector] openExternal blocked invalid URL:', params.href);
      }
    },
  };
}
