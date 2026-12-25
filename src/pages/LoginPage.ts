import { type Locator, type Page, expect } from '@playwright/test';
import type { Credentials } from '../data/users';

export class LoginPage {
  readonly username: Locator;
  readonly password: Locator;
  readonly submit: Locator;
  readonly error: Locator;

  constructor(private readonly page: Page) {
    const form = page.getByTestId('login-form');
    this.username = form.getByLabel('Username');
    this.password = form.getByLabel('Password');
    this.submit = form.getByRole('button', { name: 'Sign in' });
    this.error = form.getByRole('alert');
  }

  async open(): Promise<void> {
    await this.page.goto('/');
    await expect(this.submit).toBeVisible();
  }

  async login({ username, password }: Credentials): Promise<void> {
    await this.username.fill(username);
    await this.password.fill(password);
    await this.submit.click();
  }
}
