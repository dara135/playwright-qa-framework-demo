import pg from 'pg';

export const DEFAULT_DATABASE_URL = 'postgres://postgres:postgres@localhost:5433/orders';

export function databaseUrl(): string {
  return process.env.DATABASE_URL ?? DEFAULT_DATABASE_URL;
}

export const pool = new pg.Pool({ connectionString: databaseUrl() });

export async function migrateAndSeed(): Promise<void> {
  await pool.query(`
    DROP TABLE IF EXISTS orders, products, users CASCADE;
    CREATE TABLE users (
      id SERIAL PRIMARY KEY,
      username TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL
    );
    CREATE TABLE products (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      price NUMERIC(10, 2) NOT NULL CHECK (price > 0),
      stock INT NOT NULL CHECK (stock >= 0)
    );
    CREATE TABLE orders (
      id SERIAL PRIMARY KEY,
      user_id INT NOT NULL REFERENCES users(id),
      product_id INT NOT NULL REFERENCES products(id),
      quantity INT NOT NULL CHECK (quantity BETWEEN 1 AND 100),
      total NUMERIC(10, 2) NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('NEW', 'CANCELLED')),
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    INSERT INTO users (username, password) VALUES ('demo', 'demo123'), ('qa', 'qa123');
    INSERT INTO products (name, price, stock) VALUES
      ('Mechanical keyboard', 89.90, 1000),
      ('USB-C hub', 34.50, 1000),
      ('Noise cancelling headphones', 199.00, 1000),
      ('Limited edition mug', 12.00, 3);
  `);
}
