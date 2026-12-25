import { test, expect } from '../../src/fixtures';
import { products } from '../../src/data/products';
import { OrderSchema } from '../../src/schemas/order';

/**
 * Hybrid scenario: test data is prepared through the API (fast, stable),
 * the business action happens in the UI, and the result is checked in both API and DB.
 */
test('order created via API is cancelled in UI and the cancellation is persisted', async ({
  authedApi,
  shopPage,
  db,
  token,
}) => {
  const order = await test.step('Arrange: create order via API', async () =>
    OrderSchema.parse(await (await authedApi.createOrder({ productId: products.headphones.id, quantity: 1 })).json()),
  );

  await test.step('Act: cancel the order in UI', async () => {
    await shopPage.openWithToken(token);
    await expect(shopPage.orderRow(order.id)).toContainText('NEW');
    await shopPage.cancelOrder(order.id);
    await expect(shopPage.orderRow(order.id)).toContainText('CANCELLED');
    await expect(shopPage.orderRow(order.id).getByRole('button', { name: 'Cancel' })).toHaveCount(0);
  });

  await test.step('Assert: API and DB agree on the final state', async () => {
    const fromApi = OrderSchema.parse(await (await authedApi.getOrder(order.id)).json());
    expect(fromApi.status).toBe('CANCELLED');
    expect((await db.orderById(order.id))?.status).toBe('CANCELLED');
  });
});
