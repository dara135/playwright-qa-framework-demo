import { test as base, expect } from '@playwright/test';
import { ApiClient } from '../api/ApiClient';
import { users } from '../data/users';
import { Db } from '../db/Db';
import { LoginPage } from '../pages/LoginPage';
import { ShopPage } from '../pages/ShopPage';

type Fixtures = {
  api: ApiClient;
  authedApi: ApiClient;
  token: string;
  loginPage: LoginPage;
  shopPage: ShopPage;
};

type WorkerFixtures = {
  db: Db;
};

export const test = base.extend<Fixtures, WorkerFixtures>({
  api: async ({ request }, use) => {
    await use(new ApiClient(request));
  },
  token: async ({ request }, use) => {
    await use(await new ApiClient(request).authenticate(users.demo));
  },
  authedApi: async ({ request, token }, use) => {
    await use(new ApiClient(request).withToken(token));
  },
  loginPage: async ({ page }, use) => {
    await use(new LoginPage(page));
  },
  shopPage: async ({ page }, use) => {
    await use(new ShopPage(page));
  },
  // One DB connection per worker: cheap and isolated between parallel workers.
  db: [
    async ({}, use) => {
      const db = await Db.connect();
      await use(db);
      await db.close();
    },
    { scope: 'worker' },
  ],
});

export { expect };
