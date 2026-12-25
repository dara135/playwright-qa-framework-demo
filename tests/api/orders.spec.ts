import { test, expect } from '../../src/fixtures';
import { ApiClient } from '../../src/api/ApiClient';
import { products } from '../../src/data/products';
import { users } from '../../src/data/users';
import { ErrorSchema, OrderSchema, ProductSchema } from '../../src/schemas/order';

test.describe('Orders API', () => {
  test('product catalogue matches the contract', async ({ api }) => {
    const response = await api.getProducts();

    expect(response.status()).toBe(200);
    const body = ProductSchema.array().min(1).parse(await response.json());
    expect(body.map((p) => p.name)).toContain(products.keyboard.name);
  });

  test('creating an order returns 201, a valid contract and is persisted in DB', async ({ authedApi, db }) => {
    const stockBefore = await db.productStock(products.hub.id);

    const response = await authedApi.createOrder({ productId: products.hub.id, quantity: 3 });

    expect(response.status()).toBe(201);
    const order = OrderSchema.parse(await response.json());
    expect(order).toMatchObject({ productId: products.hub.id, quantity: 3, status: 'NEW', total: 103.5 });

    await test.step('DB holds the same order and stock is reserved', async () => {
      expect(await db.orderById(order.id)).toEqual({ status: 'NEW', quantity: 3, total: '103.50', username: 'demo' });
      expect(await db.productStock(products.hub.id)).toBeLessThanOrEqual(stockBefore - 3);
    });
  });

  test('cancelling an order releases stock; a second cancel returns 409', async ({ authedApi, db }) => {
    const order = OrderSchema.parse(
      await (await authedApi.createOrder({ productId: products.headphones.id, quantity: 2 })).json(),
    );

    const cancel = await authedApi.cancelOrder(order.id);
    expect(cancel.status()).toBe(200);
    expect(OrderSchema.parse(await cancel.json()).status).toBe('CANCELLED');
    expect((await db.orderById(order.id))?.status).toBe('CANCELLED');

    const again = await authedApi.cancelOrder(order.id);
    expect(again.status()).toBe(409);
    expect(ErrorSchema.parse(await again.json()).error).toBe('Order is already cancelled');
  });

  // Boundary values and equivalence classes for quantity, plus type checks.
  const invalidOrders = [
    { name: 'quantity 0 (below min)', data: { productId: 1, quantity: 0 }, status: 400 },
    { name: 'quantity 101 (above max)', data: { productId: 1, quantity: 101 }, status: 400 },
    { name: 'negative quantity', data: { productId: 1, quantity: -5 }, status: 400 },
    { name: 'fractional quantity', data: { productId: 1, quantity: 1.5 }, status: 400 },
    { name: 'quantity as string', data: { productId: 1, quantity: '2' }, status: 400 },
    { name: 'missing productId', data: { productId: undefined, quantity: 1 }, status: 400 },
    { name: 'unknown product', data: { productId: 99999, quantity: 1 }, status: 404 },
  ];

  for (const { name, data, status } of invalidOrders) {
    test(`rejects order: ${name}`, async ({ authedApi }) => {
      const response = await authedApi.createOrder(data);

      expect(response.status()).toBe(status);
      ErrorSchema.parse(await response.json());
    });
  }

  for (const quantity of [1, 100]) {
    test(`accepts boundary quantity ${quantity}`, async ({ authedApi }) => {
      const response = await authedApi.createOrder({ productId: products.keyboard.id, quantity });

      expect(response.status()).toBe(201);
    });
  }

  test('a user cannot read or cancel another user\'s order (IDOR)', async ({ authedApi, playwright, baseURL }) => {
    const order = OrderSchema.parse(await (await authedApi.createOrder({ productId: 1, quantity: 1 })).json());

    const otherContext = await playwright.request.newContext({ baseURL });
    const other = new ApiClient(otherContext);
    await other.authenticate(users.qa);

    expect((await other.getOrder(order.id)).status()).toBe(404);
    expect((await other.cancelOrder(order.id)).status()).toBe(404);
    await otherContext.dispose();
  });

  test('parallel orders never oversell limited stock', async ({ authedApi, db }) => {
    // 3 items in stock, 10 concurrent requests for 1 item each: exactly 3 must succeed.
    const responses = await Promise.all(
      Array.from({ length: 10 }, () => authedApi.createOrder({ productId: products.limitedMug.id, quantity: 1 })),
    );
    const statuses = responses.map((r) => r.status()).sort();

    expect(statuses.filter((s) => s === 201)).toHaveLength(products.limitedMug.stock);
    expect(statuses.filter((s) => s === 409)).toHaveLength(10 - products.limitedMug.stock);
    expect(await db.productStock(products.limitedMug.id)).toBe(0);
  });
});
