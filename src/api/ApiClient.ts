import { type APIRequestContext, type APIResponse, test } from '@playwright/test';
import type { Credentials } from '../data/users';

export type NewOrder = { productId: unknown; quantity: unknown };

/**
 * Thin typed wrapper over Playwright's APIRequestContext.
 * Methods return raw APIResponse so tests can assert status codes and bodies,
 * and each call is reported as a step in the Playwright and Allure reports.
 */
export class ApiClient {
  private token?: string;

  constructor(private readonly request: APIRequestContext) {}

  private headers(): Record<string, string> {
    return this.token ? { Authorization: `Bearer ${this.token}` } : {};
  }

  async login(credentials: Credentials): Promise<APIResponse> {
    return test.step(`POST /api/auth/login as ${credentials.username}`, async () => {
      const response = await this.request.post('/api/auth/login', { data: credentials });
      if (response.ok()) this.token = (await response.json()).token;
      return response;
    });
  }

  async authenticate(credentials: Credentials): Promise<string> {
    const response = await this.login(credentials);
    if (!response.ok()) throw new Error(`Login failed with ${response.status()}`);
    return this.token!;
  }

  withToken(token: string | undefined): this {
    this.token = token;
    return this;
  }

  getProducts(): Promise<APIResponse> {
    return test.step('GET /api/products', () => this.request.get('/api/products'));
  }

  getOrders(): Promise<APIResponse> {
    return test.step('GET /api/orders', () => this.request.get('/api/orders', { headers: this.headers() }));
  }

  getOrder(id: number | string): Promise<APIResponse> {
    return test.step(`GET /api/orders/${id}`, () =>
      this.request.get(`/api/orders/${id}`, { headers: this.headers() }),
    );
  }

  createOrder(order: NewOrder): Promise<APIResponse> {
    return test.step(`POST /api/orders ${JSON.stringify(order)}`, () =>
      this.request.post('/api/orders', { data: order, headers: this.headers() }),
    );
  }

  cancelOrder(id: number | string): Promise<APIResponse> {
    return test.step(`POST /api/orders/${id}/cancel`, () =>
      this.request.post(`/api/orders/${id}/cancel`, { headers: this.headers() }),
    );
  }
}
