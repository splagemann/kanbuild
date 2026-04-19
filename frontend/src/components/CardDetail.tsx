import { useEffect, useState } from 'react';
import { Card, AgentJob } from '../types';
import { api } from '../services/api';

interface Props {
  card: Card;
  onClose: () => void;
}

const STAGE_TITLES: Record<string, string> = {
  plan: 'Feature Plan',
  execute: 'Implementation',
  deploy: 'Deployment',
};

export function CardDetail({ card, onClose }: Props) {
  const [jobs, setJobs] = useState<AgentJob[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .getJobs(card.id)
      .then((res) => setJobs(res.jobs))
      .catch(() => setJobs([]))
      .finally(() => setLoading(false));
  }, [card.id]);

  // Group latest job per stage
  const latestByStage: Record<string, AgentJob> = {};
  for (const job of jobs) {
    if (!latestByStage[job.stage]) {
      latestByStage[job.stage] = job;
    }
  }

  return (
    <div className="card-detail-overlay" onClick={onClose}>
      <div className="card-detail" onClick={(e) => e.stopPropagation()}>
        <div className="card-detail__header">
          <h2>{card.title}</h2>
          <button className="card-detail__close" onClick={onClose}>
            ✕
          </button>
        </div>

        {card.description && (
          <div className="card-detail__description">{card.description}</div>
        )}

        {loading ? (
          <p className="card-detail__loading">Loading details…</p>
        ) : (
          <div className="card-detail__stages">
            {(['plan', 'execute', 'deploy'] as const).map((stage) => {
              const job = latestByStage[stage];
              if (!job) return null;
              return (
                <section key={stage} className="card-detail__stage">
                  <h3>{STAGE_TITLES[stage]}</h3>
                  <span className={`badge badge--${job.status}`}>{job.status}</span>
                  {job.output && (
                    <pre className="card-detail__output">{job.output}</pre>
                  )}
                  {job.error && (
                    <div className="card-detail__error">
                      <strong>What went wrong:</strong> {job.error}
                    </div>
                  )}
                  {job.retry_after && job.status === 'rate-limited' && (
                    <div className="card-detail__retry">
                      Will automatically retry after{' '}
                      {new Date(job.retry_after).toLocaleTimeString()}.
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
