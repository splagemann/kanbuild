import { v4 as uuidv4 } from 'uuid';
import getDb from '../db';

export type CardStatus = 'idle' | 'running' | 'done' | 'failed' | 'rate-limited';

export interface Card {
  id: string;
  title: string;
  description: string;
  column_id: string;
  position: number;
  status: CardStatus;
  created_at: string;
  updated_at: string;
}

export interface CreateCardInput {
  title: string;
  description?: string;
}

export interface UpdateCardInput {
  title?: string;
  description?: string;
  status?: CardStatus;
}

export function findCardById(id: string): Card | undefined {
  return getDb().prepare('SELECT * FROM cards WHERE id = ?').get(id) as Card | undefined;
}

export function findCardsByColumn(columnId: string): Card[] {
  return getDb()
    .prepare('SELECT * FROM cards WHERE column_id = ? ORDER BY position ASC')
    .all(columnId) as Card[];
}

export function countActiveCardsInColumn(columnId: string): number {
  const row = getDb()
    .prepare(
      "SELECT COUNT(*) as n FROM cards WHERE column_id = ? AND status NOT IN ('done', 'idle')",
    )
    .get(columnId) as { n: number };
  return row.n;
}

export function createCard(input: CreateCardInput): Card {
  const db = getDb();
  const now = new Date().toISOString();
  const maxPos = db
    .prepare("SELECT COALESCE(MAX(position), -1) as m FROM cards WHERE column_id = 'ideas'")
    .get() as { m: number };

  const card: Card = {
    id: uuidv4(),
    title: input.title,
    description: input.description ?? '',
    column_id: 'ideas',
    position: maxPos.m + 1,
    status: 'idle',
    created_at: now,
    updated_at: now,
  };

  db.prepare(
    'INSERT INTO cards (id, title, description, column_id, position, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
  ).run(
    card.id,
    card.title,
    card.description,
    card.column_id,
    card.position,
    card.status,
    card.created_at,
    card.updated_at,
  );

  return card;
}

export function updateCard(id: string, input: UpdateCardInput): Card | undefined {
  const db = getDb();
  const existing = findCardById(id);
  if (!existing) return undefined;

  const updated: Card = {
    ...existing,
    title: input.title ?? existing.title,
    description: input.description ?? existing.description,
    status: input.status ?? existing.status,
    updated_at: new Date().toISOString(),
  };

  db.prepare(
    'UPDATE cards SET title = ?, description = ?, status = ?, updated_at = ? WHERE id = ?',
  ).run(updated.title, updated.description, updated.status, updated.updated_at, id);

  return updated;
}

export function moveCardToColumn(
  id: string,
  columnId: string,
  position: number,
): Card | undefined {
  const db = getDb();
  const existing = findCardById(id);
  if (!existing) return undefined;

  const now = new Date().toISOString();
  db.prepare(
    'UPDATE cards SET column_id = ?, position = ?, updated_at = ? WHERE id = ?',
  ).run(columnId, position, now, id);

  return findCardById(id);
}

export function deleteCard(id: string): boolean {
  const result = getDb().prepare('DELETE FROM cards WHERE id = ?').run(id);
  return result.changes > 0;
}
