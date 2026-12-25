import express, { type NextFunction, type Request, type Response } from 'express';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pool } from './db.js';

// In-memory sessions are enough for a demo system under test.
const sessions = new Map<string, number>();

type AuthedRequest = Request & { userId?: number };

function auth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const token = req.header('authorization')?.replace(/^Bearer /, '');
  const userId = token ? sessions.get(token) : undefined;
  if (!userId) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }
  req.userId = userId;
  next();
}

function toOrder(row: Record<string, unknown>) {
  return {
    id: row.id,
    productId: row.product_id,
    productName: row.product_name,
    quantity: row.quantity,
    total: Number(row.total),
    status: row.status,
    createdAt: (row.created_at as Date).toISOString(),
  };
}

const ORDER_SELECT = `
  SELECT o.*, p.name AS product_name
  FROM orders o JOIN products p ON p.id = o.product_id`;

export function createApp() {
  const app = express();
  app.use(express.json());
  app.use(express.static(path.join(path.dirname(fileURLToPath(import.meta.url)), 'public')));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.post('/api/auth/login', async (req, res) => {
    const { username, password } = req.body ?? {};
    if (typeof username !== 'string' || typeof password !== 'string') {
      res.status(400).json({ error: 'username and password are required' });
      return;
    }
    const { rows } = await pool.query('SELECT id FROM users WHERE username = $1 AND password = $2', [
      username,
      password,
    ]);
    if (rows.length === 0) {
      res.status(401).json({ error: 'Invalid credentials' });
      return;
    }
    const token = randomUUID();
    sessions.set(token, rows[0].id);
    res.json({ token });
  });

  app.get('/api/products', async (_req, res) => {
    const { rows } = await pool.query('SELECT id, name, price, stock FROM products ORDER BY id');
    res.json(rows.map((r) => ({ ...r, price: Number(r.price) })));
  });

  app.get('/api/orders', auth, async (req: AuthedRequest, res) => {
    const { rows } = await pool.query(`${ORDER_SELECT} WHERE o.user_id = $1 ORDER BY o.id DESC`, [req.userId]);
    res.json(rows.map(toOrder));
  });

  app.get('/api/orders/:id', auth, async (req: AuthedRequest, res) => {
    const { rows } = await pool.query(`${ORDER_SELECT} WHERE o.id = $1 AND o.user_id = $2`, [
      Number(req.params.id) || 0,
      req.userId,
    ]);
    if (rows.length === 0) {
      res.status(404).json({ error: 'Order not found' });
      return;
    }
    res.json(toOrder(rows[0]));
  });

  app.post('/api/orders', auth, async (req: AuthedRequest, res) => {
    const { productId, quantity } = req.body ?? {};
    if (!Number.isInteger(productId) || !Number.isInteger(quantity) || quantity < 1 || quantity > 100) {
      res.status(400).json({ error: 'productId must be an integer and quantity an integer from 1 to 100' });
      return;
    }
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      // Row lock prevents overselling when orders for the same product arrive in parallel.
      const product = await client.query('SELECT price, stock FROM products WHERE id = $1 FOR UPDATE', [productId]);
      if (product.rows.length === 0) {
        await client.query('ROLLBACK');
        res.status(404).json({ error: 'Product not found' });
        return;
      }
      if (product.rows[0].stock < quantity) {
        await client.query('ROLLBACK');
        res.status(409).json({ error: 'Not enough stock' });
        return;
      }
      await client.query('UPDATE products SET stock = stock - $1 WHERE id = $2', [quantity, productId]);
      const inserted = await client.query(
        `INSERT INTO orders (user_id, product_id, quantity, total, status)
         VALUES ($1, $2, $3, $4, 'NEW') RETURNING id`,
        [req.userId, productId, quantity, (Number(product.rows[0].price) * quantity).toFixed(2)],
      );
      await client.query('COMMIT');
      const { rows } = await pool.query(`${ORDER_SELECT} WHERE o.id = $1`, [inserted.rows[0].id]);
      res.status(201).json(toOrder(rows[0]));
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  });

  app.post('/api/orders/:id/cancel', auth, async (req: AuthedRequest, res) => {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const { rows } = await client.query(
        'SELECT product_id, quantity, status FROM orders WHERE id = $1 AND user_id = $2 FOR UPDATE',
        [Number(req.params.id) || 0, req.userId],
      );
      if (rows.length === 0) {
        await client.query('ROLLBACK');
        res.status(404).json({ error: 'Order not found' });
        return;
      }
      if (rows[0].status === 'CANCELLED') {
        await client.query('ROLLBACK');
        res.status(409).json({ error: 'Order is already cancelled' });
        return;
      }
      await client.query("UPDATE orders SET status = 'CANCELLED' WHERE id = $1", [req.params.id]);
      await client.query('UPDATE products SET stock = stock + $1 WHERE id = $2', [rows[0].quantity, rows[0].product_id]);
      await client.query('COMMIT');
      const updated = await pool.query(`${ORDER_SELECT} WHERE o.id = $1`, [req.params.id]);
      res.json(toOrder(updated.rows[0]));
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  });

  return app;
}
