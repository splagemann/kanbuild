import { AgentJob, AgentStage, JobStatus, createJob, updateJob } from '../models/agent-job';
import { updateCard } from '../models/card';
import { findLatestJobByCardAndStage } from '../models/agent-job';
import { broadcast } from '../api/websocket';
import { runAgent } from './agent-runner';
import { log } from '../middleware/logger';
import { CardWithJob } from './board.service';

// Per-stage queues of pending job IDs
const queues: Record<AgentStage, string[]> = {
  plan: [],
  execute: [],
  deploy: [],
};

const running: Record<AgentStage, boolean> = {
  plan: false,
  execute: false,
  deploy: false,
};

function buildPrompt(stage: AgentStage, card: CardWithJob): string {
  const base = `${card.title}\n\n${card.description}`.trim();

  if (stage === 'plan') {
    return `You are a senior product manager. Plan this feature:\n\n${base}`;
  }

  if (stage === 'execute') {
    const planJob = findLatestJobByCardAndStage(card.id, 'plan');
    const planOutput = planJob?.output ?? '(no plan available)';
    return `You are a senior software engineer. Implement this feature according to the plan.\n\nFeature:\n${base}\n\nPlan:\n${planOutput}`;
  }

  if (stage === 'deploy') {
    const execJob = findLatestJobByCardAndStage(card.id, 'execute');
    const execOutput = execJob?.output ?? '(no implementation available)';
    return `You are a DevOps engineer. Deploy this feature.\n\nFeature:\n${base}\n\nImplementation:\n${execOutput}`;
  }

  return base;
}

export async function enqueueAgentJobForCard(
  card: CardWithJob,
  stage: AgentStage,
): Promise<void> {
  const prompt = buildPrompt(stage, card);
  const job = createJob({ card_id: card.id, stage, prompt });

  log('info', 'job-queue', { message: 'Job enqueued', job_id: job.id, card_id: card.id, stage });

  queues[stage].push(job.id);
  processQueue(stage);
}

export function reEnqueueJob(job: AgentJob): void {
  log('info', 'job-queue', { message: 'Re-enqueueing rate-limited job', job_id: job.id });
  queues[job.stage].push(job.id);
  processQueue(job.stage);
}

async function processQueue(stage: AgentStage): Promise<void> {
  if (running[stage]) return;
  const jobId = queues[stage].shift();
  if (!jobId) return;

  running[stage] = true;

  try {
    await runAgent(jobId, (chunk) => {
      broadcast('agent:job_output', { job_id: jobId, chunk });
    });
  } finally {
    running[stage] = false;
    // Process next job in queue
    processQueue(stage);
  }
}
