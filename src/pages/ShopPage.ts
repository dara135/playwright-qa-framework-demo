import { type Locator, type Page, expect } from '@playwright/test';

export class ShopPage {
  readonly product: Locator;
  readonly quantity: Locator;
  readonly placeOrder: Locator;
  readonly orderError: Locator;
  readonly ordersTable: Locator;
  readonly signOut: Locator;

  constructor(private readonly page: Page) {
    const form = page.getByTestId('order-form');
    this.product = form.getByLabel('Product');
    this.quantity = form.getByLabel('Quantity');
    this.placeOrder = form.getByRole('button', { name: 'Place order' });
    this.orderError = form.getByRole('alert');
    this.ordersTable = page.getByRole('table', { name: 'My orders' });
    this.signOut = page.getByRole('button', { name: 'Sign out' });
  }

  /** Opens the shop already signed in, by putting an API token into localStorage (skips the login UI). */
  async openWithToken(token: string): Promise<void> {
    await this.page.addInitScript((t) => localStorage.setItem('token', t), token);
    await this.page.goto('/');
    await this.expectLoaded();
  }

  async expectLoaded(): Promise<void> {
    await expect(this.placeOrder).toBeVisible();
  }

  orderRow(id: number): Locator {
    return this.ordersTable.locator(`tr[data-order-id="${id}"]`);
  }

  async createOrder(productName: string, quantity: number): Promise<void> {
    const value = await this.product.locator('option', { hasText: productName }).getAttribute('value');
    await this.product.selectOption(value!);
    await this.quantity.fill(String(quantity));
    await this.placeOrder.click();
  }

  async cancelOrder(id: number): Promise<void> {
    await this.orderRow(id).getByRole('button', { name: 'Cancel' }).click();
  }

  async newestOrderId(): Promise<number> {
    const id = await this.ordersTable.locator('tbody tr').first().getAttribute('data-order-id');
    return Number(id);
  }
}
