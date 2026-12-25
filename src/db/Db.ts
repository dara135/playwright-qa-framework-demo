import { test } from '@playwright/test';
import pg from 'pg';

export const DATABASE_URL = process.env.DATABASE_URL ?? 'postgres://postgres:postgres@localhost:5433/orders';

/**
 * Read-only helper for verifying the state the UI or API left in PostgreSQL.
 * Tests use it as an independent oracle: the API could return 200 and still write wrong data.
 */
export class Db {
  private constructor(private readonly client: pg.Client) {}

  static async connect(): Promise<Db> {
    const client = new pg.Client({ connectionString: DATABASE_URL });
    await client.connect();
    return new Db(client);
  }

  async orderById(id: number): Promise<{ status: string; quantity: number; total: string; username: string } | undefined> {
    return test.step(`DB: select order ${id}`, async () => {
      const { rows } = await this.client.query(
        `SELECT o.status, o.quantity, o.total::text AS total, u.username
         FROM orders o JOIN users u ON u.id = o.user_id WHERE o.id = $1`,
        [id],
      );
      return rows[0];
    });
  }

  async productStock(productId: number): Promise<number> {
    return test.step(`DB: select stock of product ${productId}`, async () => {
      const { rows } = await this.client.query('SELECT stock FROM products WHERE id = $1', [productId]);
      return rows[0].stock;
    });
  }

  async ordersCount(productId: number): Promise<number> {
    const { rows } = await this.client.query('SELECT count(*)::int AS n FROM orders WHERE product_id = $1', [productId]);
    return rows[0].n;
  }

  async close(): Promise<void> {
    await this.client.end();
  }
}
