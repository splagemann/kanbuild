import { findRateLimitedJobs, updateJob, findJobById } from '../models/agent-job';
import { updateRateLimitState } from '../models/rate-limit-state';
import { broadcast } from '../api/websocket';
import { reEnqueueJob } from './job-queue';
import { log } from '../middleware/logger';

const FIVE_HOURS_MS = 5 * 60 * 60 * 1000;
const ONE_WEEK_MS = 7 * 24 * 60 * 60 * 1000;

const RATE_LIMIT_PATTERNS = [
  /rate.?limit/i,
  /usage.?limit/i,
  /quota.?exceeded/i,
  /too many requests/i,
  /overloaded/i,
  /capacity/i,
];

const WEEKLY_PATTERNS = [/weekly/i, /7.day/i, /per.week/i];

export interface RateLimitResult {
  isRateLimited: boolean;
  type?: 'session' | 'weekly';
  retryAfter?: Date;
}

export function handleRateLimitExit(
  exitCode: number | null,
  stderr: string,
  stdout: string,
): RateLimitResult {
  if (exitCode === 0) return { isRateLimited: false };

  const combined = (stderr + '\n' + stdout).toLowerCase();
  const isRateLimited = RATE_LIMIT_PATTERNS.some((p) => p.test(combined));
  if (!isRateLimited) return { isRateLimited: false };

  const isWeekly = WEEKLY_PATTERNS.some((p) => p.test(combined));
  const type: 'session' | 'weekly' = isWeekly ? 'weekly' : 'session';
  const retryAfter = new Date(Date.now() + (isWeekly ? ONE_WEEK_MS : FIVE_HOURS_MS));

  // Persist to DB
  updateRateLimitState({
    session_limit_until: type === 'session' ? retryAfter.toISOString() : null,
    weekly_limit_until: type === 'weekly' ? retryAfter.toISOString() : null,
  });

  log('warn', 'rate-limiter', { message: 'Rate limit detected', type, retry_after: retryAfter.toISOString() });

  return { isRateLimited: true, type, retryAfter };
}

const retryTimers = new Map<string, ReturnType<typeof setTimeout>>();

export function scheduleRetry(jobId: string, retryAfter: Date): void {
  const delayMs = Math.max(0, retryAfter.getTime() - Date.now());

  const timer = setTimeout(() => {
    retryTimers.delete(jobId);
    const job = findJobById(jobId);
    if (!job || job.status !== 'rate-limited') return;

    log('info', 'rate-limiter', { message: 'Retrying rate-limited job', job_id: jobId });

    updateJob(jobId, { status: 'pending', retry_after: null });
    broadcast('agent:job_retrying', { job_id: jobId, card_id: job.card_id, stage: job.stage });
    reEnqueueJob(job);
  }, delayMs);

  retryTimers.set(jobId, timer);
  log('info', 'rate-limiter', { message: 'Retry scheduled', job_id: jobId, delay_ms: delayMs });
}

export function cancelRetry(jobId: string): void {
  const timer = retryTimers.get(jobId);
  if (timer) {
    clearTimeout(timer);
    retryTimers.delete(jobId);
  }
}

export async function rescheduleRateLimitedJobs(): Promise<void> {
  const rateLimitedJobs = findRateLimitedJobs();
  const now = new Date();

  for (const job of rateLimitedJobs) {
    if (!job.retry_after) continue;

    const retryAt = new Date(job.retry_after);

    if (retryAt <= now) {
      // Window already passed — re-enqueue immediately
      log('info', 'rate-limiter', { message: 'Immediately re-enqueueing expired rate-limited job', job_id: job.id });
      updateJob(job.id, { status: 'pending', retry_after: null });
      broadcast('agent:job_retrying', { job_id: job.id, card_id: job.card_id, stage: job.stage });
      reEnqueueJob(job);
    } else {
      // Schedule retry
      scheduleRetry(job.id, retryAt);
    }
  }

  log('info', 'rate-limiter', { message: `Rescheduled ${rateLimitedJobs.length} rate-limited jobs` });
}
