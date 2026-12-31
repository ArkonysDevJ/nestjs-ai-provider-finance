// Transport adapter of the local provider: it talks MCP to the local
// classifier server and returns the text, or lets the raw error propagate. The
// SDK is a development dependency, so it is imported only when this client
// connects, and a production image without dev dependencies never loads it.
// The connection is reused; after a failure it is discarded, so the next call
// reconnects instead of reusing a possibly dead transport. A discarded
// connection is closed when the last call that is using it ends.

import type { Client } from '@modelcontextprotocol/sdk/client/index.js';
import type {
  LocalClassifierClient,
  TransactionType,
} from './ai-provider.interface.js';

interface McpTextContent {
  type: string;
  text?: string;
}

interface Connection {
  client: Promise<Client>;
  calls: number; // calls that are using it now
  discarded: boolean;
}

export class McpClassifierClient implements LocalClassifierClient {
  private current: Connection | null = null;

  constructor(private readonly endpoint: string) {}

  async classify(request: {
    description: string;
    amount: number;
    type: TransactionType;
    timeoutMs: number;
    signal: AbortSignal;
  }): Promise<{ text: string }> {
    const connection = this.acquire();
    try {
      const client = await connection.client;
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
      this.discard(connection);
      throw error;
    } finally {
      connection.calls -= 1;
      this.closeIfUnused(connection);
    }
  }

  async close(): Promise<void> {
    const connection = this.current;
    if (!connection) return;
    this.discard(connection);
    await (await connection.client).close();
  }

  private acquire(): Connection {
    this.current ??= { client: this.connect(), calls: 0, discarded: false };
    this.current.calls += 1;
    return this.current;
  }

  // Only the connection that failed: a newer one may already be in use.
  private discard(connection: Connection): void {
    connection.discarded = true;
    if (this.current === connection) this.current = null;
  }

  // Best effort: a connection that never opened, or is already dead, may fail
  // to close, and that must not replace the error of the call.
  private closeIfUnused(connection: Connection): void {
    if (!connection.discarded || connection.calls > 0) return;
    void connection.client
      .then((client) => client.close())
      .catch(() => undefined);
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
