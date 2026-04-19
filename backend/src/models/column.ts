import getDb from '../db';

export interface Column {
  id: string;
  name: string;
  wip_limit: number;
  position: number;
  agent_stage: string | null;
}

export function findAllColumns(): Column[] {
  return getDb().prepare('SELECT * FROM columns ORDER BY position ASC').all() as Column[];
}

export function findColumnById(id: string): Column | undefined {
  return getDb().prepare('SELECT * FROM columns WHERE id = ?').get(id) as Column | undefined;
}
