import { test, expect } from '../../src/fixtures';
import { users } from '../../src/data/users';

test.describe('Login UI', () => {
  test.beforeEach(async ({ loginPage }) => {
    await loginPage.open();
  });

  test('user signs in and sees the shop', async ({ loginPage, shopPage }) => {
    await loginPage.login(users.demo);

    await shopPage.expectLoaded();
    await expect(loginPage.submit).toBeHidden();
  });

  test('wrong password shows an error and keeps the user on the login form', async ({ loginPage, page }) => {
    await loginPage.login({ username: users.demo.username, password: 'wrong' });

    await expect(loginPage.error).toHaveText('Invalid credentials');
    await expect(loginPage.submit).toBeVisible();
    expect(await page.evaluate(() => localStorage.getItem('token'))).toBeNull();
  });

  test('session survives a page reload and ends on sign out', async ({ loginPage, shopPage, page }) => {
    await loginPage.login(users.demo);
    await shopPage.expectLoaded();

    await page.reload();
    await shopPage.expectLoaded();

    await shopPage.signOut.click();
    await expect(loginPage.submit).toBeVisible();
  });
});
