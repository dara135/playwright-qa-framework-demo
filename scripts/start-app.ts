/**
 * Starts the system under test: PostgreSQL (embedded, unless DATABASE_URL is given,
 * as in CI where a postgres service container is used), schema + seed data, HTTP server.
 */
import { createApp } from '../app/server.js';

const PORT = Number(process.env.PORT ?? 3000);

async function startEmbeddedPostgres(): Promise<() => Promise<void>> {
  const { default: EmbeddedPostgres } = await import('embedded-postgres');
  const { rm } = await import('node:fs/promises');
  // A previous run that was killed hard may leave its data dir behind; always start clean.
  await rm('.pgdata', { recursive: true, force: true });
  const pg = new EmbeddedPostgres({
    databaseDir: '.pgdata',
    user: 'postgres',
    password: 'postgres',
    port: 5433,
    persistent: false,
    onLog: () => {},
  });
  await pg.initialise();
  await pg.start();
  await pg.createDatabase('orders');
  return () => pg.stop();
}

const stopDb = process.env.DATABASE_URL ? async () => {} : await startEmbeddedPostgres();
const { migrateAndSeed, pool } = await import('../app/db.js');
await migrateAndSeed();

const server = createApp().listen(PORT, () => {
  console.log(`System under test is running on http://localhost:${PORT}`);
});

async function shutdown(): Promise<void> {
  server.close();
  await pool.end();
  await stopDb();
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
