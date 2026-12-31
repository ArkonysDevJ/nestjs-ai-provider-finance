import 'reflect-metadata';
import type { ExecutionContext } from '@nestjs/common';
import type { ThrottlerModuleOptions } from '@nestjs/throttler';

// @nestjs/throttler is CommonJS and requires the ES modules of Nest, which Jest
// refuses inside a cycle. Loading Nest first, in order, avoids it.
async function load() {
  await import('@nestjs/common');
  const { Reflector } = await import('@nestjs/core');
  const { ConfigService } = await import('@nestjs/config');
  const throttler = await import('@nestjs/throttler');
  const { TransactionsModule } =
    await import('../../transactions/transactions.module.js');
  const { TransactionsController } =
    await import('../../transactions/transactions.controller.js');
  const { UserThrottlerGuard } = await import('./user-throttler.guard.js');
  return {
    ...throttler,
    Reflector,
    ConfigService,
    TransactionsModule,
    TransactionsController,
    UserThrottlerGuard,
  };
}
type Loaded = Awaited<ReturnType<typeof load>>;

// The options the module really registers, not a copy of them.
function registeredOptions({
  ThrottlerModule,
  TransactionsModule,
}: Loaded): ThrottlerModuleOptions {
  const imports = Reflect.getMetadata('imports', TransactionsModule) as Array<{
    module?: unknown;
    providers?: Array<{ provide: unknown; useValue?: ThrottlerModuleOptions }>;
  }>;
  const throttler = imports.find((item) => item.module === ThrottlerModule);
  const options = throttler?.providers?.find((item) => item.useValue)?.useValue;
  if (!options) throw new Error('throttler options not found');
  return options;
}

function contextFor(
  { TransactionsController }: Loaded,
  userId: string,
  sent: Map<string, unknown>,
) {
  const request = { headers: {}, ip: '127.0.0.1', user: { id: userId } };
  const reply = {
    header: (name: string, value: unknown) => sent.set(name, value),
  };
  return {
    getClass: () => TransactionsController,
    getHandler: () => TransactionsController.prototype.create,
    switchToHttp: () => ({
      getRequest: () => request,
      getResponse: () => reply,
    }),
  } as unknown as ExecutionContext;
}

describe('UserThrottlerGuard', () => {
  it('007 AC-6: the 429 of the per-user limit carries the standard Retry-After', async () => {
    const nest = await load();
    const storage = new nest.ThrottlerStorageService();
    const guard = new nest.UserThrottlerGuard(
      registeredOptions(nest),
      storage,
      new nest.Reflector(),
    );
    Object.assign(guard, { config: new nest.ConfigService({}) });
    await guard.onModuleInit();

    for (let i = 0; i < 20; i += 1) {
      await expect(
        guard.canActivate(contextFor(nest, 'user-1', new Map())),
      ).resolves.toBe(true);
    }
    const sent = new Map<string, unknown>();
    await expect(
      guard.canActivate(contextFor(nest, 'user-1', sent)),
    ).rejects.toMatchObject({ status: 429 });
    expect([...sent.keys()]).toEqual(['Retry-After']);
    expect(sent.get('Retry-After')).toBeGreaterThan(0);
    expect(sent.get('Retry-After')).toBeLessThanOrEqual(300);

    // Another user is not affected.
    await expect(
      guard.canActivate(contextFor(nest, 'user-2', new Map())),
    ).resolves.toBe(true);
    storage.onApplicationShutdown();
  });
});
