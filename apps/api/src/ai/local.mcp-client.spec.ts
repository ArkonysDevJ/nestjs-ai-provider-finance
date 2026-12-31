import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { McpClassifierClient } from './local.mcp-client.js';

// The SDK client is replaced at its three entry points, so no server is needed:
// what is tested is which connections are opened and which ones are closed.
type Outcome = { fails: boolean; afterMs: number };

const original = {
  connect: Client.prototype.connect,
  callTool: Client.prototype.callTool,
  close: Client.prototype.close,
};
let opened: Client[] = [];
let closed: Client[] = [];
let running = new Map<Client, number>();
let closedWhileRunning = false;
let outcomes: Outcome[] = [];

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

beforeEach(() => {
  opened = [];
  closed = [];
  running = new Map();
  closedWhileRunning = false;
  outcomes = [];
  Client.prototype.connect = async function (this: Client) {
    opened.push(this);
  };
  Client.prototype.close = async function (this: Client) {
    if (running.get(this)) closedWhileRunning = true;
    closed.push(this);
  };
  Client.prototype.callTool = async function (this: Client) {
    const outcome = outcomes.shift() ?? { fails: false, afterMs: 0 };
    running.set(this, (running.get(this) ?? 0) + 1);
    await wait(outcome.afterMs);
    running.set(this, (running.get(this) ?? 0) - 1);
    if (outcome.fails) throw new Error('call failed');
    return { content: [{ type: 'text', text: 'Otros' }] };
  };
});

afterEach(() => {
  Object.assign(Client.prototype, original);
});

function classify(client: McpClassifierClient): Promise<string> {
  return client
    .classify({
      description: 'taxi',
      amount: 1,
      type: 'expense',
      timeoutMs: 1000,
      signal: new AbortController().signal,
    })
    .then(
      () => 'ok',
      (error: Error) => error.message,
    );
}

const newClient = () => new McpClassifierClient('http://127.0.0.1:9/mcp');

describe('McpClassifierClient connections', () => {
  it('reuses one connection while the calls succeed', async () => {
    const client = newClient();
    await Promise.all([classify(client), classify(client)]);
    await classify(client);
    expect(opened).toHaveLength(1);
    expect(closed).toHaveLength(0);
  });

  it('closes the connection of a failed call and reconnects', async () => {
    const client = newClient();
    outcomes = [{ fails: true, afterMs: 0 }];
    expect(await classify(client)).toBe('call failed');
    expect(await classify(client)).toBe('ok');
    expect(opened).toHaveLength(2);
    expect(closed).toEqual([opened[0]]);
  });

  it('closes the connection once when two calls on it fail', async () => {
    const client = newClient();
    outcomes = [
      { fails: true, afterMs: 5 },
      { fails: true, afterMs: 30 },
    ];
    await Promise.all([classify(client), classify(client)]);
    await wait(0);
    expect(closed).toEqual([opened[0]]);
  });

  it('waits for a call that is still running before it closes', async () => {
    const client = newClient();
    outcomes = [
      { fails: true, afterMs: 5 },
      { fails: false, afterMs: 30 },
    ];
    expect(await Promise.all([classify(client), classify(client)])).toEqual([
      'call failed',
      'ok',
    ]);
    await wait(0);
    expect(closed).toEqual([opened[0]]);
    expect(closedWhileRunning).toBe(false);
  });

  it('a late failure does not discard the connection that replaced it', async () => {
    const client = newClient();
    outcomes = [
      { fails: true, afterMs: 5 },
      { fails: true, afterMs: 40 },
    ];
    const both = [classify(client), classify(client)];
    await both[0];
    await classify(client);
    await both[1];
    await classify(client);
    expect(opened).toHaveLength(2);
    expect(closed).toEqual([opened[0]]);
  });

  it('a connection that cannot be opened is tried again', async () => {
    const client = newClient();
    const connect = Client.prototype.connect;
    Client.prototype.connect = async () => {
      throw new Error('refused');
    };
    expect(await classify(client)).toBe('refused');
    Client.prototype.connect = connect;
    expect(await classify(client)).toBe('ok');
  });
});
