export type CardStatus = 'idle' | 'running' | 'done' | 'failed' | 'rate-limited';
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

export interface Card {
  id: string;
  title: string;
  description: string;
  column_id: string;
  position: number;
  status: CardStatus;
  created_at: string;
  updated_at: string;
  latest_job: AgentJob | null;
}

export interface Column {
  id: string;
  name: string;
  wip_limit: number;
  position: number;
  agent_stage: string | null;
  cards: Card[];
}

export interface BoardState {
  columns: Column[];
}

// WebSocket event types
export type WsEventType =
  | 'board:snapshot'
  | 'board:card_created'
  | 'board:card_updated'
  | 'board:card_deleted'
  | 'board:card_moved'
  | 'agent:job_started'
  | 'agent:job_output'
  | 'agent:job_completed'
  | 'agent:job_failed'
  | 'agent:rate_limited'
  | 'agent:job_retrying'
  | 'server:pong';

export interface WsEvent<T = unknown> {
  type: WsEventType;
  payload: T;
}

export interface WipLimitError {
  error: string;
  message: string;
  column_id: string;
  wip_limit: number;
  current_count: number;
}
