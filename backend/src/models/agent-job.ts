import { v4 as uuidv4 } from 'uuid';
import getDb from '../db';

export type AgentStage = 'plan' | 'execute' | 'deploy';
export type JobStatus = 'pending' | 'running' | 'done' | 'failed' | 'rate-limited';

export interface AgentJob {
  id: string;
  card_id: string;
  stage: AgentStage;
  status: JobStatus;
  prompt: string;
  output: string | null;
  error: string | null;
  retry_after: string | null;
  started_at: string | null;
  finished_at: string | null;
  created_at: string;
}

export function createJob(input: {
  card_id: string;
  stage: AgentStage;
  prompt: string;
}): AgentJob {
  const db = getDb();
  const now = new Date().toISOString();
  const job: AgentJob = {
    id: uuidv4(),
    card_id: input.card_id,
    stage: input.stage,
    status: 'pending',
    prompt: input.prompt,
    output: null,
    error: null,
    retry_after: null,
    started_at: null,
    finished_at: null,
    created_at: now,
  };

  db.prepare(
    'INSERT INTO agent_jobs (id, card_id, stage, status, prompt, output, error, retry_after, started_at, finished_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
  ).run(
    job.id,
    job.card_id,
    job.stage,
    job.status,
    job.prompt,
    null,
    null,
    null,
    null,
    null,
    job.created_at,
  );

  return job;
}

export function updateJob(id: string, updates: Partial<AgentJob>): AgentJob | undefined {
  const db = getDb();
  const existing = findJobById(id);
  if (!existing) return undefined;

  const updated = { ...existing, ...updates };
  db.prepare(
    'UPDATE agent_jobs SET status = ?, output = ?, error = ?, retry_after = ?, started_at = ?, finished_at = ? WHERE id = ?',
  ).run(
    updated.status,
    updated.output,
    updated.error,
    updated.retry_after,
    updated.started_at,
    updated.finished_at,
    id,
  );

  return updated;
}

export function findJobById(id: string): AgentJob | undefined {
  return getDb()
    .prepare('SELECT * FROM agent_jobs WHERE id = ?')
    .get(id) as AgentJob | undefined;
}

export function findLatestJobByCardAndStage(
  cardId: string,
  stage: AgentStage,
): AgentJob | undefined {
  return getDb()
    .prepare(
      'SELECT * FROM agent_jobs WHERE card_id = ? AND stage = ? ORDER BY created_at DESC LIMIT 1',
    )
    .get(cardId, stage) as AgentJob | undefined;
}

export function findJobsByCard(cardId: string): AgentJob[] {
  return getDb()
    .prepare('SELECT * FROM agent_jobs WHERE card_id = ? ORDER BY created_at DESC')
    .all(cardId) as AgentJob[];
}

export function findRateLimitedJobs(): AgentJob[] {
  return getDb()
    .prepare("SELECT * FROM agent_jobs WHERE status = 'rate-limited'")
    .all() as AgentJob[];
}
