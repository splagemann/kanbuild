import Database from 'better-sqlite3';
import { readFileSync } from 'fs';
import { join } from 'path';

let db: Database.Database;

export function getDb(): Database.Database {
  if (!db) {
    throw new Error('Database not initialised. Call initDb() first.');
  }
  return db;
}

export function initDb(dbPath: string): Database.Database {
  db = new Database(dbPath);

  // Enable WAL mode for better concurrent read performance
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');

  // Run schema
  const schema = readFileSync(join(__dirname, 'schema.sql'), 'utf-8');
  db.exec(schema);

  // Seed columns if not present
  const colCount = (db.prepare('SELECT COUNT(*) as n FROM columns').get() as { n: number }).n;
  if (colCount === 0) {
    const insert = db.prepare(
      'INSERT INTO columns (id, name, wip_limit, position, agent_stage) VALUES (?, ?, ?, ?, ?)',
    );
    const seedColumns = db.transaction(() => {
      insert.run('ideas', 'Ideas', 0, 0, null);
      insert.run('plan', 'Plan', 1, 1, 'plan');
      insert.run('execute', 'Execute', 1, 2, 'execute');
      insert.run('deploy', 'Deploy', 1, 3, 'deploy');
    });
    seedColumns();
  }

  // Seed rate_limit_state singleton if not present
  const rlCount = (
    db.prepare('SELECT COUNT(*) as n FROM rate_limit_state').get() as { n: number }
  ).n;
  if (rlCount === 0) {
    db.prepare(
      'INSERT INTO rate_limit_state (id, session_limit_until, weekly_limit_until, updated_at) VALUES (1, NULL, NULL, ?)',
    ).run(new Date().toISOString());
  }

  return db;
}

export default getDb;
