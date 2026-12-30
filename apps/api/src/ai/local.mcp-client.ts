// Transport adapter of the local provider: it talks MCP to the local
// classifier server and returns the text, or lets the raw error propagate. The
// SDK is a development dependency, so it is imported only when this client
// connects, and a production image without dev dependencies never loads it.
// The connection is reused; after a failure it is discarded, so the next call
// reconnects instead of reusing a possibly dead transport. The discarded
// connection is closed unless another call is still running on it.

import type { Client } from '@modelcontextprotocol/sdk/client/index.js';
import type {
  LocalClassifierClient,
  TransactionType,
} from './ai-provider.interface.js';

interface McpTextContent {
  type: string;
  text?: string;
}

export class McpClassifierClient implements LocalClassifierClient {
  private client: Client | null = null;
  private connecting: Promise<Client> | null = null;
  // Calls running now, on any connection. A failed call closes the
  // connection it discards only when no other call is still using it.
  private inFlight = 0;

  constructor(private readonly endpoint: string) {}

  async classify(request: {
    description: string;
    amount: number;
    type: TransactionType;
    timeoutMs: number;
    signal: AbortSignal;
  }): Promise<{ text: string }> {
    this.inFlight += 1;
    try {
      const client = await this.getClient();
      const result = await client.callTool(
        {
          name: 'classify_transaction',
          arguments: {
            description: request.description,
            amount: request.amount,
            type: request.type,
          },
        },
        undefined,
        { timeout: request.timeoutMs, signal: request.signal },
      );

      const content = result.content as McpTextContent[] | undefined;
      const text =
        content?.find((block) => block.type === 'text')?.text?.trim() ?? '';
      if (result.isError) {
        throw new Error(`classify_transaction tool returned an error: ${text}`);
      }
      return { text };
    } catch (error) {
      const discarded = this.client;
      this.client = null;
      this.connecting = null;
      // Best effort: a transport that is already dead may fail to close, and
      // that must not replace the error of the call.
      if (this.inFlight === 1) {
        void discarded?.close().catch(() => undefined);
      }
      throw error;
    } finally {
      this.inFlight -= 1;
    }
  }

  async close(): Promise<void> {
    await this.client?.close();
  }

  private async getClient(): Promise<Client> {
    if (this.client) return this.client;
    if (!this.connecting) {
      this.connecting = this.connect();
    }
    this.client = await this.connecting;
    return this.client;
  }

  private async connect(): Promise<Client> {
    const [{ Client: McpClient }, { StreamableHTTPClientTransport }] =
      await Promise.all([
        import('@modelcontextprotocol/sdk/client/index.js'),
        import('@modelcontextprotocol/sdk/client/streamableHttp.js'),
      ]);
    const transport = new StreamableHTTPClientTransport(new URL(this.endpoint));
    const client = new McpClient({
      name: 'nestjs-ai-provider-finance',
      version: '1.0.0',
    });
    await client.connect(transport);
    return client;
  }
}
