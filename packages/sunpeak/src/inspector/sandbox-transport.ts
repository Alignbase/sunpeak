import {
  parseJSONRPCMessage,
  type JSONRPCMessage,
  type Transport,
} from '@modelcontextprotocol/client';

// Only discovery uses window messages. After admission the browser keeps the
// port with the proxy document even if its iframe navigates.
export class SandboxTransport implements Transport {
  private port?: MessagePort;
  onmessage?: Transport['onmessage'];
  onclose?: Transport['onclose'];
  onerror?: Transport['onerror'];

  constructor(
    private peer: Window,
    private origin: string,
    private observe: (message: JSONRPCMessage) => void
  ) {}

  private accept = (event: MessageEvent) => {
    if (
      event.source !== this.peer ||
      event.origin !== this.origin ||
      event.data?.method !== 'ui/notifications/sandbox-proxy-ready'
    )
      return;
    window.removeEventListener('message', this.accept);
    if (event.data.params?.documentBridge !== 1) {
      this.onerror?.(
        new Error('Update sandbox-proxy.html to the version shipped with this Inspector.')
      );
      return;
    }
    const channel = new MessageChannel();
    this.port = channel.port1;
    this.port.onmessage = ({ data }) => {
      if (data?.method === 'sunpeak/disconnected') {
        void this.close();
        return;
      }
      try {
        const message = parseJSONRPCMessage(data);
        this.observe(message);
        this.onmessage?.(message);
      } catch (error) {
        this.onerror?.(error instanceof Error ? error : new Error(String(error)));
      }
    };
    this.peer.postMessage({ method: 'sunpeak/connect' }, this.origin, [channel.port2]);
  };

  async start() {
    window.addEventListener('message', this.accept);
  }

  async send(message: JSONRPCMessage) {
    this.sendRaw(message);
  }

  sendRaw(message: unknown) {
    this.port?.postMessage(message);
  }

  async close() {
    window.removeEventListener('message', this.accept);
    this.port?.close();
    this.port = undefined;
    this.onclose?.();
  }
}
