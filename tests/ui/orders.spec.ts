import { test, expect } from '../../src/fixtures';
import { products } from '../../src/data/products';

test.describe('Orders UI', () => {
  test.beforeEach(async ({ shopPage, token }) => {
    // Auth through the API, not the login form: faster and keeps UI tests focused.
    await shopPage.openWithToken(token);
  });

  test('placing an order shows it in the table with the right total', async ({ shopPage, db }) => {
    await shopPage.createOrder(products.keyboard.name, 2);

    const row = shopPage.ordersTable.locator('tbody tr').first();
    await expect(row).toContainText(products.keyboard.name);
    await expect(row).toContainText('$179.80');
    await expect(row).toContainText('NEW');

    const id = await shopPage.newestOrderId();
    expect((await db.orderById(id))?.total).toBe('179.80');
  });

  test('server-side validation error is shown to the user', async ({ shopPage }) => {
    // Bypass the browser's min/max hint to check the API validation message reaches the UI.
    await shopPage.quantity.evaluate((el) => el.removeAttribute('max'));
    await shopPage.createOrder(products.hub.name, 500);

    await expect(shopPage.orderError).toContainText('quantity an integer from 1 to 100');
  });
});
