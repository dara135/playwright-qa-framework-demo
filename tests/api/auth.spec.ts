import { test, expect } from '../../src/fixtures';
import { users } from '../../src/data/users';
import { ErrorSchema } from '../../src/schemas/order';

test.describe('Auth API', () => {
  test('valid credentials return a session token', async ({ api }) => {
    const response = await api.login(users.demo);

    expect(response.status()).toBe(200);
    expect((await response.json()).token).toMatch(/^[0-9a-f-]{36}$/);
  });

  const invalid = [
    { name: 'wrong password', body: { username: 'demo', password: 'wrong' }, status: 401 },
    { name: 'unknown user', body: { username: 'nobody', password: 'demo123' }, status: 401 },
    { name: 'empty password', body: { username: 'demo', password: '' }, status: 401 },
    { name: 'SQL injection attempt', body: { username: "demo' OR '1'='1", password: "x' OR '1'='1" }, status: 401 },
  ];

  for (const { name, body, status } of invalid) {
    test(`rejects login: ${name}`, async ({ api }) => {
      const response = await api.login(body);

      expect(response.status()).toBe(status);
      ErrorSchema.parse(await response.json());
    });
  }

  test('protected endpoints require a token', async ({ api }) => {
    const response = await api.withToken(undefined).getOrders();

    expect(response.status()).toBe(401);
  });

  test('a forged token is rejected', async ({ api }) => {
    const response = await api.withToken('00000000-0000-0000-0000-000000000000').getOrders();

    expect(response.status()).toBe(401);
  });
});
