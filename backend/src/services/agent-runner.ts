import { spawn } from 'child_process';
import { findJobById, updateJob } from '../models/agent-job';
import { updateCard } from '../models/card';
import { broadcast } from '../api/websocket';
import { handleRateLimitExit } from './rate-limiter';
import { log } from '../middleware/logger';

const CLAUDE_BIN = process.env.CLAUDE_BIN ?? 'claude';
const AGENT_WORKING_DIR = process.env.AGENT_WORKING_DIR ?? process.cwd();

export async function runAgent(
  jobId: string,
  onChunk: (chunk: string) => void,
): Promise<void> {
  const job = findJobById(jobId);
  if (!job) {
    log('error', 'agent-runner', { message: 'Job not found', job_id: jobId });
    return;
  }

  // Mark job as running
  const startedAt = new Date().toISOString();
  updateJob(jobId, { status: 'running', started_at: startedAt });
  updateCard(job.card_id, { status: 'running' });

  broadcast('agent:job_started', {
    job: { id: jobId, card_id: job.card_id, stage: job.stage, status: 'running', started_at: startedAt },
  });

  log('info', 'agent-runner', { message: 'Spawning agent', job_id: jobId, stage: job.stage, card_id: job.card_id });

  return new Promise((resolve) => {
    const outputChunks: string[] = [];
    const errorChunks: string[] = [];

    const proc = spawn(CLAUDE_BIN, ['--dangerously-skip-permissions', '--print', job.prompt], {
      cwd: AGENT_WORKING_DIR,
      env: { ...process.env },
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    proc.stdout.on('data', (data: Buffer) => {
      const chunk = data.toString();
      outputChunks.push(chunk);
      onChunk(chunk);
    });

    proc.stderr.on('data', (data: Buffer) => {
      errorChunks.push(data.toString());
    });

    proc.on('close', (exitCode) => {
      const finishedAt = new Date().toISOString();
      const fullOutput = outputChunks.join('');
      const stderrOutput = errorChunks.join('');

      log('info', 'agent-runner', {
        message: 'Agent process exited',
        job_id: jobId,
        exit_code: exitCode,
        output_length: fullOutput.length,
      });

      // Check for rate limit
      const rateLimitResult = handleRateLimitExit(exitCode, stderrOutput, fullOutput);

      if (rateLimitResult.isRateLimited) {
        const retryAfter = rateLimitResult.retryAfter!.toISOString();
        updateJob(jobId, {
          status: 'rate-limited',
          error: stderrOutput || 'Usage limit reached',
          retry_after: retryAfter,
          finished_at: finishedAt,
        });
        updateCard(job.card_id, { status: 'rate-limited' });

        const diffMs = rateLimitResult.retryAfter!.getTime() - Date.now();
        const totalMins = Math.ceil(diffMs / 60000);
        const h = Math.floor(totalMins / 60);
        const m = totalMins % 60;
        const humanReadable = h > 0 ? `Paused — will resume in ${h} h ${m} min` : `Paused — will resume in ${m} min`;

        broadcast('agent:rate_limited', {
          job_id: jobId,
          card_id: job.card_id,
          stage: job.stage,
          retry_after: retryAfter,
          human_readable: humanReadable,
        });

        log('warn', 'agent-runner', {
          message: 'Rate limited',
          job_id: jobId,
          retry_after: retryAfter,
          type: rateLimitResult.type,
        });

        resolve();
        return;
      }

      if (exitCode === 0) {
        updateJob(jobId, {
          status: 'done',
          output: fullOutput,
          finished_at: finishedAt,
        });
        updateCard(job.card_id, { status: 'done' });

        broadcast('agent:job_completed', {
          job: {
            id: jobId,
            card_id: job.card_id,
            stage: job.stage,
            status: 'done',
            output: fullOutput,
            finished_at: finishedAt,
          },
        });

        // Also broadcast card update so board reflects done state
        const { findCardById } = require('../models/card');
        const updatedCard = findCardById(job.card_id);
        if (updatedCard) broadcast('board:card_updated', { card: { ...updatedCard, latest_job: findJobById(jobId) } });
      } else {
        const errorMsg = stderrOutput || `Agent exited with code ${exitCode}`;
        updateJob(jobId, {
          status: 'failed',
          error: errorMsg,
          output: fullOutput || null,
          finished_at: finishedAt,
        });
        updateCard(job.card_id, { status: 'failed' });

        broadcast('agent:job_failed', {
          job: {
            id: jobId,
            card_id: job.card_id,
            stage: job.stage,
            status: 'failed',
            error: errorMsg,
            finished_at: finishedAt,
          },
        });

        const { findCardById } = require('../models/card');
        const updatedCard = findCardById(job.card_id);
        if (updatedCard) broadcast('board:card_updated', { card: { ...updatedCard, latest_job: findJobById(jobId) } });
      }

      resolve();
    });

    proc.on('error', (err) => {
      log('error', 'agent-runner', { message: 'Failed to spawn agent', error: err.message, job_id: jobId });
      const finishedAt = new Date().toISOString();
      updateJob(jobId, {
        status: 'failed',
        error: `Could not start the agent: ${err.message}`,
        finished_at: finishedAt,
      });
      updateCard(job.card_id, { status: 'failed' });
      broadcast('agent:job_failed', {
        job: { id: jobId, card_id: job.card_id, stage: job.stage, status: 'failed', error: err.message, finished_at: finishedAt },
      });
      resolve();
    });
  });
}
