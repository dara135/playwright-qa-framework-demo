// Seeded test accounts of the demo system under test (see app/db.ts).
export const users = {
  demo: { username: 'demo', password: 'demo123' },
  qa: { username: 'qa', password: 'qa123' },
} as const;

export type Credentials = { username: string; password: string };
