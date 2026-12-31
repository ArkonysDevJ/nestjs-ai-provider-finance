import { HttpException, type ExecutionContext } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { GENERIC_MESSAGES } from '../errors/map-error.js';
import { SupabaseAuthGuard } from './supabase-auth.guard.js';

type AuthAnswer = {
  data: { user: { id: string; email?: string } | null };
  error: { status?: number; message: string } | null;
};

function run(answer: AuthAnswer) {
  const guard = new SupabaseAuthGuard(
    new ConfigService({
      SUPABASE_URL: 'http://127.0.0.1:9',
      SUPABASE_ANON_KEY: 'key',
    }),
  );
  Object.assign(guard, {
    authClient: { auth: { getUser: async () => answer } },
  });
  const request: Record<string, unknown> = {
    headers: { authorization: 'Bearer token' },
  };
  const context = {
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
  return { request, result: guard.canActivate(context) };
}

const failing = (status: number | undefined): AuthAnswer => ({
  data: { user: null },
  error: { status, message: 'raw message of Auth' },
});

async function errorOf(status: number | undefined): Promise<HttpException> {
  try {
    await run(failing(status)).result;
  } catch (error) {
    if (error instanceof HttpException) return error;
    throw error;
  }
  throw new Error('the guard let the request through');
}

describe('SupabaseAuthGuard', () => {
  it.each([undefined, 0, 429, 500, 502, 503, 504])(
    '005 AC-7: Auth not available (status %p) is a 503 with a generic message',
    async (status) => {
      const error = await errorOf(status);
      expect(error.getStatus()).toBe(503);
      expect(error.message).toBe(GENERIC_MESSAGES.unavailable);
    },
  );

  it.each([400, 401, 403, 404])(
    '005 AC-7: a token that Auth refuses (status %p) is a 401',
    async (status) => {
      const error = await errorOf(status);
      expect(error.getStatus()).toBe(401);
      expect(error.message).not.toContain('raw message');
    },
  );

  it('a valid token sets the user of the request', async () => {
    const { request, result } = run({
      data: { user: { id: 'user-1', email: 'a@example.com' } },
      error: null,
    });
    await expect(result).resolves.toBe(true);
    expect(request.user).toEqual({ id: 'user-1', email: 'a@example.com' });
  });
});
