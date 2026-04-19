import getDb from '../db';

export interface RateLimitState {
  id: number;
  session_limit_until: string | null;
  weekly_limit_until: string | null;
  updated_at: string;
}

export function getRateLimitState(): RateLimitState {
  return getDb()
    .prepare('SELECT * FROM rate_limit_state WHERE id = 1')
    .get() as RateLimitState;
}

export function updateRateLimitState(
  updates: Pick<RateLimitState, 'session_limit_until' | 'weekly_limit_until'>,
): RateLimitState {
  const now = new Date().toISOString();
  getDb()
    .prepare(
      'UPDATE rate_limit_state SET session_limit_until = ?, weekly_limit_until = ?, updated_at = ? WHERE id = 1',
    )
    .run(updates.session_limit_until, updates.weekly_limit_until, now);

  return getRateLimitState();
}
